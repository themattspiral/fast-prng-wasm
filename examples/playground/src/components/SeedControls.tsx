interface SeedControlsProps {
  seedText: string;
  randomize: boolean;
  onSeedTextChange(value: string): void;
  onRandomizeChange(value: boolean): void;
  /** Called when the user clicks the apply button. */
  onApply(): void;
  applyLabel: string;
  error?: string | null;
}

/**
 * A seed input with a "randomize" toggle (the same idea as in the browser-umd demo).
 * With randomize on, applying picks a new random seed. With it off, the typed seed
 * is used as is, so the same seed reproduces the same stream.
 */
export function SeedControls({
  seedText,
  randomize,
  onSeedTextChange,
  onRandomizeChange,
  onApply,
  applyLabel,
  error,
}: SeedControlsProps) {
  return (
    <div className="seed-controls">
      <label className="seed-controls__field">
        <span>Seed</span>
        <input
          type="text"
          className="seed-input"
          inputMode="numeric"
          value={seedText}
          disabled={randomize}
          spellCheck={false}
          onChange={(e) => onSeedTextChange(e.target.value)}
          aria-label="seed value"
        />
      </label>
      <label className="seed-controls__toggle">
        <input
          type="checkbox"
          checked={randomize}
          onChange={(e) => onRandomizeChange(e.target.checked)}
        />
        Randomize
      </label>
      <button type="button" onClick={onApply}>{applyLabel}</button>
      {error ? <span className="seed-controls__error" role="alert">{error}</span> : null}
    </div>
  );
}
