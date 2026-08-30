import { useCallback, useRef, useState } from 'react';
import { parseSeed, randomSeed } from '../util/seed';

export interface SeedState {
  seedText: string;
  randomize: boolean;
  error: string | null;
  setSeedText(value: string): void;
  setRandomize(value: boolean): void;
  /**
   * Resolve the seed to apply now: a fresh random seed when "randomize" is on
   * (the field is synced to show it), otherwise the parsed field value. Returns
   * `undefined` and sets {@link error} when the typed value cannot be parsed.
   *
   * Stable across renders (reads current field values through refs), so panels
   * can safely list it in effect/callback dependencies.
   */
  resolve(): bigint | undefined;
}

export function useSeedState(initial: bigint, initialRandomize = true): SeedState {
  const [seedText, setSeedTextRaw] = useState(initial.toString());
  const [randomize, setRandomize] = useState(initialRandomize);
  const [error, setError] = useState<string | null>(null);

  // Mirror the live values so the stable `resolve` below always reads the latest.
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
