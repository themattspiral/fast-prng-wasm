import { RuntimeBanner } from './components/RuntimeBanner';
import { Section } from './components/Section';
import { ComingSoon } from './components/ComingSoon';
import { FormatsPanel } from './components/FormatsPanel';
import { ThroughputPanel } from './components/ThroughputPanel';
import { ReproducibilityPanel } from './components/ReproducibilityPanel';
import { ParallelPanel } from './components/ParallelPanel';

export function App() {
  return (
    <div className="app">
      <header className="app__header">
        <h1>fast-prng-wasm</h1>
        <p className="app__lead">
          An interactive tour of what this library gives you that the built-in{' '}
          <code>Math.random</code> can't.
        </p>
        <p className="app__intro">
          Modern engines back <code>Math.random</code> with a strong, fast generator, and it clears
          the same uniformity checks these generators do — so this isn't a "better randomness"
          pitch. What <code>Math.random</code> gives you is a single, <strong>unseedable</strong>{' '}
          stream of floats whose algorithm is the engine's choice. <code>fast-prng-wasm</code> adds
          the capabilities that stream lacks: <strong>seedable, reproducible</strong> sequences;{' '}
          <strong>parallel non-overlapping streams</strong>; <strong>bulk throughput with SIMD</strong>;{' '}
          <strong>multiple output formats</strong>; a choice of <strong>vetted algorithms</strong> that
          behave <strong>identically across engines</strong>; and{' '}
          <strong>PCG's clean low-order bits</strong>.
        </p>
        <RuntimeBanner />
      </header>

      <main className="app__sections">
        <Section
          badge="①"
          title="Same seed, same world"
          tagline="Reproducibility — a seed pins the exact stream, every run, every machine."
          body={<ReproducibilityPanel />}
        />

        <Section
          badge="②"
          title="Parallel, reproducible streams"
          tagline="Many workers, non-overlapping streams, an aggregate result that reproduces run-to-run."
          body={<ParallelPanel />}
        />

        <Section
          badge="③"
          title="Throughput & SIMD"
          tagline="Bulk array fills — measured live on your machine — where SIMD is the differentiator."
          body={<ThroughputPanel />}
        />

        <Section
          badge="④"
          title="Output formats"
          tagline="Ask for the number shape you need — Math.random only ever hands back a float."
          body={<FormatsPanel />}
        />

        <Section
          badge="⑤"
          title="Why generator quality matters"
          tagline="A cautionary tour of deliberately broken generators — not a knock on Math.random, which is fine here."
          aside
          body={<ComingSoon what="2-D lattice, RANDU's 3-D planes, and a skewed histogram" />}
        />
      </main>

      <footer className="app__footer">
        <p>
          <a href="https://github.com/themattspiral/fast-prng-wasm">fast-prng-wasm on GitHub</a>
          {' · '}
          <a href="https://www.npmjs.com/package/fast-prng-wasm">npm</a>
        </p>
        <p className="muted">
          These generators are fast and high-quality, but <strong>not</strong> cryptographically
          secure. Don't use them for security-sensitive work.
        </p>
      </footer>
    </div>
  );
}
