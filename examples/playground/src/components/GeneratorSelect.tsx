import type { GeneratorDescriptor } from '../generators/types';

interface GeneratorSelectProps {
  label: string;
  options: readonly GeneratorDescriptor[];
  value: GeneratorDescriptor;
  onChange(descriptor: GeneratorDescriptor): void;
}

export function GeneratorSelect({ label, options, value, onChange }: GeneratorSelectProps) {
  return (
    <label className="control">
      <span>{label}</span>
      <select
        value={value.id}
        onChange={(e) => {
          const next = options.find((d) => d.id === e.target.value);
          if (next) onChange(next);
        }}
      >
        {options.map((d) => (
          <option key={d.id} value={d.id}>{d.label}</option>
        ))}
      </select>
      <span className="control__note">{value.note}</span>
    </label>
  );
}
