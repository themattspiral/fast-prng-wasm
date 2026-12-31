import type { PRNGType } from 'fast-prng-wasm';

export interface StartMessage {
  type: 'start';
  prngType: PRNGType;
  seeds: bigint[];
  streamId: number;
  batchSize: number;
  /** Points this worker should generate, or null to run until stopped. */
  target: number | null;
}

export type OutboundMessage =
  | {
      type: 'progress';
      deltaInside: number;
      deltaGenerated: number;
      /** When this batch started and ended, on the worker's own performance.now() clock. */
      batchStartMs: number;
      batchEndMs: number;
    }
  | { type: 'done' }
  | { type: 'error'; message: string };
