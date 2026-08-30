import type { GeneratorDescriptor, GeneratorStream, StreamOptions } from './types';

export interface CreateResult {
  stream: GeneratorStream | null;
  /** The guard message when creation throws (e.g. an explicit SIMD type on a non-SIMD runtime). */
  error: string | null;
}

/**
 * Instantiate a stream, capturing the SIMD-guard throw (or any other) rather
 * than letting it crash a panel. Most runtimes support SIMD, so this only trips
 * when a SIMD algorithm is chosen explicitly where WASM SIMD is unavailable.
 */
export function safeCreate(descriptor: GeneratorDescriptor, options?: StreamOptions): CreateResult {
  try {
    return { stream: descriptor.create(options), error: null };
  } catch (err) {
    return { stream: null, error: err instanceof Error ? err.message : String(err) };
  }
}
