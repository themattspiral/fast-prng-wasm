import type { GeneratorDescriptor, GeneratorStream } from './types';

/**
 * The JavaScript engine's own `Math.random`. Not part of this library — it is
 * the baseline the playground compares against. It cannot be seeded, so the same
 * "seed" never reproduces the same stream (that is the whole point of pillar ①).
 *
 * Modern engines back `Math.random` with xorshift128+, a strong, fast generator
 * — so it is NOT a villain, and it clears the same uniformity checks the library
 * generators do. What it lacks is everything a seed buys you.
 */
export const mathRandomDescriptor: GeneratorDescriptor = {
  id: 'Math.random',
  label: 'Math.random',
  family: 'builtin',
  seedable: false,
  simd: false,
  note: 'The engine built-in — strong, but unseedable and single-format.',
  create: (): GeneratorStream => ({
    descriptor: mathRandomDescriptor,
    float: Math.random,
  }),
};
