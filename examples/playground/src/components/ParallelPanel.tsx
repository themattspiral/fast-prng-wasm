import { useCallback, useEffect, useRef, useState } from 'react';
import { seed64Array } from 'fast-prng-wasm';
import { LIBRARY_DESCRIPTORS, libraryDescriptorFor } from '../generators/registry';
import { MAX_SEED_COUNT } from '../generators/library';
import { DEFAULT_PRNG_TYPE } from '../generators/simd';
import { safeCreate } from '../generators/create';
import { LOGICAL_CORE_COUNT } from '../util/cores';
import { piEstimate } from '../util/pi';
import { useSeedState } from '../hooks/useSeedState';
import { SeedControls } from './SeedControls';
import { GeneratorSelect } from './GeneratorSelect';
import type { GeneratorDescriptor } from '../generators/types';
import type { OutboundMessage, StartMessage } from '../workers/messages';

const BATCH_SIZE = 10_000_000;
const UPDATE_MS = 150;
const INITIAL_SEED = 777n;
const MS_PER_SECOND = 1000;
// the rate shown during a run is measured over each worker's batches from the last RATE_WINDOW_MS
const RATE_WINDOW_MS = 2000;
// "Run until stopped" doesn't have a target to fill a worker's bar toward, so the bar
// fills up once for every CONTINUOUS_LAP_POINTS that the worker generates, and then starts over
const CONTINUOUS_LAP_POINTS = 200_000_000n;

const TARGETS = [
  { key: '100M', label: '100 million points', points: 100_000_000 },
  { key: '1B', label: '1 billion points', points: 1_000_000_000 },
  { key: '10B', label: '10 billion points', points: 10_000_000_000 },
  { key: 'cont', label: 'Run until stopped', points: null },
] as const;
type TargetKey = (typeof TARGETS)[number]['key'];

interface View {
  generated: bigint;
  perWorker: bigint[];
  elapsedMs: number;
  ratePerSec: number;
  progress: number | null;
  piText: string;
  errText: string | null;
}

const EMPTY_VIEW: View = { generated: 0n, perWorker: [], elapsedMs: 0, ratePerSec: 0, progress: null, piText: '—', errText: null };

/** One batch from a worker, timed on that worker's own clock. */
interface BatchTiming {
  startMs: number;
  endMs: number;
  points: number;
}

/** A worker's batch timing during a run. */
interface WorkerTiming {
  /** When the worker's first batch started (null until a batch has arrived). */
  firstStartMs: number | null;
  /** When the worker's latest batch ended. */
  lastEndMs: number;
  /** The worker's batches that ended within the last RATE_WINDOW_MS. */
  recentBatches: BatchTiming[];
}

function newWorkerTiming(): WorkerTiming {
  return { firstStartMs: null, lastEndMs: 0, recentBatches: [] };
}

/** Adds a batch to a worker's timing, and drops the batches that are now older than the rate window. */
function recordBatch(timing: WorkerTiming, batch: BatchTiming): void {
  if (timing.firstStartMs === null) timing.firstStartMs = batch.startMs;
  timing.lastEndMs = batch.endMs;
  timing.recentBatches.push(batch);
  const windowStartMs = batch.endMs - RATE_WINDOW_MS;
  while (timing.recentBatches[0].endMs <= windowStartMs) timing.recentBatches.shift();
}

function pointsPerSecond(points: number, spanMs: number): number {
  return spanMs > 0 ? points / (spanMs / MS_PER_SECOND) : 0;
}

/**
 * Returns a worker's rate over its recent batches. Until the worker has been
 * running for RATE_WINDOW_MS those are all of its batches, so this is its average
 * rate so far.
 */
function recentRate(timing: WorkerTiming): number {
  const batches = timing.recentBatches;
  if (batches.length === 0) return 0;
  let points = 0;
  for (const batch of batches) points += batch.points;
  return pointsPerSecond(points, batches[batches.length - 1].endMs - batches[0].startMs);
}

/** Returns a worker's average rate over its whole run. */
function runAverageRate(timing: WorkerTiming, generated: bigint): number {
  if (timing.firstStartMs === null) return 0;
  return pointsPerSecond(Number(generated), timing.lastEndMs - timing.firstStartMs);
}

/** Returns how full a worker's bar is, from 0 to 1. A null target means "Run until stopped". */
function workerFill(generated: bigint, target: number | null): number {
  if (target === null) return Number(generated % CONTINUOUS_LAP_POINTS) / Number(CONTINUOUS_LAP_POINTS);
  return target > 0 ? Math.min(1, Number(generated) / target) : 1;
}

function formatCount(n: bigint): string {
  const x = Number(n);
  if (x >= 1e9) return `${(x / 1e9).toFixed(x >= 1e10 ? 1 : 2)} B`;
  if (x >= 1e6) return `${(x / 1e6).toFixed(1)} M`;
  if (x >= 1e3) return `${(x / 1e3).toFixed(1)} K`;
  return n.toString();
}

function formatRate(x: number): string {
  if (x >= 1e9) return `${(x / 1e9).toFixed(2)} B pts/s`;
  if (x >= 1e6) return `${(x / 1e6).toFixed(0)} M pts/s`;
  if (x >= 1e3) return `${(x / 1e3).toFixed(0)} K pts/s`;
  return `${x.toFixed(0)} pts/s`;
}

export function ParallelPanel() {
  const seedState = useSeedState(INITIAL_SEED, false);
  const [descriptor, setDescriptor] = useState<GeneratorDescriptor>(() => libraryDescriptorFor(DEFAULT_PRNG_TYPE));
  const [workerCount, setWorkerCount] = useState(LOGICAL_CORE_COUNT);
  const [targetKey, setTargetKey] = useState<TargetKey>('1B');
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>(EMPTY_VIEW);
  // the number of points each worker was asked for in the current run (null for "Run until stopped")
  const [workerTargets, setWorkerTargets] = useState<(number | null)[]>([]);

  // the state of a run is kept in refs, and the UI is updated from them on a timer
  const workersRef = useRef<Worker[]>([]);
  const insideRef = useRef(0n);
  const generatedRef = useRef(0n);
  const perWorkerRef = useRef<bigint[]>([]);
  const workerTimingRef = useRef<WorkerTiming[]>([]);
  const doneCountRef = useRef(0);
  const startRef = useRef(0);
  const targetRef = useRef<number | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stopRef = useRef<() => void>(() => {});

  const teardown = useCallback(() => {
    for (const worker of workersRef.current) worker.terminate();
    workersRef.current = [];
    if (intervalRef.current !== null) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  // Updates the UI from the run state. The rate is the sum of each worker's own rate,
  // which comes from the times that the worker measured for its batches. So it doesn't
  // depend on when the worker's messages happen to reach this thread.
  // During a run we show the recent rate, and at the end (`runEnded`) the average for the whole run.
  const snapshot = useCallback((runEnded: boolean) => {
    const generated = generatedRef.current;
    const inside = insideRef.current;
    const perWorker = perWorkerRef.current;
    let rate = 0;
    workerTimingRef.current.forEach((timing, w) => {
      rate += runEnded ? runAverageRate(timing, perWorker[w]) : recentRate(timing);
    });
    const pi = piEstimate(inside, generated);
    setView({
      generated,
      perWorker: [...perWorker],
      elapsedMs: performance.now() - startRef.current,
      ratePerSec: rate,
      progress: targetRef.current === null ? null : Number(generated) / targetRef.current,
      piText: pi ? pi.toFixed(9) : '—',
      errText: pi ? pi.minus(Math.PI).abs().toFixed(9) : null,
    });
  }, []);

  // terminate the workers if the component unmounts during a run
  useEffect(() => teardown, [teardown]);

  const start = useCallback(() => {
    const seed = seedState.resolve();
    if (seed === undefined) return;
    const prngType = descriptor.prngType;
    if (!prngType) return;

    // create the generator here on the main thread first, so that an unavailable
    // choice (e.g. a SIMD type on a runtime without SIMD) shows its error now,
    // instead of in every worker after they start
    const check = safeCreate(descriptor, { seed });
    if (!check.stream) {
      setError(check.error);
      return;
    }

    teardown();
    const seeds = seed64Array(MAX_SEED_COUNT, seed);
    const workers = workerCount;
    const target = TARGETS.find((t) => t.key === targetKey)?.points ?? null;

    // split a fixed target evenly across the workers (the last one also gets the
    // remainder). Each worker gets a unique streamId, so they all draw non-overlapping
    // streams from the same seeds.
    const perWorkerTarget: (number | null)[] = target === null
      ? new Array(workers).fill(null)
      : (() => {
          const base = Math.floor(target / workers);
          const arr = new Array<number>(workers).fill(base);
          arr[workers - 1] = base + (target - base * workers);
          return arr;
        })();

    insideRef.current = 0n;
    generatedRef.current = 0n;
    perWorkerRef.current = new Array(workers).fill(0n);
    workerTimingRef.current = Array.from({ length: workers }, newWorkerTiming);
    doneCountRef.current = 0;
    targetRef.current = target;
    startRef.current = performance.now();
    setError(null);
    setDone(false);
    setWorkerTargets(perWorkerTarget);
    setView({ ...EMPTY_VIEW, perWorker: new Array(workers).fill(0n) });

    const stopRun = () => {
      teardown();
      snapshot(true);
      setRunning(false);
    };
    const finishRun = () => {
      teardown();
      snapshot(true);
      setRunning(false);
      setDone(true);
    };
    stopRef.current = stopRun;

    const handle = (w: number, msg: OutboundMessage) => {
      if (msg.type === 'progress') {
        insideRef.current += BigInt(msg.deltaInside);
        generatedRef.current += BigInt(msg.deltaGenerated);
        perWorkerRef.current[w] += BigInt(msg.deltaGenerated);
        recordBatch(workerTimingRef.current[w], {
          startMs: msg.batchStartMs, endMs: msg.batchEndMs, points: msg.deltaGenerated,
        });
      } else if (msg.type === 'done') {
        doneCountRef.current += 1;
        if (doneCountRef.current === workers) finishRun();
      } else {
        setError(msg.message);
        stopRun();
      }
    };

    const spawned: Worker[] = [];
    for (let w = 0; w < workers; w++) {
      const worker = new Worker(new URL('../workers/pmc.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (e: MessageEvent<OutboundMessage>) => handle(w, e.data);
      worker.onerror = (e) => { setError(e.message || 'Worker error'); stopRun(); };
      const startMsg: StartMessage = {
        type: 'start', prngType, seeds, streamId: w, batchSize: BATCH_SIZE, target: perWorkerTarget[w],
      };
      worker.postMessage(startMsg);
      spawned.push(worker);
    }
    workersRef.current = spawned;
    intervalRef.current = setInterval(() => snapshot(false), UPDATE_MS);
    setRunning(true);
  }, [descriptor, workerCount, targetKey, seedState, snapshot, teardown]);

  const continuous = targetKey === 'cont';

  return (
    <div className="parallel">
      <p className="section__note">
        Every worker shares the <strong>same seeds</strong> but gets a <strong>unique stream</strong>{' '}
        (a Xoshiro jump / PCG stream increment), so the workers cover non-overlapping stretches of
        one generator without having to coordinate. With a fixed point count, the same seed and the
        same worker count give an <strong>identical π on every run</strong>.{' '}
        <code>Math.random</code> can't be seeded, and can't be split into coordinated streams.
      </p>

      <div className="controls-row">
        <GeneratorSelect label="Generator" options={LIBRARY_DESCRIPTORS} value={descriptor} onChange={setDescriptor} />
        <label className="control">
          <span>Workers: {workerCount} of {LOGICAL_CORE_COUNT}</span>
          <input
            type="range" min={1} max={LOGICAL_CORE_COUNT} step={1} value={workerCount}
            disabled={running}
            onChange={(e) => setWorkerCount(Number(e.target.value))}
          />
        </label>
        <label className="control">
          <span>Total points</span>
          <select value={targetKey} disabled={running} onChange={(e) => setTargetKey(e.target.value as TargetKey)}>
            {TARGETS.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
          </select>
        </label>
      </div>

      <div className="controls-row">
        <SeedControls
          seedText={seedState.seedText}
          randomize={seedState.randomize}
          onSeedTextChange={seedState.setSeedText}
          onRandomizeChange={seedState.setRandomize}
          onApply={running ? () => {} : start}
          applyLabel={running ? 'Running…' : 'Start'}
          error={seedState.error}
        />
        {running ? <button type="button" className="secondary" onClick={() => stopRef.current()}>Stop</button> : null}
      </div>

      {error ? <p className="error" role="alert">{error}</p> : null}

      <div className="parallel__readout">
        <div className="parallel__pi">
          <div className="parallel__pi-value">π ≈ <span className="mono">{view.piText}</span></div>
          {view.errText ? <div className="muted">error {view.errText}{done ? ' · complete' : running ? ' · live' : ''}</div> : null}
        </div>
        <div className="parallel__stats">
          <div><span className="muted">points</span> <strong className="mono">{formatCount(view.generated)}</strong></div>
          <div><span className="muted">rate</span> <strong className="mono">{formatRate(view.ratePerSec)}</strong></div>
          <div><span className="muted">elapsed</span> <strong className="mono">{(view.elapsedMs / MS_PER_SECOND).toFixed(1)}s</strong></div>
        </div>
      </div>

      {view.progress !== null ? (
        <div className="parallel__progress"><div className="parallel__progress-fill" style={{ width: `${Math.min(100, view.progress * 100)}%` }} /></div>
      ) : continuous && running ? (
        <p className="muted">Running continuously. Press Stop when you've seen enough. (An open-ended run doesn't reproduce, but the runs with a fixed point count do.)</p>
      ) : null}

      {view.perWorker.length > 0 ? (
        <div className="parallel__workers">
          {view.perWorker.map((count, w) => {
            const target = workerTargets[w] ?? null;
            // the lap is the fill element's key, so that when a lap ends the bar starts
            // the next one empty, instead of animating backwards from full
            const lap = target === null ? count / CONTINUOUS_LAP_POINTS : 0n;
            return (
              <div className="parallel__worker" key={w}>
                <span className="parallel__worker-label">#{w}</span>
                <div className="parallel__worker-track">
                  <div className="parallel__worker-fill" key={lap.toString()} style={{ width: `${workerFill(count, target) * 100}%` }} />
                </div>
                <span className="parallel__worker-count mono">{formatCount(count)}</span>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
