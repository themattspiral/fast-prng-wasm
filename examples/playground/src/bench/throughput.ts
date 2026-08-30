import type { GeneratorDescriptor } from '../generators/types';
import { safeCreate } from '../generators/create';

/**
 * Throughput measurement for pillar ③. Two honest modes:
 * - `bulk`   — the library fills its reused WASM buffer with `floatArray()`;
 *              the `Math.random` baseline fills a same-size JS array in a loop.
 *              This is where SIMD + amortized boundary crossing win.
 * - `single` — one value at a time (`float()` vs `Math.random()`). A single
 *              native `Math.random` is hard to beat; the library is at parity or
 *              behind here, and the panel says so plainly.
 *
 * Everything is time-budgeted (not fixed-count), so each generator gets equal
 * wall-time and the float counts stay far below 2^53 within one budget window.
 */
export type ThroughputMode = 'bulk' | 'single';

export interface ThroughputResult {
  descriptor: GeneratorDescriptor;
  floatsPerSecond: number;
}

const WARMUP_MS = 30;
const MEASURE_MS = 150;
const BULK_SIZE = 1000; // library default; the JS baseline mirrors it
const SINGLE_CHUNK = 65536; // float() calls between clock reads

// Accumulator kept observably live so the engine can't dead-code-eliminate the
// generated values. `sink` can never actually be Infinity, but V8 can't prove
// that statically, so the work is preserved.
let sink = 0;
export function benchmarkKeepAlive(): number {
  return sink === Infinity ? 1 : 0;
}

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
  // Non-library (Math.random / villains): fill a reused JS array to mirror a bulk fill.
  const next = stream.float.bind(stream);
  const buf = new Float64Array(BULK_SIZE);
  return () => {
    for (let i = 0; i < BULK_SIZE; i++) buf[i] = next();
    sink += buf[BULK_SIZE - 1];
    return BULK_SIZE;
  };
}

/** Measure one generator, or return null if it can't be created (e.g. SIMD unavailable). */
export function measureThroughput(mode: ThroughputMode, descriptor: GeneratorDescriptor): ThroughputResult | null {
  const chunk = makeChunk(mode, descriptor);
  if (!chunk) return null;
  runBudget(chunk, WARMUP_MS); // discard warmup (JIT)
  const { floats, ms } = runBudget(chunk, MEASURE_MS);
  return { descriptor, floatsPerSecond: floats / (ms / 1000) };
}
