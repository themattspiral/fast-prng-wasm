export type BarKind = 'primary' | 'muted' | 'baseline' | 'villain';

export interface Bar {
  id: string;
  label: string;
  /** Numeric magnitude driving bar width. */
  value: number;
  /** Right-aligned formatted value shown on the bar. */
  display: string;
  kind: BarKind;
  /** Optional pending/empty state (e.g. unavailable / not yet measured). */
  placeholder?: string;
}

interface BarChartProps {
  bars: Bar[];
  /** Fixed max for width scaling; defaults to the largest bar value. */
  max?: number;
}

export function BarChart({ bars, max }: BarChartProps) {
  const scale = max ?? Math.max(1, ...bars.map((b) => b.value));
  return (
    <div className="barchart">
      {bars.map((bar) => (
        <div className="barchart__row" key={bar.id}>
          <span className="barchart__label">{bar.label}</span>
          <div className="barchart__track">
            {bar.placeholder ? (
              <span className="barchart__placeholder">{bar.placeholder}</span>
            ) : (
              <div
                className={`barchart__fill barchart__fill--${bar.kind}`}
                style={{ width: `${Math.max(1.5, (bar.value / scale) * 100)}%` }}
              >
                <span className="barchart__value">{bar.display}</span>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
