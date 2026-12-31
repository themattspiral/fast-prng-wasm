import { VILLAIN_PARAMS } from '../generators/villains';

/**
 * Every 3 consecutive RANDU values (a, b, c), each in [0, 1), satisfy
 *   9a - 6b + c = a whole number
 * so as (x, y, z) points they all lie on one of 15 parallel planes, and those
 * planes share the normal (9, -6, 1). The planes can only be told apart when
 * looking in a direction that lies within them. From most other angles the points
 * look random, and a 2-D scatter doesn't show the problem at all.
 *
 * Looking along the normal shows the planes face-on, all on top of each other,
 * which hides them completely.
 */
export const RANDU_PLANE_NORMAL: readonly [number, number, number] = [9, -6, 1];
export const RANDU_PLANE_COUNT = 15;

/**
 * A viewing direction that lies within the planes. It's perpendicular to
 * RANDU_PLANE_NORMAL (9*1 - 6*2 + 1*3 = 0), so from here every plane is seen
 * edge-on, as a line.
 */
export const RANDU_REVEAL_DIRECTION: readonly [number, number, number] = [1, 2, 3];

/** Height of the 3-D view, in px. */
export const RANDU_VIEW_HEIGHT = 380;

/** Returns the positions (flattened x, y, z) of `count` consecutive RANDU points in the unit cube. */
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
