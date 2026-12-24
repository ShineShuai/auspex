import { useState } from 'preact/hooks';

/**
 * A number field that keeps what the user typed until it loses focus. Half a number ("-", "12.", nothing) is not a
 * number, and a field that shows the state back overwrites it: a cleared field became 0, the minus sign of a west
 * longitude vanished, a count jumped back to 1. Only a finite number is passed on; on blur the field shows the last
 * value passed on (`LunarDateField` does the same for the year).
 */
export function NumberField({
  value,
  onValue,
  step,
  min,
  max,
}: {
  value: number;
  onValue: (n: number) => void;
  step?: number | string;
  min?: number;
  max?: number;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="number"
      step={step}
      min={min}
      max={max}
      value={draft ?? (Number.isFinite(value) ? String(value) : '')}
      onInput={(e) => {
        const text = e.currentTarget.value;
        setDraft(text);
        const n = Number(text);
        if (text.trim() !== '' && Number.isFinite(n)) onValue(n);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}
