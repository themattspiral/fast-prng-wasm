import { RandomGenerator } from 'fast-prng-wasm';
import type { PRNGType } from 'fast-prng-wasm';

// we create one default generator, and read both of the values below from it.
// The library only picks a *_SIMD type by default when the runtime supports
// WebAssembly SIMD, so this uses the library's own detection instead of duplicating
// it (and potentially disagreeing with it). SIMD support doesn't change during a
// session, so checking once is enough.
const probe = new RandomGenerator();

/** The algorithm `new RandomGenerator()` selects on this runtime. */
export const DEFAULT_PRNG_TYPE: PRNGType = probe.prngType;

/** Whether this runtime supports WebAssembly SIMD. */
export const SIMD_SUPPORTED: boolean = DEFAULT_PRNG_TYPE.endsWith('_SIMD');
