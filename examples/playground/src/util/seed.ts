/**
 * Parses a seed that the user typed into a bigint. Accepts whole numbers in
 * decimal ("12345") or hex ("0x1f"), and throws for anything else.
 */
export function parseSeed(text: string): bigint {
  const trimmed = text.trim();
  if (trimmed === '') throw new Error('Enter a whole number seed.');
  // BigInt() accepts decimal and 0x / 0o / 0b whole numbers, and throws for anything else
  return BigInt(trimmed);
}

const TWO_POW_64 = 1n << 64n;

/**
 * Returns a new random 64-bit seed. Uses crypto.getRandomValues() when it's available.
 */
export function randomSeed(): bigint {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const parts = new Uint32Array(2);
    crypto.getRandomValues(parts);
    return (BigInt(parts[0]) << 32n) | BigInt(parts[1]);
  }
  // fallback for older environments - combine the time with Math.random
  const hi = BigInt(Math.floor(Math.random() * 0x100000000));
  const lo = BigInt((Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0);
  return ((hi << 32n) | lo) % TWO_POW_64;
}
