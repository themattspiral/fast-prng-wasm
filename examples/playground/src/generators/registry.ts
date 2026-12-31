import type { PRNGType } from 'fast-prng-wasm';
import type { GeneratorDescriptor } from './types';
import { libraryDescriptor, LIBRARY_ORDER } from './library';
import { mathRandomDescriptor } from './builtin';

/** The five library generators, in display order. */
export const LIBRARY_DESCRIPTORS: readonly GeneratorDescriptor[] = LIBRARY_ORDER.map(libraryDescriptor);

/** The library generators, plus the `Math.random` baseline that we compare them against. */
export const COMPARISON_DESCRIPTORS: readonly GeneratorDescriptor[] = [
  ...LIBRARY_DESCRIPTORS,
  mathRandomDescriptor,
];

export function libraryDescriptorFor(prngType: PRNGType): GeneratorDescriptor {
  const found = LIBRARY_DESCRIPTORS.find((d) => d.prngType === prngType);
  if (!found) throw new Error(`No library descriptor for ${prngType}`);
  return found;
}
