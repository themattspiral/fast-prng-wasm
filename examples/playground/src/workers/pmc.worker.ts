/// <reference lib="webworker" />
import { RandomGenerator } from 'fast-prng-wasm';
import type { InboundMessage, OutboundMessage } from './messages';

/**
 * One Monte Carlo π worker. It shares the parent's seeds but is handed a unique
 * stream id (a Xoshiro jump / PCG stream increment), so every worker draws a
 * different, non-overlapping stretch of the same generator — the parallel story
 * of pillar ②.
 *
 * All point testing happens inside WASM via batchTestUnitCirclePoints(), and the
 * worker reports only BOUNDED per-batch deltas (never a growing cumulative
 * counter): the main thread sums them into BigInt, so a long "run until stopped"
 * session can't silently overflow 2^53.
 */

const ctx = self as unknown as DedicatedWorkerGlobalScope;

// A MessageChannel schedules the next batch without the ~4ms setTimeout clamp,
// while still returning to the event loop so a 'stop' message can be received
// between batches.
const scheduler = new MessageChannel();

let generator: RandomGenerator | null = null;
let target: number | null = null;
let batchSize = 10_000_000;
let generated = 0; // only used in fixed-target mode; target ≤ 1e10 < 2^53, so safe
let stopped = false;

scheduler.port1.onmessage = () => runBatch();

function runBatch(): void {
  if (stopped || !generator) return;

  let count = batchSize;
  if (target !== null) {
    const remaining = target - generated;
    if (remaining <= 0) {
      ctx.postMessage({ type: 'done' } satisfies OutboundMessage);
      return;
    }
    count = Math.min(batchSize, remaining);
  }

  const inside = generator.batchTestUnitCirclePoints(count);
  generated += count;
  ctx.postMessage({ type: 'progress', deltaInside: inside, deltaGenerated: count } satisfies OutboundMessage);

  if (target !== null && generated >= target) {
    ctx.postMessage({ type: 'done' } satisfies OutboundMessage);
    return;
  }
  scheduler.port2.postMessage(null); // schedule the next batch
}

ctx.onmessage = (event: MessageEvent<InboundMessage>) => {
  const message = event.data;
  if (message.type === 'stop') {
    stopped = true;
    return;
  }
  // start
  try {
    generator = new RandomGenerator(message.prngType, message.seeds, message.streamId, 1000);
    target = message.target;
    batchSize = message.batchSize;
    generated = 0;
    stopped = false;
    scheduler.port2.postMessage(null);
  } catch (err) {
    ctx.postMessage({ type: 'error', message: err instanceof Error ? err.message : String(err) } satisfies OutboundMessage);
  }
};
