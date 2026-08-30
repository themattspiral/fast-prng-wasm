interface SeedControlsProps {
  seedText: string;
  randomize: boolean;
  onSeedTextChange(value: string): void;
  onRandomizeChange(value: boolean): void;
  /** Fired when the user asks to (re)build with the current seed / a fresh one. */
  onApply(): void;
  applyLabel: string;
  error?: string | null;
}

/**
 * A single-seed input plus a "randomize" toggle, inherited in spirit from the
 * browser-umd demo: with randomize on, applying draws a fresh seed; with it off,
 * the typed seed is used verbatim, so the same seed reproduces the same stream.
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
