import type { GeneratorDescriptor, GeneratorStream, StreamOptions } from './types';

/**
 * Deliberately broken generators. These are demo-only JavaScript, and they're
 * here so that the "Why generator quality matters" section can show what a badly
 * failing generator looks like. They are *not* part of fast-prng-wasm, and
 * shouldn't be used for anything real.
 *
 * A modern `Math.random` is fine by comparison. These are examples of the ways it
 * can go wrong when rolling your own generator (or using one from the 1960s).
 */

// --- RANDU ---------------------------------------------------------------------
// next = (RANDU_MULTIPLIER * x) mod RANDU_MODULUS
// The output looks uniform in a histogram, and even in a 2-D scatter. But every
// 3 consecutive values, taken as an (x, y, z) point, land on one of just 15 parallel
// planes in the unit cube. That's only visible in 3-D (see the 3-D view in section 5).
// The multiplication stays below 2^53, so plain JS numbers compute it exactly.
// (The points themselves are generated in scene/randu.ts)
const RANDU_MULTIPLIER = 65539;
const RANDU_MODULUS = 2 ** 31; // 2,147,483,648

// --- Small LCG -----------------------------------------------------------------
// next = (LCG_MULTIPLIER * x + LCG_INCREMENT) mod LCG_MODULUS
// The multiplier and modulus are deliberately small. Each pair of consecutive
// values, taken as an (x, y) point, lands on one of a few parallel lines instead
// of filling the square (see the 2-D scatter in section 5).
// These values meet the Hull-Dobell conditions for a full period when the modulus
// is a power of 2 (the multiplier mod 4 is 1, and the increment is odd). We picked
// them to make the lines easy to see.
const LCG_MULTIPLIER = 13;
const LCG_INCREMENT = 1;
const LCG_MODULUS = 4096; // 2^12

class SmallLcgStream implements GeneratorStream {
  readonly descriptor: GeneratorDescriptor;
  private state: number;

  constructor(descriptor: GeneratorDescriptor, seed: bigint | null) {
    this.descriptor = descriptor;
    const raw = seed === null ? 1n : seed % BigInt(LCG_MODULUS);
    this.state = Number(raw < 0n ? raw + BigInt(LCG_MODULUS) : raw);
  }

  float(): number {
    this.state = (LCG_MULTIPLIER * this.state + LCG_INCREMENT) % LCG_MODULUS;
    return this.state / LCG_MODULUS;
  }
}

// --- Tiny LCG ------------------------------------------------------------------
// The same kind of LCG, with a very small modulus. It has a full period (the
// Hull-Dobell conditions are met), so it visits each of its TINY_MODULUS values
// equally often. But those are the only values it can ever produce, so its
// histogram is a comb of spikes with empty gaps between them.
// This is the most obvious kind of failure, and the only kind that a 1-D
// histogram can catch.
const TINY_MULTIPLIER = 5;
const TINY_INCREMENT = 1;
const TINY_MODULUS = 16; // 2^4

class TinyLcgStream implements GeneratorStream {
  readonly descriptor: GeneratorDescriptor;
  private state: number;

  constructor(descriptor: GeneratorDescriptor, seed: bigint | null) {
    this.descriptor = descriptor;
    const raw = seed === null ? 1n : seed % BigInt(TINY_MODULUS);
    this.state = Number(raw < 0n ? raw + BigInt(TINY_MODULUS) : raw);
  }

  float(): number {
    this.state = (TINY_MULTIPLIER * this.state + TINY_INCREMENT) % TINY_MODULUS;
    return this.state / TINY_MODULUS;
  }
}

export const smallLcgDescriptor: GeneratorDescriptor = {
  id: 'SmallLCG',
  label: 'Small LCG (broken)',
  family: 'villain',
  seedable: true,
  simd: false,
  note: 'A tiny linear generator. Its pairs collapse onto a coarse lattice.',
  create: (opts: StreamOptions = {}): GeneratorStream => new SmallLcgStream(smallLcgDescriptor, opts.seed ?? null),
};

export const tinyLcgDescriptor: GeneratorDescriptor = {
  id: 'TinyLCG',
  label: 'Tiny LCG (broken)',
  family: 'villain',
  seedable: true,
  simd: false,
  note: `Modulus ${TINY_MODULUS}, so only ${TINY_MODULUS} distinct outputs, ever.`,
  create: (opts: StreamOptions = {}): GeneratorStream => new TinyLcgStream(tinyLcgDescriptor, opts.seed ?? null),
};

/** The villains' parameters, which the quality panel uses for its captions and point counts. */
export const VILLAIN_PARAMS = {
  randu: { multiplier: RANDU_MULTIPLIER, modulus: RANDU_MODULUS },
  smallLcg: { multiplier: LCG_MULTIPLIER, increment: LCG_INCREMENT, modulus: LCG_MODULUS },
  tinyLcg: { multiplier: TINY_MULTIPLIER, increment: TINY_INCREMENT, modulus: TINY_MODULUS },
} as const;

/**
 * Number of parallel lines that the small LCG's consecutive pairs fall on.
 * A pair (x, next) always satisfies
 *   next = LCG_MULTIPLIER * x + LCG_INCREMENT - (k * LCG_MODULUS)
 * for a whole number k, and k has LCG_MULTIPLIER possible values (one line each).
 */
export const SMALL_LCG_LINES = LCG_MULTIPLIER;
