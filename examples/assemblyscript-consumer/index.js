/**
 * assemblyscript-consumer - JS runner
 *
 * Instantiates the WASM compiled from assembly/main.ts and runs its bootstrap with
 * two generators. This uses the plain WebAssembly API, without a loader. The module
 * computes everything in WASM and returns the results through getters (one number
 * each), so arrays don't have to be passed between JS and WASM.
 *
 * The runner also provides the module's source of randomness (`env.nextSeed`). It
 * returns high-quality 64-bit values, which the AssemblyScript code uses to seed
 * each generator. WASM doesn't have its own source of randomness, so the seed values
 * have to come from the host. Everything else is done in AssemblyScript.
 *
 * Build the WASM first (see README):  npm run build
 * Then run:                           npm start   (or: node index.js [resamples])
 */

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const wasmPath = join(here, 'build', 'release.wasm');

/**
 * Returns a new high-quality unsigned 64-bit seed. This works the same way as the
 * library's own src/seeds.ts. It uses cryptographic randomness when available (Node
 * 15+, all browsers), and falls back to timing sources and Math.random() in older
 * environments.
 *
 * It deliberately does *not* expand a single seed with SplitMix64 (as the library's
 * JS seed64Array() does). This example passes each random value directly to the WASM
 * generators as a seed.
 */
function seed64() {
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
        const parts = new Uint32Array(2);
        crypto.getRandomValues(parts);
        return (BigInt(parts[0]) << 32n) | BigInt(parts[1]);
    }
    // fallback - combine timing sources with Math.random(), the same as src/seeds.ts
    const seed32 = () => {
        let entropy = Date.now();
        if (typeof performance !== 'undefined' && performance.now) {
            entropy ^= (performance.now() * 1e6) | 0;
        }
        entropy ^= (Math.random() * 0x100000000) | 0;
        return entropy >>> 0;  // ensure unsigned 32-bit
    };
    return (BigInt(seed32()) << 32n) | BigInt(seed32());
}

let wasmBytes;
try {
    wasmBytes = readFileSync(wasmPath);
} catch {
    console.error(`\nCould not read ${wasmPath}\nDid you compile the WASM first?  npm run build\n`);
    process.exit(1);
}

// the AssemblyScript module seeds its generators from `env.nextSeed` in its start
// function, during instantiation. `env.abort` turns AssemblyScript runtime errors
// into JS errors. The module doesn't need any other imports.
const { instance } = await WebAssembly.instantiate(wasmBytes, {
    env: {
        nextSeed: () => seed64(),
        abort(_msg, _file, line, column) {
            throw new Error(`AssemblyScript abort at ${line}:${column}`);
        },
    },
});

const {
    runXoroshiro128Plus, runPCG,
    observedCorrelation, standardError,
    percentileLow, percentileHigh, bcaLow, bcaHigh,
    validReplicates, sampleSize,
} = instance.exports;

// number of bootstrap resamples for each generator. A few thousand is already enough
// for a stable interval, so the large default is mostly there to exercise the generators
const resamples = Number(process.argv[2]) || 1_000_000;
const n = sampleSize();
const drawsPer = resamples * n;

console.log('Bootstrapping a correlation with fast-prng-wasm (in AssemblyScript)');
console.log('==================================================================\n');

console.log(
    'A bootstrap asks: given a small sample, how sure can we be about a number\n' +
    'computed from it? It re-draws the sample with replacement many times and\n' +
    'recomputes the number each time; the spread of those answers is the uncertainty.\n' +
    'This runs entirely in WASM, and only the final numbers are passed back to JS.\n'
);

console.log(`Data:     ${n} US law schools, each an (LSAT score, GPA) pair.`);
console.log('Question: how strong is the LSAT-GPA correlation, and how uncertain is it?\n');

console.log(`Observed correlation r = ${observedCorrelation().toFixed(4)}   (a fixed property of the ${n} data points)\n`);

console.log(
    `Resampling ${resamples.toLocaleString()} times per generator, with ${n} index draws each. That is\n` +
    `${drawsPer.toLocaleString()} random draws per generator, and every draw picks one of the\n` +
    `${n} schools. The generators are uniform (they pass BigCrush and PractRand), so no\n` +
    'school is favored and the spread is unbiased.\n'
);

// run each generator, timing only the WASM bootstrap call, and collect a row for the table
const rows = [];
for (const [name, run] of [['Xoroshiro128+', runXoroshiro128Plus], ['PCG', runPCG]]) {
    const start = process.hrtime.bigint();
    run(resamples);
    const elapsedMs = Number(process.hrtime.bigint() - start) / 1e6;
    rows.push({
        name,
        se: standardError().toFixed(4),
        pct: `[${percentileLow().toFixed(4)}, ${percentileHigh().toFixed(4)}]`,
        bca: `[${bcaLow().toFixed(4)}, ${bcaHigh().toFixed(4)}]`,
        time: `${elapsedMs.toFixed(0)} ms`,
        valid: validReplicates(),
    });
}

const col = (s, w) => String(s).padEnd(w);
console.log(`${col('Generator', 15)}  ${col('SE', 7)}  ${col('95% percentile CI', 20)}  ${col('95% BCa CI', 20)}  time`);
console.log(`${'-'.repeat(15)}  ${'-'.repeat(7)}  ${'-'.repeat(20)}  ${'-'.repeat(20)}  ${'-'.repeat(8)}`);
for (const r of rows) {
    console.log(`${col(r.name, 15)}  ${col(r.se, 7)}  ${col(r.pct, 20)}  ${col(r.bca, 20)}  ${r.time}`);
}

console.log(
    '\nReading the results:\n' +
    '  SE  - how much r typically wobbles from resample to resample (~0.13 here).\n' +
    '  percentile CI - the simplest interval: the 2.5th-97.5th percentiles of the\n' +
    '        resampled correlations. Simple, but not the most accurate.\n' +
    '  BCa CI - bias-corrected and accelerated. A correlation is skewed and bounded\n' +
    '        at +/-1, so the plain percentiles are off; BCa corrects for that, which\n' +
    '        is why its lower bound sits below the percentile one. Efron recommends\n' +
    '        BCa for a statistic like this.\n'
);

console.log(
    'Both generators land on the same answer, as quality generators should. The time\n' +
    'column is a rough cost on this machine, not a benchmark.\n'
);

console.log(
    'Data: Efron & Tibshirani, "An Introduction to the Bootstrap" (1993), "law" sample\n' +
    '(15 of 82 US law schools, 1973 entering classes), via the CRAN `bootstrap` package\n' +
    '(BSD-3-Clause). https://rdrr.io/cran/bootstrap/man/law.html'
);
