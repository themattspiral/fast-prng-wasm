import { BigNumber } from 'bignumber.js';

// same as the pmc example - we compute pi with BigNumber at a high decimal
// precision, so the result stays precise however large the (BigInt) point counts get
BigNumber.config({ DECIMAL_PLACES: 50 });

const FOUR = new BigNumber(4);

/** Returns the pi estimate (4 * inside / generated), or null before any points are generated. */
export function piEstimate(inside: bigint, generated: bigint): BigNumber | null {
  if (generated === 0n) return null;
  return new BigNumber(inside.toString()).times(FOUR).dividedBy(generated.toString());
}
