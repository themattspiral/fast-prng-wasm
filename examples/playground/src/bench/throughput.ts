import type { GeneratorDescriptor } from '../generators/types';
import { safeCreate } from '../generators/create';

/**
 * Throughput measurement for section 3, in two modes.
 * - `bulk` - the library fills its reused WASM buffer with `floatArray()`, and the
 *            `Math.random` baseline fills a JS array of the same size in a loop.
 *            SIMD and fewer JS/WASM boundary crossings both help the library here.
 * - `single` - one value per call (`float()` vs `Math.random()`), so the library
 *              crosses the JS/WASM boundary for every value.
 *
 * Each measurement runs for a fixed amount of time (not a fixed count), so every
 * generator gets the same wall time, and the counts stay far below 2^53.
 */
export type ThroughputMode = 'bulk' | 'single';

export interface ThroughputResult {
  descriptor: GeneratorDescriptor;
  floatsPerSecond: number;
}

const WARMUP_MS = 30;
const MEASURE_MS = 150;
const BULK_SIZE = 1000; // the library's default array size (the JS baseline uses the same)
const SINGLE_CHUNK = 65536; // number of float() calls between clock reads

// we add the generated values into this, so that every one of them is used
let sink = 0;

function runBudget(chunk: () => number, budgetMs: number): { floats: number; ms: number } {
  const start = performance.now();
  let floats = 0;
  let elapsed = 0;
  do {
    floats += chunk();
    elapsed = performance.now() - start;
  } while (elapsed < budgetMs);
  return { floats, ms: elapsed };
}

function makeChunk(mode: ThroughputMode, descriptor: GeneratorDescriptor): (() => number) | null {
  const { stream } = safeCreate(descriptor, { outputArraySize: BULK_SIZE });
  if (!stream) return null;

  if (mode === 'single') {
    const next = stream.float.bind(stream);
    return () => {
      let s = 0;
      for (let i = 0; i < SINGLE_CHUNK; i++) s += next();
      sink += s;
      return SINGLE_CHUNK;
    };
  }

  // bulk
  if (stream.library) {
    const gen = stream.library;
    return () => {
      const arr = gen.floatArray();
      sink += arr[arr.length - 1];
      return arr.length;
    };
  }
  // Math.random and the villains don't have a bulk method, so we fill a reused JS array in a loop
  const next = stream.float.bind(stream);
  const buf = new Float64Array(BULK_SIZE);
  return () => {
    for (let i = 0; i < BULK_SIZE; i++) buf[i] = next();
    sink += buf[BULK_SIZE - 1];
    return BULK_SIZE;
  };
}

/** Measures one generator. Returns null if it can't be created (e.g. SIMD isn't available). */
export function measureThroughput(mode: ThroughputMode, descriptor: GeneratorDescriptor): ThroughputResult | null {
  const chunk = makeChunk(mode, descriptor);
  if (!chunk) return null;
  runBudget(chunk, WARMUP_MS); // warm up the JIT, and discard the result
  const { floats, ms } = runBudget(chunk, MEASURE_MS);
  return { descriptor, floatsPerSecond: floats / (ms / 1000) };
}
