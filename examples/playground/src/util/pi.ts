import { BigNumber } from 'bignumber.js';

// Match the pmc example: compute π at high decimal precision so the aggregate is
// exact regardless of how large the (BigInt) point counts grow. The counts
// themselves are BigInt, so nothing here is bounded by 2^53.
BigNumber.config({ DECIMAL_PLACES: 50 });

const FOUR = new BigNumber(4);

/** π ≈ 4 · inside / generated, as a BigNumber (null before any points). */
export function piEstimate(inside: bigint, generated: bigint): BigNumber | null {
  if (generated === 0n) return null;
  return new BigNumber(inside.toString()).times(FOUR).dividedBy(generated.toString());
}
