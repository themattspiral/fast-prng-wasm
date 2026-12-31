import { useCallback, useRef, useState } from 'react';
import { parseSeed, randomSeed } from '../util/seed';

export interface SeedState {
  seedText: string;
  randomize: boolean;
  error: string | null;
  setSeedText(value: string): void;
  setRandomize(value: boolean): void;
  /**
   * Returns the seed to use right now. With "randomize" on, that's a new random
   * seed (and the text field is updated to show it). Otherwise it's the value typed
   * in the field, or `undefined` if that can't be parsed (and {@link error} is set).
   *
   * The function's identity doesn't change between renders (it reads the current
   * values through refs), so panels can list it in effect/callback dependencies.
   */
  resolve(): bigint | undefined;
}

export function useSeedState(initial: bigint, initialRandomize = true): SeedState {
  const [seedText, setSeedTextRaw] = useState(initial.toString());
  const [randomize, setRandomize] = useState(initialRandomize);
  const [error, setError] = useState<string | null>(null);

  // keep the latest values in refs, so that `resolve` can read them without its identity changing
  const seedTextRef = useRef(seedText);
  seedTextRef.current = seedText;
  const randomizeRef = useRef(randomize);
  randomizeRef.current = randomize;

  const setSeedText = useCallback((value: string) => {
    setSeedTextRaw(value);
    setError(null);
  }, []);

  const resolve = useCallback((): bigint | undefined => {
    if (randomizeRef.current) {
      const seed = randomSeed();
      setSeedTextRaw(seed.toString());
      setError(null);
      return seed;
    }
    try {
      const seed = parseSeed(seedTextRef.current);
      setError(null);
      return seed;
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      return undefined;
    }
  }, []);

  return { seedText, randomize, error, setSeedText, setRandomize, resolve };
}
