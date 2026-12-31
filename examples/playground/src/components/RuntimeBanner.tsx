import { SIMD_SUPPORTED, DEFAULT_PRNG_TYPE } from '../generators/simd';
import { REPORTED_LOGICAL_CORE_COUNT } from '../util/cores';
import { LIBRARY_VERSION_LABEL } from '../util/version';

export function RuntimeBanner() {
  return (
    <div className="runtime">
      <span className="runtime__item">
        <span className="runtime__label">Library version</span>
        <strong>{LIBRARY_VERSION_LABEL}</strong>
      </span>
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
        <strong>{REPORTED_LOGICAL_CORE_COUNT ?? 'unknown'}</strong>
      </span>
    </div>
  );
}
