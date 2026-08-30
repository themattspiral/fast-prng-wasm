import { RandomGenerator, PRNGType, seed64Array } from 'fast-prng-wasm';
import type { GeneratorDescriptor, GeneratorStream, StreamOptions } from './types';

/**
 * seed64Array() always returns 8 seeds; each algorithm consumes only the first
 * `seedCount` it needs, so 8 is a safe superset for every library generator.
 * Passing a single `seed` makes the expansion deterministic (SplitMix64), which
 * is what lets the same seed reproduce the same stream.
 */
const MAX_SEEDS = 8;

interface LibraryMeta {
  label: string;
  simd: boolean;
  note: string;
}

const LIBRARY_META: Record<PRNGType, LibraryMeta> = {
  [PRNGType.Xoroshiro128Plus]: {
    label: 'Xoroshiro128+',
    simd: false,
    note: 'Very fast, 128-bit state, 2¹²⁸ period.',
  },
  [PRNGType.Xoroshiro128Plus_SIMD]: {
    label: 'Xoroshiro128+ (SIMD)',
    simd: true,
    note: 'The default where WASM SIMD is available; two lanes per step.',
  },
  [PRNGType.Xoshiro256Plus]: {
    label: 'Xoshiro256+',
    simd: false,
    note: 'Larger 256-bit state, 2²⁵⁶ period — the most room for parallel streams.',
  },
  [PRNGType.Xoshiro256Plus_SIMD]: {
    label: 'Xoshiro256+ (SIMD)',
    simd: true,
    note: 'SIMD Xoshiro256+; two lanes per step for the largest-period generator.',
  },
  [PRNGType.PCG]: {
    label: 'PCG (XSH RR)',
    simd: false,
    note: 'Compact 64-bit state; no weak low-order bits.',
  },
};

/** Every library generator, in a stable display order. */
export const LIBRARY_ORDER: readonly PRNGType[] = [
  PRNGType.Xoroshiro128Plus_SIMD,
  PRNGType.Xoroshiro128Plus,
  PRNGType.Xoshiro256Plus_SIMD,
  PRNGType.Xoshiro256Plus,
  PRNGType.PCG,
];

function createLibraryStream(prngType: PRNGType, descriptor: GeneratorDescriptor, options: StreamOptions): GeneratorStream {
  const seed = options.seed ?? null;
  // A provided seed → deterministic 8-seed expansion; null → crypto entropy.
  const seeds = seed64Array(MAX_SEEDS, seed);
  const gen = new RandomGenerator(prngType, seeds, options.streamId ?? null, options.outputArraySize);
  return {
    descriptor,
    library: gen,
    float: () => gen.float(),
  };
}

export function libraryDescriptor(prngType: PRNGType): GeneratorDescriptor {
  const meta = LIBRARY_META[prngType];
  const descriptor: GeneratorDescriptor = {
    id: prngType,
    label: meta.label,
    family: 'library',
    seedable: true,
    simd: meta.simd,
    note: meta.note,
    prngType,
    create: (opts: StreamOptions = {}) => createLibraryStream(prngType, descriptor, opts),
  };
  return descriptor;
}
