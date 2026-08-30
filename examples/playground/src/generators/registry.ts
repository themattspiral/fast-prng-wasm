import type { PRNGType } from 'fast-prng-wasm';
import type { GeneratorDescriptor } from './types';
import { libraryDescriptor, LIBRARY_ORDER } from './library';
import { mathRandomDescriptor } from './builtin';
import { randuDescriptor, smallLcgDescriptor, tinyLcgDescriptor } from './villains';

/** The five library generators, in display order. */
export const LIBRARY_DESCRIPTORS: readonly GeneratorDescriptor[] = LIBRARY_ORDER.map(libraryDescriptor);

/** The library generators plus the `Math.random` baseline — the honest comparison. */
export const COMPARISON_DESCRIPTORS: readonly GeneratorDescriptor[] = [
  ...LIBRARY_DESCRIPTORS,
  mathRandomDescriptor,
];

/** The deliberately broken generators, used only in the quality section. */
export const VILLAIN_DESCRIPTORS: readonly GeneratorDescriptor[] = [randuDescriptor, smallLcgDescriptor, tinyLcgDescriptor];

/** Everything selectable, keyed by id for quick lookup. */
export const ALL_DESCRIPTORS: readonly GeneratorDescriptor[] = [
  ...COMPARISON_DESCRIPTORS,
  ...VILLAIN_DESCRIPTORS,
];

const BY_ID = new Map<string, GeneratorDescriptor>(ALL_DESCRIPTORS.map((d) => [d.id, d]));

export function descriptorById(id: string): GeneratorDescriptor | undefined {
  return BY_ID.get(id);
}

export function libraryDescriptorFor(prngType: PRNGType): GeneratorDescriptor {
  const found = LIBRARY_DESCRIPTORS.find((d) => d.prngType === prngType);
  if (!found) throw new Error(`No library descriptor for ${prngType}`);
  return found;
}
