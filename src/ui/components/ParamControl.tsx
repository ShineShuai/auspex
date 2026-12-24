import { Fragment } from 'preact';
import type { AnySpec } from '../../engine/modules';

export type ParamValue = boolean | number | string;

interface Props {
  spec: AnySpec;
  value: ParamValue | undefined;
  label: string;
  /** The text of an option; the option itself when absent. */
  optionLabel?: (option: string) => string;
  /** One line under a select that says what the chosen option does. */
  hint?: string;
  disabled?: boolean;
  onChange: (value: ParamValue) => void;
}

/** The control for one module parameter: a checkbox, a slider or a select, by the kind of its spec. */
export function ParamControl({
  spec,
  value,
  label,
  optionLabel,
  hint,
  disabled,
  onChange,
}: Props) {
  if (spec.type === 'boolean') {
    return (
      <label class="inline param">
        <input
          type="checkbox"
          checked={value === true}
          disabled={disabled}
          onChange={(e) => onChange(e.currentTarget.checked)}
        />
        {label}
      </label>
    );
  }
  if (spec.type === 'number') {
    return (
      <label class="inline param">
        {label}
        <input
          type="range"
          min={spec.min}
          max={spec.max}
          step={spec.step}
          value={typeof value === 'number' ? value : spec.default}
          onInput={(e) => onChange(Number(e.currentTarget.value))}
        />
        <span>{String(value)}</span>
      </label>
    );
  }
  return (
    <Fragment>
      <label class="inline param">
        {label}
        <select value={String(value)} onChange={(e) => onChange(e.currentTarget.value)}>
          {spec.options.map((o) => (
            <option key={o} value={o}>
              {optionLabel ? optionLabel(o) : o}
            </option>
          ))}
        </select>
      </label>
      {hint ? <p class="muted small param-hint">{hint}</p> : null}
    </Fragment>
  );
}
