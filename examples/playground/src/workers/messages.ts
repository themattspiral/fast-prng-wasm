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

export interface StopMessage { type: 'stop'; }

export type InboundMessage = StartMessage | StopMessage;

export type OutboundMessage =
  | { type: 'progress'; deltaInside: number; deltaGenerated: number }
  | { type: 'done' }
  | { type: 'error'; message: string };
