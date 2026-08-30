import { RandomGenerator } from 'fast-prng-wasm';
import type { PRNGType } from 'fast-prng-wasm';

// One probe instance settles both facts below. The env-aware default resolves to
// an *_SIMD type exactly when the runtime supports WebAssembly SIMD, so we let
// the library's own guard decide rather than duplicating (and risking disagreeing
// with) its detection. Computed once — support does not change within a session.
const probe = new RandomGenerator();

/** The algorithm `new RandomGenerator()` selects on this runtime. */
export const DEFAULT_PRNG_TYPE: PRNGType = probe.prngType;

/** Whether this runtime supports WebAssembly SIMD. */
export const SIMD_SUPPORTED: boolean = DEFAULT_PRNG_TYPE.endsWith('_SIMD');
