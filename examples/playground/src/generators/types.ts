import type { RandomGenerator, PRNGType } from 'fast-prng-wasm';

/**
 * Where a selectable generator comes from:
 * - `library`  — one of fast-prng-wasm's five WASM PRNGs (via {@link RandomGenerator}).
 * - `builtin`  — the JavaScript engine's own `Math.random`.
 * - `villain`  — a deliberately broken generator, present only to make bad
 *                randomness visible in the "why quality matters" section. These
 *                are demo-only JavaScript; they are NOT part of the library.
 */
export type GeneratorFamily = 'library' | 'builtin' | 'villain';

/** Options for instantiating a concrete stream from a descriptor. */
export interface StreamOptions {
  /**
   * A single 64-bit seed. Library generators expand it into their full seed set
   * with SplitMix64; villains use it as their initial state. Ignored by
   * unseedable generators (`Math.random`). When null/undefined, seedable
   * generators self-seed from a cryptographic entropy source.
   */
  seed?: bigint | null;
  /**
   * Unique stream/jump id selecting a non-overlapping stream from the same
   * seeds. Only meaningful for library generators (Xoshiro jump / PCG stream
   * increment); ignored otherwise.
   */
  streamId?: bigint | number | null;
  /**
   * Size of the reused WASM output buffer for the bulk `*Array()` methods
   * (library only; must be even for SIMD algorithms). Defaults to the library's
   * own default when omitted.
   */
  outputArraySize?: number;
}

/** A live, instantiated generator producing uniform floats in [0, 1). */
export interface GeneratorStream {
  readonly descriptor: GeneratorDescriptor;
  /** Next uniform float in [0, 1). */
  float(): number;
  /**
   * The underlying library generator, when this stream is backed by one.
   * Panels that need bulk array fills, the integer/coord output formats, or the
   * in-WASM Monte Carlo batch reach for this. It is `undefined` for `Math.random`
   * and the villains, which only expose {@link float}.
   */
  readonly library?: RandomGenerator;
}

/** A selectable generator in the playground's catalog. */
export interface GeneratorDescriptor {
  /** Stable key used for selection state and React keys. */
  readonly id: string;
  /** Human-readable name shown in selectors. */
  readonly label: string;
  readonly family: GeneratorFamily;
  /** Whether providing a seed reproduces the stream. `Math.random` cannot be seeded. */
  readonly seedable: boolean;
  /** True for the library's SIMD variants. */
  readonly simd: boolean;
  /** Short one-line description shown alongside the generator in the UI. */
  readonly note: string;
  /** The library algorithm this maps to, when `family === 'library'`. */
  readonly prngType?: PRNGType;
  /** Instantiate a fresh stream. May throw (e.g. an explicit SIMD type on a non-SIMD runtime). */
  create(options?: StreamOptions): GeneratorStream;
}
