import type { GeneratorDescriptor, GeneratorStream, StreamOptions } from './types';

/**
 * DELIBERATELY BROKEN generators — demo-only JavaScript, present ONLY so the
 * "why generator quality matters" section can show what catastrophic failure
 * looks like. They are NOT part of fast-prng-wasm and must never be used for
 * anything real. A modern `Math.random`, by contrast, is fine — these villains
 * are the "rolling your own / a 1960s generator" cautionary tale.
 */

// --- RANDU: the textbook cautionary tale --------------------------------------
// x_{n+1} = 65539 · x_n (mod 2^31). Its output looks uniform in a histogram and
// even in a 2-D scatter, but every consecutive TRIPLE falls on just 15 parallel
// planes in the unit cube — a defect only visible in 3-D (pillar ⑤'s 3-D view).
// The arithmetic stays below 2^53, so plain JS doubles are exact.
const RANDU_MULTIPLIER = 65539;
const RANDU_MODULUS = 2 ** 31; // 2,147,483,648

class RanduStream implements GeneratorStream {
  readonly descriptor: GeneratorDescriptor;
  private state: number;

  constructor(descriptor: GeneratorDescriptor, seed: bigint | null) {
    this.descriptor = descriptor;
    // RANDU requires an odd seed; an even seed shrinks its (already poor) period.
    const raw = seed === null ? 1n : seed % BigInt(RANDU_MODULUS);
    let s = Number(raw < 0n ? raw + BigInt(RANDU_MODULUS) : raw);
    if (s % 2 === 0) s += 1;
    this.state = s === 0 ? 1 : s;
  }

  float(): number {
    this.state = (RANDU_MULTIPLIER * this.state) % RANDU_MODULUS;
    return this.state / RANDU_MODULUS;
  }
}

// --- Small-modulus LCG: an obvious 2-D lattice --------------------------------
// x_{n+1} = (a·x_n + c) mod m with a deliberately small multiplier and modulus.
// Consecutive PAIRS collapse onto a handful of parallel lines instead of filling
// the square — visible immediately in a 2-D scatter (pillar ⑤'s lattice view).
// Parameters satisfy the Hull–Dobell full-period conditions for m = 2^k
// (a ≡ 1 mod 4, c odd). The exact values are tuned for visual obviousness in the
// quality panel; see that panel for the lattice verification.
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

// --- Tiny-modulus LCG: a picket-fence histogram --------------------------------
// A full-period LCG with a minuscule modulus (Hull–Dobell satisfied) visits ALL
// of its m values uniformly — but there are only m of them, so its histogram is a
// comb of m spikes with empty gaps: "this generator can only ever produce 16
// distinct numbers." The crudest, most visible kind of failure — the only kind a
// 1-D histogram can catch.
const TINY_MULTIPLIER = 5;
const TINY_INCREMENT = 1;
const TINY_MODULUS = 16; // 2^4 — only 16 possible outputs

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

export const randuDescriptor: GeneratorDescriptor = {
  id: 'RANDU',
  label: 'RANDU (broken)',
  family: 'villain',
  seedable: true,
  simd: false,
  note: 'IBM’s infamous 1960s LCG — its triples lie on only 15 planes.',
  create: (opts: StreamOptions = {}): GeneratorStream => new RanduStream(randuDescriptor, opts.seed ?? null),
};

export const smallLcgDescriptor: GeneratorDescriptor = {
  id: 'SmallLCG',
  label: 'Small LCG (broken)',
  family: 'villain',
  seedable: true,
  simd: false,
  note: 'A tiny linear generator — its pairs collapse onto a coarse lattice.',
  create: (opts: StreamOptions = {}): GeneratorStream => new SmallLcgStream(smallLcgDescriptor, opts.seed ?? null),
};

export const tinyLcgDescriptor: GeneratorDescriptor = {
  id: 'TinyLCG',
  label: 'Tiny LCG (broken)',
  family: 'villain',
  seedable: true,
  simd: false,
  note: `Modulus ${TINY_MODULUS} — only ${TINY_MODULUS} distinct outputs, ever.`,
  create: (opts: StreamOptions = {}): GeneratorStream => new TinyLcgStream(tinyLcgDescriptor, opts.seed ?? null),
};

/** Parameters exposed for the quality panel's lattice/plane/histogram captions. */
export const VILLAIN_PARAMS = {
  randu: { multiplier: RANDU_MULTIPLIER, modulus: RANDU_MODULUS },
  smallLcg: { multiplier: LCG_MULTIPLIER, increment: LCG_INCREMENT, modulus: LCG_MODULUS },
  tinyLcg: { multiplier: TINY_MULTIPLIER, increment: TINY_INCREMENT, modulus: TINY_MODULUS },
} as const;

/** Consecutive-pair count that lands on the small LCG's lattice (its full period). */
export const SMALL_LCG_LINES = LCG_MULTIPLIER; // pairs fall on `a` lines of slope a
