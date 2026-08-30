import { useState } from 'react';
import { COMPARISON_DESCRIPTORS, libraryDescriptorFor } from '../generators/registry';
import { mathRandomDescriptor } from '../generators/builtin';
import { DEFAULT_PRNG_TYPE } from '../generators/simd';
import type { GeneratorDescriptor } from '../generators/types';
import { useSeedState } from '../hooks/useSeedState';
import { SeedControls } from './SeedControls';
import { GeneratorSelect } from './GeneratorSelect';
import { WorldCanvas } from './WorldCanvas';

const INITIAL_SEED = 424242n;

interface WorldPanelProps {
  which: string;
  descriptor: GeneratorDescriptor;
  onDescriptorChange(d: GeneratorDescriptor): void;
  seed: bigint;
  nonce: number;
}

function WorldPanel({ which, descriptor, onDescriptorChange, seed, nonce }: WorldPanelProps) {
  return (
    <div className="world">
      <GeneratorSelect
        label={which}
        options={COMPARISON_DESCRIPTORS}
        value={descriptor}
        onChange={onDescriptorChange}
      />
      <WorldCanvas descriptor={descriptor} seed={seed} nonce={nonce} />
      <p className={descriptor.seedable ? 'world__caption world__caption--ok' : 'world__caption world__caption--warn'}>
        {descriptor.seedable
          ? 'Seedable — regenerates to the exact same world.'
          : 'Unseedable — a new world every time; the seed is ignored.'}
      </p>
    </div>
  );
}

export function ReproducibilityPanel() {
  const seedState = useSeedState(INITIAL_SEED, false);
  const [descriptorA, setDescriptorA] = useState<GeneratorDescriptor>(() => libraryDescriptorFor(DEFAULT_PRNG_TYPE));
  const [descriptorB, setDescriptorB] = useState<GeneratorDescriptor>(mathRandomDescriptor);
  const [applied, setApplied] = useState<{ seed: bigint; nonce: number }>({ seed: INITIAL_SEED, nonce: 0 });

  const regenerate = () => {
    const seed = seedState.resolve();
    if (seed === undefined) return;
    setApplied((prev) => ({ seed, nonce: prev.nonce + 1 }));
  };

  return (
    <div className="reproducibility">
      <p className="section__note">
        Both panels are handed the <strong>same seed</strong>. A seedable generator paints the same
        world every time you press <em>Regenerate</em>; <code>Math.random</code> can't be seeded, so
        its world changes on every press — the seed does nothing.
      </p>

      <div className="controls-row">
        <SeedControls
          seedText={seedState.seedText}
          randomize={seedState.randomize}
          onSeedTextChange={seedState.setSeedText}
          onRandomizeChange={seedState.setRandomize}
          onApply={regenerate}
          applyLabel="Regenerate"
          error={seedState.error}
        />
      </div>

      <div className="worlds">
        <WorldPanel
          which="Panel A"
          descriptor={descriptorA}
          onDescriptorChange={setDescriptorA}
          seed={applied.seed}
          nonce={applied.nonce}
        />
        <WorldPanel
          which="Panel B"
          descriptor={descriptorB}
          onDescriptorChange={setDescriptorB}
          seed={applied.seed}
          nonce={applied.nonce}
        />
      </div>

      <p className="muted">
        Set both panels to the same library generator to see them render an identical world; set one
        to <code>Math.random</code> and it drifts away on every regenerate.
      </p>
    </div>
  );
}
