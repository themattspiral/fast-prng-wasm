import { useCallback, useEffect, useRef, useState } from 'react';
import type { RandomGenerator } from 'fast-prng-wasm';
import { LIBRARY_DESCRIPTORS, libraryDescriptorFor } from '../generators/registry';
import { mathRandomDescriptor } from '../generators/builtin';
import { safeCreate } from '../generators/create';
import { DEFAULT_PRNG_TYPE } from '../generators/simd';
import type { GeneratorDescriptor } from '../generators/types';
import { useSeedState } from '../hooks/useSeedState';
import { SeedControls } from './SeedControls';

// Each key is a method on RandomGenerator; `float` is the only one Math.random
// can answer, which is the whole point of this panel.
const FORMATS = [
  { key: 'int64', label: 'int64()', desc: '64-bit unsigned integer (bigint)' },
  { key: 'int53', label: 'int53()', desc: '53-bit integer (number)' },
  { key: 'int32', label: 'int32()', desc: '32-bit integer (number)' },
  { key: 'float', label: 'float()', desc: '53-bit float in [0, 1)' },
  { key: 'coord', label: 'coord()', desc: '53-bit float in [-1, 1)' },
] as const;

type FormatKey = (typeof FORMATS)[number]['key'];

const DEFAULT_SEED = 20260830n;

function formatValue(key: FormatKey, gen: RandomGenerator): string {
  switch (key) {
    case 'int64': return gen.int64().toString();
    case 'int53': return gen.int53().toLocaleString();
    case 'int32': return gen.int32().toLocaleString();
    // float / coord — show plenty of digits without runaway width.
    case 'float': return gen.float().toFixed(9);
    case 'coord': return gen.coord().toFixed(9);
  }
}

export function FormatsPanel() {
  const seedState = useSeedState(DEFAULT_SEED);
  // Start on the algorithm this runtime actually defaults to, so a non-SIMD
  // runtime doesn't open on a SIMD type the guard would reject.
  const [descriptor, setDescriptor] = useState<GeneratorDescriptor>(() => libraryDescriptorFor(DEFAULT_PRNG_TYPE));
  const [libraryValues, setLibraryValues] = useState<Record<FormatKey, string>>();
  const [mathFloat, setMathFloat] = useState<string>();
  const [draws, setDraws] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const libraryRef = useRef<RandomGenerator | null>(null);
  const mathRef = useRef<(() => number) | null>(null);

  const drawNext = useCallback(() => {
    const gen = libraryRef.current;
    if (!gen) return;
    const values = {} as Record<FormatKey, string>;
    for (const { key } of FORMATS) values[key] = formatValue(key, gen);
    setLibraryValues(values);
    setMathFloat(mathRef.current ? mathRef.current().toFixed(9) : undefined);
    setDraws((n) => n + 1);
  }, []);

  const resolveSeed = seedState.resolve;
  const rebuild = useCallback(() => {
    const seed = resolveSeed();
    if (seed === undefined) return;
    const { stream, error: createError } = safeCreate(descriptor, { seed });
    if (!stream || !stream.library) {
      libraryRef.current = null;
      setError(createError);
      setLibraryValues(undefined);
      setMathFloat(undefined);
      setDraws(0);
      return;
    }
    setError(null);
    libraryRef.current = stream.library;
    mathRef.current = mathRandomDescriptor.create().float;
    setDraws(0);
    drawNext();
  }, [descriptor, drawNext, resolveSeed]);

  // Build on mount and whenever the chosen generator changes (rebuild's identity
  // changes only with `descriptor`, since its other deps are stable).
  useEffect(() => { rebuild(); }, [rebuild]);

  return (
    <div className="formats">
      <div className="controls-row">
        <label className="control">
          <span>Generator</span>
          <select
            value={descriptor.id}
            onChange={(e) => {
              const next = LIBRARY_DESCRIPTORS.find((d) => d.id === e.target.value);
              if (next) setDescriptor(next);
            }}
          >
            {LIBRARY_DESCRIPTORS.map((d) => (
              <option key={d.id} value={d.id}>{d.label}</option>
            ))}
          </select>
        </label>
        <SeedControls
          seedText={seedState.seedText}
          randomize={seedState.randomize}
          onSeedTextChange={seedState.setSeedText}
          onRandomizeChange={seedState.setRandomize}
          onApply={rebuild}
          applyLabel="Reseed"
          error={seedState.error}
        />
      </div>

      {error ? (
        <p className="error" role="alert">{error}</p>
      ) : (
        <>
          <div className="formats__grid">
            <div className="formats__col">
              <h3 className="formats__gen">{descriptor.label}</h3>
              <p className="formats__sub">Ask for any of five output formats:</p>
              <dl className="formats__list">
                {FORMATS.map(({ key, label, desc }) => (
                  <div className="formats__item" key={key}>
                    <dt>
                      <code>{label}</code>
                      <span className="formats__desc">{desc}</span>
                    </dt>
                    <dd className="mono">{libraryValues?.[key] ?? '—'}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div className="formats__col formats__col--muted">
              <h3 className="formats__gen">Math.random</h3>
              <p className="formats__sub">Offers exactly one format:</p>
              <dl className="formats__list">
                {FORMATS.map(({ key, desc }) => (
                  <div className="formats__item" key={key}>
                    <dt><span className="formats__desc formats__desc--lead">{desc}</span></dt>
                    <dd className="mono">
                      {key === 'float' ? (mathFloat ?? '—') : <span className="unavailable">unavailable</span>}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>

          <div className="controls-row">
            <button type="button" onClick={drawNext}>Draw next</button>
            <span className="muted">draw #{draws}</span>
            <span className="muted">Reseed with the same seed (randomize off) to reproduce this exact sequence.</span>
          </div>
        </>
      )}
    </div>
  );
}
