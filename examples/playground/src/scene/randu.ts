import { VILLAIN_PARAMS } from '../generators/villains';

/**
 * RANDU's triples (u_n, u_{n+1}, u_{n+2}) satisfy 9·u_n − 6·u_{n+1} + u_{n+2} ≡ 0
 * (mod 1), so every point lies on one of 15 parallel planes whose shared normal
 * is (9, −6, 1). Viewed along that normal the planes stack into visible sheets;
 * from almost any other angle the cloud looks random — which is exactly why the
 * defect went unnoticed and why a 2-D scatter can't reveal it.
 */
export const RANDU_PLANE_NORMAL: readonly [number, number, number] = [9, -6, 1];
export const RANDU_PLANE_COUNT = 15;

/** Positions (xyz triples, flattened) for `count` consecutive RANDU points in the unit cube. */
export function randuTriples(count: number): Float32Array {
  const { multiplier, modulus } = VILLAIN_PARAMS.randu;
  let x = 1; // odd seed; RANDU's state must be odd
  const values = new Float64Array(count + 2);
  for (let i = 0; i < values.length; i++) {
    x = (multiplier * x) % modulus;
    values[i] = x / modulus;
  }
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[3 * i] = values[i];
    positions[3 * i + 1] = values[i + 1];
    positions[3 * i + 2] = values[i + 2];
  }
  return positions;
}
