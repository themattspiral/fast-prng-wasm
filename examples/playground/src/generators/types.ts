import type { RandomGenerator, PRNGType } from 'fast-prng-wasm';

/**
 * Where a selectable generator comes from.
 * - `library` - one of fast-prng-wasm's five WASM PRNGs (via {@link RandomGenerator})
 * - `builtin` - the JavaScript engine's own `Math.random`
 * - `villain` - a deliberately broken generator, used to show what bad randomness
 *               looks like in the "Why generator quality matters" section. These
 *               are demo-only JavaScript and are *not* part of the library.
 */
export type GeneratorFamily = 'library' | 'builtin' | 'villain';

/** Options for instantiating a concrete stream from a descriptor. */
export interface StreamOptions {
  /**
   * A single 64-bit seed. Library generators expand it into the full set of seeds
   * they need (with SplitMix64), and villains use it as their initial state.
   * `Math.random` can't be seeded, so it ignores this.
   * When it isn't provided, library generators seed themselves and villains
   * start from a fixed state.
   */
  seed?: bigint | null;
  /**
   * Selects a unique, non-overlapping stream for generators that share the same
   * seeds (a Xoshiro jump / PCG stream increment). Only library generators use this.
   */
  streamId?: bigint | number | null;
  /**
   * Size of the reused WASM output buffer that the bulk `*Array()` methods fill
   * (library only, and it must be even for SIMD algorithms). The library's own
   * default is used when this is omitted.
   */
  outputArraySize?: number;
}

/** An instantiated generator that produces uniform floats in [0, 1). */
export interface GeneratorStream {
  readonly descriptor: GeneratorDescriptor;
  /** Returns the next uniform float in [0, 1). */
  float(): number;
  /**
   * The underlying library generator, when this stream is backed by one.
   * Panels use it for bulk array fills, and for the integer and coord output formats.
   * `Math.random` and the villains don't have one (they only provide {@link float}).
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
  /** Whether providing a seed reproduces the stream. `Math.random` can't be seeded. */
  readonly seedable: boolean;
  /** True for the library's SIMD variants. */
  readonly simd: boolean;
  /** One-line description shown under the generator dropdown. */
  readonly note: string;
  /** The library algorithm this maps to, when `family === 'library'`. */
  readonly prngType?: PRNGType;
  /** Creates a new stream. Throws if the generator can't be created here (e.g. a SIMD type where WASM SIMD isn't available). */
  create(options?: StreamOptions): GeneratorStream;
}
