import { lazy, Suspense, useRef } from 'react';
import { PRNGType } from 'fast-prng-wasm';
import { libraryDescriptorFor } from '../generators/registry';
import { smallLcgDescriptor, tinyLcgDescriptor, VILLAIN_PARAMS, SMALL_LCG_LINES } from '../generators/villains';
import { RANDU_PLANE_COUNT, RANDU_VIEW_HEIGHT } from '../scene/randu';
import { useHasBeenInView, NEAR_VIEWPORT_MARGIN } from '../hooks/useInView';
import { PairScatter } from './PairScatter';
import { HistogramCanvas } from './HistogramCanvas';

// three.js is large and only the 3-D view needs it, so we load it separately,
// when the 3-D exhibit gets near the viewport
const Randu3D = lazy(() => import('./Randu3D').then((m) => ({ default: m.Randu3D })));

const HISTOGRAM_DRAWS = 10_000_000;
const HISTOGRAM_BINS = 48;
const SCATTER_POINTS = 100_000;

// we use a non-SIMD library generator as the "good" example, because it's available
// on every runtime and produces the same output on all of them
const GOOD = libraryDescriptorFor(PRNGType.Xoroshiro128Plus);

export function QualityPanel() {
  const randuExhibitRef = useRef<HTMLDivElement>(null);
  // once the 3-D view has loaded it stays mounted (it pauses itself while it's off screen)
  const show3d = useHasBeenInView(randuExhibitRef, NEAR_VIEWPORT_MARGIN);

  return (
    <div className="quality">
      <p className="section__note">
        These generators are <strong>deliberately broken and demo-only</strong>. They aren't part
        of this library, and they show why you shouldn't roll your own. A modern{' '}
        <code>Math.random</code> is <strong>not</strong> one of these, and it passes every test on
        this page. This section is about what it takes to <em>trust</em> a generator.
      </p>

      <div className="exhibit">
        <h3 className="exhibit__title">1 · The histogram catches only the crudest failure</h3>
        <div className="exhibit__pair">
          <figure>
            <HistogramCanvas descriptor={tinyLcgDescriptor} draws={HISTOGRAM_DRAWS} bins={HISTOGRAM_BINS} />
            <figcaption className="villain-cap">
              Tiny LCG. It only has {VILLAIN_PARAMS.tinyLcg.modulus} possible outputs, so its histogram is a comb.
            </figcaption>
          </figure>
          <figure>
            <HistogramCanvas descriptor={GOOD} draws={HISTOGRAM_DRAWS} bins={HISTOGRAM_BINS} />
            <figcaption>{GOOD.label} fills every bin.</figcaption>
          </figure>
        </div>
        <p className="muted">
          A flat histogram is necessary, but it's nowhere near enough. The two broken generators
          below both have <em>perfectly flat</em> histograms.
        </p>
      </div>

      <div className="exhibit">
        <h3 className="exhibit__title">2 · A 2-D scatter reveals the lattice that a histogram hides</h3>
        <div className="exhibit__pair">
          <figure>
            <PairScatter descriptor={smallLcgDescriptor} count={SCATTER_POINTS} />
            <figcaption className="villain-cap">
              Small LCG. Its pairs collapse onto just {SMALL_LCG_LINES} lines.
            </figcaption>
          </figure>
          <figure>
            <PairScatter descriptor={GOOD} count={SCATTER_POINTS} />
            <figcaption>{GOOD.label} fills the square.</figcaption>
          </figure>
        </div>
      </div>

      <div className="exhibit" ref={randuExhibitRef}>
        <h3 className="exhibit__title">3 · RANDU looks fine until you reach the third dimension</h3>
        <p className="muted exhibit__lede">
          RANDU (IBM, 1960s) is uniform in a histogram <em>and</em> in a 2-D scatter. But every
          consecutive triple lands on one of just {RANDU_PLANE_COUNT} planes, which you can't see
          until you rotate a 3-D plot to the right angle. Drag to orbit, or press "Reveal the{' '}
          {RANDU_PLANE_COUNT} planes".
        </p>
        <div style={{ minHeight: RANDU_VIEW_HEIGHT }}>
          {show3d ? (
            <Suspense fallback={<p className="muted">Loading the 3-D view…</p>}>
              <Randu3D />
            </Suspense>
          ) : null}
        </div>
      </div>

      <p className="quality__closing">
        A histogram only catches a collapse, a 2-D scatter catches the lattice, and RANDU's defect
        doesn't show up until 3-D. Looking at plots isn't enough to trust a generator. It has to
        pass rigorous, high-dimensional test batteries (<strong>BigCrush</strong>,{' '}
        <strong>PractRand</strong>), and this library's algorithms do. There is also one real quality
        difference from <code>Math.random</code>. <strong>PCG doesn't have weak low-order bits</strong>,
        unlike the xorshift128+ behind <code>Math.random</code> and this library's own{' '}
        <code>+</code> variants.
      </p>
    </div>
  );
}
