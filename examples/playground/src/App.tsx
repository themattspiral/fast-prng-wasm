import { RuntimeBanner } from './components/RuntimeBanner';
import { Section } from './components/Section';
import { FormatsPanel } from './components/FormatsPanel';
import { ThroughputPanel } from './components/ThroughputPanel';
import { ReproducibilityPanel } from './components/ReproducibilityPanel';
import { ParallelPanel } from './components/ParallelPanel';
import { QualityPanel } from './components/QualityPanel';

export function App() {
  return (
    <div className="app">
      <header className="app__header">
        <h1>fast-prng-wasm</h1>
        <p className="app__lead">
          An interactive tour of the features this library adds beyond the built-in{' '}
          <code>Math.random</code>.
        </p>
        <p className="app__intro">
          Modern engines implement <code>Math.random</code> with a strong, fast generator, and it
          passes the same uniformity checks as the generators here. So this isn't a "better
          randomness" pitch. <code>Math.random</code> gives you a single, <strong>unseedable</strong>{' '}
          stream of floats, from an algorithm that the engine chooses. <code>fast-prng-wasm</code> adds{' '}
          <strong>seedable, reproducible</strong> sequences,{' '}
          <strong>parallel non-overlapping streams</strong>, <strong>bulk throughput with SIMD</strong>,{' '}
          <strong>multiple output formats</strong>, a choice of <strong>vetted algorithms</strong> that
          behave <strong>identically across engines</strong>, and{' '}
          <strong>PCG's clean low-order bits</strong>.
        </p>
        <RuntimeBanner />
      </header>

      <main className="app__sections">
        <Section
          badge="①"
          title="Same seed, same world"
          tagline="Reproducibility. A seed pins the exact stream, every run, every machine."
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
          tagline="Bulk array fills (measured live on your machine), where SIMD makes the difference."
          body={<ThroughputPanel />}
        />

        <Section
          badge="④"
          title="Output formats"
          tagline="Ask for the number format you need. Math.random only gives you a float."
          body={<FormatsPanel />}
        />

        <Section
          badge="⑤"
          title="Why generator quality matters"
          tagline="A cautionary tour of deliberately broken generators. Math.random isn't one of them (it's fine here)."
          aside
          body={<QualityPanel />}
        />
      </main>

      <footer className="app__footer">
        <p>
          <a href="https://github.com/themattspiral/fast-prng-wasm">fast-prng-wasm on GitHub</a>
          {' · '}
          <a href="https://www.npmjs.com/package/fast-prng-wasm">npm</a>
          {' · '}
          <a href="https://github.com/themattspiral/fast-prng-wasm/blob/main/docs/js-api.md">API docs</a>
        </p>
        <p className="muted">
          These generators are fast and high-quality, but <strong>not</strong> cryptographically
          secure. Don't use them for security-sensitive work.
        </p>
      </footer>
    </div>
  );
}
