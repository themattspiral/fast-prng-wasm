/**
 * Parse a user-entered seed into a bigint. Accepts decimal ("12345") and hex
 * ("0x1f") integer text. Throws on anything else so callers can surface a clear
 * message.
 */
export function parseSeed(text: string): bigint {
  const trimmed = text.trim();
  if (trimmed === '') throw new Error('Enter a whole number seed.');
  // BigInt() accepts decimal and 0x/0o/0b integer forms and rejects the rest.
  return BigInt(trimmed);
}

const TWO_POW_64 = 1n << 64n;

/**
 * A fresh random 64-bit seed, shown to the user so they can copy or re-enter it.
 * Uses the platform CSPRNG when available.
 */
export function randomSeed(): bigint {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const parts = new Uint32Array(2);
    crypto.getRandomValues(parts);
    return (BigInt(parts[0]) << 32n) | BigInt(parts[1]);
  }
  // Fallback: combine timing with Math.random (older environments only).
  const hi = BigInt(Math.floor(Math.random() * 0x100000000));
  const lo = BigInt((Date.now() ^ Math.floor(Math.random() * 0x100000000)) >>> 0);
  return ((hi << 32n) | lo) % TWO_POW_64;
}
