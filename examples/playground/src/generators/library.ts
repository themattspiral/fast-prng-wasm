import { RandomGenerator, PRNGType, seed64Array } from 'fast-prng-wasm';
import type { GeneratorDescriptor, GeneratorStream, StreamOptions } from './types';

/**
 * The most seeds that any library generator needs. Each algorithm only uses the
 * first `seedCount` of them, so we can generate this many for every generator.
 */
export const MAX_SEED_COUNT = 8;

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
    note: 'The default where WASM SIMD is available; two values per step.',
  },
  [PRNGType.Xoshiro256Plus]: {
    label: 'Xoshiro256+',
    simd: false,
    note: 'Larger 256-bit state, 2²⁵⁶ period. The most room for parallel streams.',
  },
  [PRNGType.Xoshiro256Plus_SIMD]: {
    label: 'Xoshiro256+ (SIMD)',
    simd: true,
    note: 'SIMD Xoshiro256+; two values per step for the largest-period generator.',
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
  // seed64Array() expands one seed into the full set with SplitMix64, so the same
  // seed always gives the same seeds (and the same stream). With a null seed, it
  // starts from a random one.
  const seeds = seed64Array(MAX_SEED_COUNT, seed);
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
