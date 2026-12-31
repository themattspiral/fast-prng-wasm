/// <reference lib="webworker" />
import { RandomGenerator } from 'fast-prng-wasm';
import type { OutboundMessage, StartMessage } from './messages';

/**
 * A Monte Carlo pi worker. Every worker gets the same seeds from the main thread
 * and its own stream id (a Xoshiro jump / PCG stream increment), so each one draws
 * from a different, non-overlapping part of the same generator (see section 2).
 *
 * The points are generated and tested inside WASM by batchTestUnitCirclePoints().
 * We only report the counts for each batch, never a running total. The main thread
 * adds them up as BigInt, so a long "run until stopped" session can't go past 2^53
 * and lose precision.
 */

const ctx = self as unknown as DedicatedWorkerGlobalScope;

/**
 * Generates and tests points in batches, and reports each batch. With a target, it
 * stops when the target is reached. Without one ("run until stopped") it never
 * returns, and the run ends when the page terminates this worker.
 */
function run(generator: RandomGenerator, batchSize: number, target: number | null): void {
  let generated = 0; // only used with a fixed target, which is always far below 2^53

  while (target === null || generated < target) {
    const count = target === null ? batchSize : Math.min(batchSize, target - generated);

    const batchStartMs = performance.now();
    const inside = generator.batchTestUnitCirclePoints(count);
    const batchEndMs = performance.now();
    generated += count;
    ctx.postMessage({
      type: 'progress', deltaInside: inside, deltaGenerated: count, batchStartMs, batchEndMs,
    } satisfies OutboundMessage);
  }

  ctx.postMessage({ type: 'done' } satisfies OutboundMessage);
}

ctx.onmessage = (event: MessageEvent<StartMessage>) => {
  const message = event.data;
  let generator: RandomGenerator;
  try {
    generator = new RandomGenerator(message.prngType, message.seeds, message.streamId);
  } catch (err) {
    ctx.postMessage({ type: 'error', message: err instanceof Error ? err.message : String(err) } satisfies OutboundMessage);
    return;
  }
  run(generator, message.batchSize, message.target);
};
