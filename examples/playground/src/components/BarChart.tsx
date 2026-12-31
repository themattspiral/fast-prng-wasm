export type BarKind = 'primary' | 'muted' | 'baseline' | 'villain';

export interface Bar {
  id: string;
  label: string;
  /** The number that sets the bar's width. */
  value: number;
  /** Formatted value shown on the bar. */
  display: string;
  kind: BarKind;
  /** Text shown in place of the bar when there isn't a value (e.g. not measured yet, or unavailable). */
  placeholder?: string;
}

interface BarChartProps {
  bars: Bar[];
  /** The value that a full-width bar represents. Defaults to the largest bar's value. */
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
