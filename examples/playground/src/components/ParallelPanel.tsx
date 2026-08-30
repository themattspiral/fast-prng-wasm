import { useCallback, useEffect, useRef, useState } from 'react';
import { seed64Array } from 'fast-prng-wasm';
import { LIBRARY_DESCRIPTORS, libraryDescriptorFor } from '../generators/registry';
import { DEFAULT_PRNG_TYPE } from '../generators/simd';
import { safeCreate } from '../generators/create';
import { piEstimate } from '../util/pi';
import { useSeedState } from '../hooks/useSeedState';
import { SeedControls } from './SeedControls';
import { GeneratorSelect } from './GeneratorSelect';
import type { GeneratorDescriptor } from '../generators/types';
import type { OutboundMessage, StartMessage } from '../workers/messages';

const CORES = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
const BATCH_SIZE = 10_000_000;
const UPDATE_MS = 150;
const INITIAL_SEED = 777n;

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
  const [workerCount, setWorkerCount] = useState(CORES);
  const [targetKey, setTargetKey] = useState<TargetKey>('1B');
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<View>(EMPTY_VIEW);

  // All mutable run state lives in refs; the UI is snapshotted from them on a timer.
  const workersRef = useRef<Worker[]>([]);
  const insideRef = useRef(0n);
  const generatedRef = useRef(0n);
  const perWorkerRef = useRef<bigint[]>([]);
  const doneCountRef = useRef(0);
  const startRef = useRef(0);
  const lastSampleRef = useRef<{ gen: bigint; t: number }>({ gen: 0n, t: 0 });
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

  const snapshot = useCallback(() => {
    const generated = generatedRef.current;
    const inside = insideRef.current;
    const now = performance.now();
    const dt = (now - lastSampleRef.current.t) / 1000;
    const rate = dt > 0 ? Number(generated - lastSampleRef.current.gen) / dt : 0;
    lastSampleRef.current = { gen: generated, t: now };
    const pi = piEstimate(inside, generated);
    setView({
      generated,
      perWorker: [...perWorkerRef.current],
      elapsedMs: now - startRef.current,
      ratePerSec: rate,
      progress: targetRef.current === null ? null : Number(generated) / targetRef.current,
      piText: pi ? pi.toFixed(9) : '—',
      errText: pi ? pi.minus(Math.PI).abs().toFixed(9) : null,
    });
  }, []);

  // Terminate workers if the component unmounts mid-run.
  useEffect(() => teardown, [teardown]);

  const start = useCallback(() => {
    const seed = seedState.resolve();
    if (seed === undefined) return;
    const prngType = descriptor.prngType;
    if (!prngType) return;

    // Validate the choice on the main thread first (catches an explicit SIMD type
    // on a non-SIMD runtime) so we don't spawn workers that immediately error.
    const check = safeCreate(descriptor, { seed });
    if (!check.stream) {
      setError(check.error);
      return;
    }

    teardown();
    const seeds = seed64Array(8, seed);
    const workers = workerCount;
    const target = TARGETS.find((t) => t.key === targetKey)?.points ?? null;

    insideRef.current = 0n;
    generatedRef.current = 0n;
    perWorkerRef.current = new Array(workers).fill(0n);
    doneCountRef.current = 0;
    targetRef.current = target;
    startRef.current = performance.now();
    lastSampleRef.current = { gen: 0n, t: startRef.current };
    setError(null);
    setDone(false);
    setView({ ...EMPTY_VIEW, perWorker: new Array(workers).fill(0n) });

    const stopRun = () => {
      teardown();
      snapshot();
      setRunning(false);
    };
    const finishRun = () => {
      teardown();
      snapshot();
      setRunning(false);
      setDone(true);
    };
    stopRef.current = stopRun;

    const handle = (w: number, msg: OutboundMessage) => {
      if (msg.type === 'progress') {
        insideRef.current += BigInt(msg.deltaInside);
        generatedRef.current += BigInt(msg.deltaGenerated);
        perWorkerRef.current[w] += BigInt(msg.deltaGenerated);
      } else if (msg.type === 'done') {
        doneCountRef.current += 1;
        if (doneCountRef.current === workers) finishRun();
      } else {
        setError(msg.message);
        stopRun();
      }
    };

    // Split a fixed target across workers (remainder to the last one). Each worker
    // gets a unique streamId, so they draw non-overlapping streams from one seed.
    const perWorkerTarget: (number | null)[] = target === null
      ? new Array(workers).fill(null)
      : (() => {
          const base = Math.floor(target / workers);
          const arr = new Array<number>(workers).fill(base);
          arr[workers - 1] = base + (target - base * workers);
          return arr;
        })();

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
    intervalRef.current = setInterval(snapshot, UPDATE_MS);
    setRunning(true);
  }, [descriptor, workerCount, targetKey, seedState, snapshot, teardown]);

  const continuous = targetKey === 'cont';

  return (
    <div className="parallel">
      <p className="section__note">
        Every worker shares the <strong>same seeds</strong> but gets a <strong>unique stream</strong>{' '}
        (a Xoshiro jump / PCG stream increment), so they cover non-overlapping stretches of one
        generator with no coordination. For a fixed point count the aggregate π is{' '}
        <strong>identical every run</strong> — same seed, same worker count, same total.{' '}
        <code>Math.random</code> can neither be seeded nor split into coordinated streams.
      </p>

      <div className="controls-row">
        <GeneratorSelect label="Generator" options={LIBRARY_DESCRIPTORS} value={descriptor} onChange={setDescriptor} />
        <label className="control">
          <span>Workers: {workerCount} of {CORES}</span>
          <input
            type="range" min={1} max={CORES} step={1} value={workerCount}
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
          <div><span className="muted">elapsed</span> <strong className="mono">{(view.elapsedMs / 1000).toFixed(1)}s</strong></div>
        </div>
      </div>

      {view.progress !== null ? (
        <div className="parallel__progress"><div className="parallel__progress-fill" style={{ width: `${Math.min(100, view.progress * 100)}%` }} /></div>
      ) : continuous && running ? (
        <p className="muted">Running continuously — press Stop when you've seen enough. (An open-ended run doesn't reproduce; the fixed-point-count runs above do.)</p>
      ) : null}

      {view.perWorker.length > 0 ? (
        <div className="parallel__workers">
          {view.perWorker.map((count, w) => {
            const share = view.generated > 0n ? Number(count) / Number(view.generated) : 0;
            return (
              <div className="parallel__worker" key={w}>
                <span className="parallel__worker-label">#{w}</span>
                <div className="parallel__worker-track"><div className="parallel__worker-fill" style={{ width: `${share * 100}%` }} /></div>
                <span className="parallel__worker-count mono">{formatCount(count)}</span>
              </div>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
