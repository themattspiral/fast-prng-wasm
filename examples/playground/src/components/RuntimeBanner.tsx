import { SIMD_SUPPORTED, DEFAULT_PRNG_TYPE } from '../generators/simd';

const CORES = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 1 : 1;

export function RuntimeBanner() {
  return (
    <div className="runtime">
      <span className="runtime__item">
        <span className="runtime__label">Default generator</span>
        <code>{DEFAULT_PRNG_TYPE}</code>
      </span>
      <span className="runtime__item">
        <span className="runtime__label">WASM SIMD</span>
        <strong className={SIMD_SUPPORTED ? 'ok' : 'warn'}>
          {SIMD_SUPPORTED ? 'available' : 'unavailable (default degrades gracefully)'}
        </strong>
      </span>
      <span className="runtime__item">
        <span className="runtime__label">Logical cores</span>
        <strong>{CORES}</strong>
      </span>
    </div>
  );
}
