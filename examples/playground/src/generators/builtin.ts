import type { GeneratorDescriptor, GeneratorStream } from './types';

/**
 * The JavaScript engine's own `Math.random`, which we use as the baseline to
 * compare against. It can't be seeded, so it produces a different stream every
 * time (section 1 is built on this).
 *
 * Modern engines implement `Math.random` with xorshift128+, which is a strong, fast
 * generator. It isn't a villain, and it passes the same uniformity checks as the
 * library generators. It just doesn't have seeding, or the features that depend on it.
 */
export const mathRandomDescriptor: GeneratorDescriptor = {
  id: 'Math.random',
  label: 'Math.random',
  family: 'builtin',
  seedable: false,
  simd: false,
  note: 'The engine built-in. Strong, but unseedable and single-format.',
  create: (): GeneratorStream => ({
    descriptor: mathRandomDescriptor,
    float: Math.random,
  }),
};
