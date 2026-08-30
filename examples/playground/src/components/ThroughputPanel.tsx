import { useState } from 'react';
import { COMPARISON_DESCRIPTORS } from '../generators/registry';
import { SIMD_SUPPORTED } from '../generators/simd';
import { measureThroughput, type ThroughputMode } from '../bench/throughput';
import type { GeneratorDescriptor } from '../generators/types';
import { BarChart, type Bar, type BarKind } from './BarChart';

type RateMap = Record<string, { bulk?: number | null; single?: number | null }>;

const MODES: ThroughputMode[] = ['bulk', 'single'];

function kindFor(d: GeneratorDescriptor): BarKind {
  if (d.family === 'builtin') return 'baseline';
  return d.simd ? 'primary' : 'muted';
}

function formatRate(fps: number): string {
  if (fps >= 1e9) return `${(fps / 1e9).toFixed(2)} B/s`;
  if (fps >= 1e6) return `${(fps / 1e6).toFixed(0)} M/s`;
  if (fps >= 1e3) return `${(fps / 1e3).toFixed(0)} K/s`;
  return `${fps.toFixed(0)} /s`;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function toBars(mode: ThroughputMode, rates: RateMap): Bar[] {
  return COMPARISON_DESCRIPTORS.map((d) => {
    const value = rates[d.id]?.[mode];
    const simdUnavailable = d.simd && !SIMD_SUPPORTED;
    return {
      id: d.id,
      label: d.label,
      value: value ?? 0,
      display: value != null ? formatRate(value) : '',
      kind: kindFor(d),
      placeholder: simdUnavailable
        ? 'SIMD unavailable here'
        : value == null
          ? 'run to measure'
          : undefined,
    };
  });
}

export function ThroughputPanel() {
  const [rates, setRates] = useState<RateMap>({});
  const [running, setRunning] = useState(false);
  const [ranOnce, setRanOnce] = useState(false);

  const run = async () => {
    setRunning(true);
    const next: RateMap = {};
    for (const mode of MODES) {
      for (const d of COMPARISON_DESCRIPTORS) {
        // Let the browser paint between generators so bars fill in progressively.
        await sleep(0);
        const result = measureThroughput(mode, d);
        next[d.id] = { ...next[d.id], [mode]: result ? result.floatsPerSecond : null };
        setRates({ ...next });
      }
    }
    setRanOnce(true);
    setRunning(false);
  };

  return (
    <div className="throughput">
      <div className="controls-row">
        <button type="button" onClick={run} disabled={running}>
          {running ? 'Measuring…' : ranOnce ? 'Measure again' : 'Run benchmark'}
        </button>
        <span className="muted">
          Measured live on your machine, right now — descriptive, not a benchmark claim.
        </span>
      </div>

      <div className="throughput__chart">
        <h3 className="throughput__title">Bulk array fill — <code>floatArray()</code> vs a <code>Math.random()</code> loop</h3>
        <p className="muted throughput__sub">
          The library fills its reused WASM buffer; SIMD does two lanes per step. This is the win —
          amortized boundary crossing plus SIMD throughput.
        </p>
        <BarChart bars={toBars('bulk', rates)} />
      </div>

      <div className="throughput__chart">
        <h3 className="throughput__title">Single value — <code>float()</code> vs <code>Math.random()</code></h3>
        <p className="muted throughput__sub">
          One value at a time, with no amortized boundary crossing. A native <code>Math.random</code>{' '}
          is a hard-to-beat intrinsic, so single-value throughput lands in the same ballpark — sometimes
          ahead, sometimes behind, depending on the algorithm and engine. The decisive win is bulk + SIMD
          above, not single values.
        </p>
        <BarChart bars={toBars('single', rates)} />
      </div>

      <p className="throughput__legend muted">
        <span className="swatch swatch--primary" /> SIMD library&nbsp;&nbsp;
        <span className="swatch swatch--muted" /> non-SIMD library&nbsp;&nbsp;
        <span className="swatch swatch--baseline" /> Math.random
      </p>
    </div>
  );
}
