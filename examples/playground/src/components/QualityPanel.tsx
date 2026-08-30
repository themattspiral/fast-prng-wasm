import { lazy, Suspense, useState } from 'react';
import { PRNGType } from 'fast-prng-wasm';
import { libraryDescriptorFor } from '../generators/registry';
import { smallLcgDescriptor, tinyLcgDescriptor, VILLAIN_PARAMS, SMALL_LCG_LINES } from '../generators/villains';
import { PairScatter } from './PairScatter';
import { HistogramCanvas } from './HistogramCanvas';

// three.js is heavy and only the 3-D view needs it, so load it on demand.
const Randu3D = lazy(() => import('./Randu3D').then((m) => ({ default: m.Randu3D })));

// A non-SIMD library generator: always available and identical on every runtime,
// so the "good" side of each contrast is stable.
const GOOD = libraryDescriptorFor(PRNGType.Xoroshiro128Plus);
const SMALL_LCG_PERIOD = VILLAIN_PARAMS.smallLcg.modulus;

export function QualityPanel() {
  const [show3d, setShow3d] = useState(false);
  return (
    <div className="quality">
      <p className="section__note">
        These are <strong>deliberately broken, demo-only</strong> generators — the "don't roll your
        own" cautionary tale, not part of this library. A modern <code>Math.random</code> is{' '}
        <strong>not</strong> one of these; it passes every test on this page. The lesson is what it
        takes to <em>trust</em> a generator.
      </p>

      <div className="exhibit">
        <h3 className="exhibit__title">1 · The histogram catches only the crudest failure</h3>
        <div className="exhibit__pair">
          <figure>
            <HistogramCanvas descriptor={tinyLcgDescriptor} draws={40000} bins={48} />
            <figcaption className="villain-cap">
              Tiny LCG — only {VILLAIN_PARAMS.tinyLcg.modulus} possible outputs, so its histogram is a comb.
            </figcaption>
          </figure>
          <figure>
            <HistogramCanvas descriptor={GOOD} draws={40000} bins={48} />
            <figcaption>{GOOD.label} — fills every bin.</figcaption>
          </figure>
        </div>
        <p className="muted">
          A flat histogram is necessary but nowhere near sufficient: the two broken generators below
          both have <em>perfectly flat</em> histograms.
        </p>
      </div>

      <div className="exhibit">
        <h3 className="exhibit__title">2 · A 2-D scatter reveals a lattice a histogram can't</h3>
        <div className="exhibit__pair">
          <figure>
            <PairScatter descriptor={smallLcgDescriptor} count={SMALL_LCG_PERIOD} />
            <figcaption className="villain-cap">
              Small LCG — its pairs collapse onto just {SMALL_LCG_LINES} lines.
            </figcaption>
          </figure>
          <figure>
            <PairScatter descriptor={GOOD} count={SMALL_LCG_PERIOD} />
            <figcaption>{GOOD.label} — fills the square.</figcaption>
          </figure>
        </div>
      </div>

      <div className="exhibit">
        <h3 className="exhibit__title">3 · RANDU looks fine until you reach the third dimension</h3>
        <p className="muted exhibit__lede">
          RANDU (IBM, 1960s) is uniform in a histogram <em>and</em> a 2-D scatter. But every
          consecutive triple lands on one of just 15 planes — invisible until you rotate a 3-D plot to
          the right angle. Drag to orbit, or press "Reveal the planes."
        </p>
        {show3d ? (
          <Suspense fallback={<p className="muted">Loading the 3-D view…</p>}>
            <Randu3D />
          </Suspense>
        ) : (
          <button type="button" onClick={() => setShow3d(true)}>Load the 3-D view</button>
        )}
      </div>

      <p className="quality__closing">
        A histogram catches only a collapse; a 2-D scatter catches the lattice; RANDU's defect hides
        until 3-D. That's why a trustworthy generator has to pass rigorous, high-dimensional test
        batteries (<strong>BigCrush</strong>, <strong>PractRand</strong>) — which this library's
        algorithms do — rather than an eyeball test. And one honest quality edge over{' '}
        <code>Math.random</code>: <strong>PCG has no weak low-order bits</strong>, unlike the
        xorshift128+ behind <code>Math.random</code> and this library's own <code>+</code> variants.
      </p>
    </div>
  );
}
