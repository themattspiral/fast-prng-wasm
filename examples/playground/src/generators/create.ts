import type { GeneratorDescriptor, GeneratorStream, StreamOptions } from './types';

export interface CreateResult {
  stream: GeneratorStream | null;
  /** The error message if creation threw (e.g. a SIMD type was requested where WASM SIMD isn't available). */
  error: string | null;
}

/**
 * Creates a stream, and catches any error so that it doesn't crash a panel.
 * The error we expect here is from the library's SIMD guard, which throws when a
 * SIMD algorithm is chosen explicitly on a runtime without WASM SIMD.
 */
export function safeCreate(descriptor: GeneratorDescriptor, options?: StreamOptions): CreateResult {
  try {
    return { stream: descriptor.create(options), error: null };
  } catch (err) {
    return { stream: null, error: err instanceof Error ? err.message : String(err) };
  }
}
