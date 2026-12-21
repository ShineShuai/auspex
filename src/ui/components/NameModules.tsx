import { type AnySpec, resolveParams } from '../../engine/modules';
import {
  ELEMENT_FIT_ADVANCED,
  ELEMENT_FIT_PARAM_MODES,
  type ElementFitParams,
  fitChoiceOf,
  nameRegistry,
  VETO_CAP,
} from '../../engine/name';
import { fmt, type MessageKey, t } from '../../i18n';
import {
  applyFitChoice,
  type FitChoice,
  nameSelection,
  setNameCombine,
  setNameEnabled,
  setNameParam,
  setNameVeto,
  setNameWeight,
} from '../nameState';
import { lang } from '../state';
import { moduleKey, optionKey, paramKey } from './NameLabels';
import './name.css';

const WEIGHT_STEP = 5;

const FIT_CHOICES: readonly [Exclude<FitChoice, 'custom'>, MessageKey][] = [
  ['useful', 'nameFitChoiceUseful'],
  ['balance', 'nameFitChoiceBalance'],
  ['combined', 'nameFitChoiceCombined'],
  ['fuyi', 'nameFitChoiceFuyi'],
  ['tiaohou', 'nameFitChoiceTiaohou'],
  ['lack', 'nameFitChoiceLack'],
  ['manual', 'nameFitChoiceManual'],
];

export function NameModules() {
  const L = lang.value;
  const sel = nameSelection.value;
  const label = (key: ReturnType<typeof moduleKey>, fallback: string): string =>
    key ? t(L, key) : fallback;

  const control = (
    moduleId: string,
    key: string,
    spec: AnySpec,
    value: boolean | number | string | undefined,
  ) => {
    const text = label(paramKey(moduleId, key), key);
    if (spec.type === 'boolean') {
      return (
        <label class="inline param" key={key}>
          <input
            type="checkbox"
            checked={value === true}
            onChange={(e) => setNameParam(moduleId, key, e.currentTarget.checked)}
          />
          {text}
        </label>
      );
    }
    if (spec.type === 'number') {
      return (
        <label class="inline param" key={key}>
          {text}
          <input
            type="range"
            min={spec.min}
            max={spec.max}
            step={spec.step}
            value={typeof value === 'number' ? value : spec.default}
            onInput={(e) => setNameParam(moduleId, key, Number(e.currentTarget.value))}
          />
          <span>{String(value)}</span>
        </label>
      );
    }
    return (
      <label class="inline param" key={key}>
        {text}
        <select
          value={String(value)}
          onChange={(e) => setNameParam(moduleId, key, e.currentTarget.value)}
        >
          {spec.options.map((o) => (
            <option key={o} value={o}>
              {label(optionKey(moduleId, key, o), o)}
            </option>
          ))}
        </select>
      </label>
    );
  };

  return (
    <section class="card">
      <h2>{t(L, 'nameModulesTitle')}</h2>
      {nameRegistry.modules.map((m) => {
        const on = sel.enabled.includes(m.id);
        const weight = sel.weights[m.id] ?? m.defaultWeight;
        const values = resolveParams(m.params, sel.params[m.id]);
        const isFit = m.id === 'element-fit';
        const mode = values.mode as ElementFitParams['mode'];
        // The element module shows the parameters of its current mode; the finer ones sit under "advanced".
        const shown = Object.entries(m.params).filter(
          ([key]) =>
            !isFit ||
            (ELEMENT_FIT_PARAM_MODES[key as keyof ElementFitParams]?.includes(mode) &&
              (!key.startsWith('manual') || Number(values.wManual) > 0)),
        );
        const advanced = (key: string) =>
          isFit && (ELEMENT_FIT_ADVANCED as readonly string[]).includes(key);
        const choice = isFit ? fitChoiceOf(values) : null;
        return (
          <div key={m.id} class="module">
            <label class="inline">
              <input
                type="checkbox"
                checked={on}
                onChange={(e) => setNameEnabled(m.id, e.currentTarget.checked)}
              />
              {label(moduleKey(m.id), m.id)}
            </label>
            {on && (
              <span class="name-weight">
                <span class="muted small">{t(L, 'nameWeight')}</span>
                <button
                  type="button"
                  aria-label={t(L, 'nameWeightLess')}
                  disabled={weight <= 0}
                  onClick={() => setNameWeight(m.id, weight - WEIGHT_STEP)}
                >
                  −
                </button>
                <output>{weight}</output>
                <button
                  type="button"
                  aria-label={t(L, 'nameWeightMore')}
                  disabled={weight >= 100}
                  onClick={() => setNameWeight(m.id, weight + WEIGHT_STEP)}
                >
                  +
                </button>
              </span>
            )}
            {on && choice !== null && (
              <label class="inline param">
                {t(L, 'nameFitChoice')}
                <select
                  value={choice}
                  onChange={(e) =>
                    applyFitChoice(e.currentTarget.value as Exclude<FitChoice, 'custom'>)
                  }
                >
                  {FIT_CHOICES.map(([id, key]) => (
                    <option key={id} value={id}>
                      {t(L, key)}
                    </option>
                  ))}
                  {choice === 'custom' && (
                    <option value="custom">{t(L, 'nameFitChoiceCustom')}</option>
                  )}
                </select>
              </label>
            )}
            {on &&
              shown
                .filter(([key]) => !advanced(key))
                .map(([key, spec]) => control(m.id, key, spec, values[key]))}
            {on && shown.some(([key]) => advanced(key)) && (
              <details class="param">
                <summary class="muted small">{t(L, 'nameFitAdvanced')}</summary>
                {shown
                  .filter(([key]) => advanced(key))
                  .map(([key, spec]) => control(m.id, key, spec, values[key]))}
              </details>
            )}
          </div>
        );
      })}
      <label class="inline param">
        {t(L, 'nameCombine')}
        <select
          value={sel.combine ?? 'mean'}
          onChange={(e) =>
            setNameCombine(e.currentTarget.value === 'penalty' ? 'penalty' : 'mean')
          }
        >
          <option value="mean">{t(L, 'nameOptCombineMean')}</option>
          <option value="penalty">{t(L, 'nameOptCombinePenalty')}</option>
        </select>
      </label>
      {sel.combine === 'penalty' && <p class="muted small">{t(L, 'nameCombineNote')}</p>}
      <label class="inline param">
        {t(L, 'nameVeto')}
        <select
          value={sel.veto}
          onChange={(e) => setNameVeto(e.currentTarget.value === 'cap' ? 'cap' : 'flag')}
        >
          <option value="flag">{t(L, 'nameOptVetoFlag')}</option>
          <option value="cap">{fmt(t(L, 'nameOptVetoCap'), { cap: VETO_CAP })}</option>
        </select>
      </label>
    </section>
  );
}
