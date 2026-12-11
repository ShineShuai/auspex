import { resolveParams } from '../../engine/modules';
import { nameRegistry, VETO_CAP } from '../../engine/name';
import { fmt, t } from '../../i18n';
import {
  nameSelection,
  setNameEnabled,
  setNameParam,
  setNameVeto,
  setNameWeight,
} from '../nameState';
import { lang } from '../state';
import { moduleKey, optionKey, paramKey } from './NameLabels';
import './name.css';

const WEIGHT_STEP = 5;

export function NameModules() {
  const L = lang.value;
  const sel = nameSelection.value;
  const label = (key: ReturnType<typeof moduleKey>, fallback: string): string =>
    key ? t(L, key) : fallback;
  return (
    <section class="card">
      <h2>{t(L, 'nameModulesTitle')}</h2>
      {nameRegistry.modules.map((m) => {
        const on = sel.enabled.includes(m.id);
        const weight = sel.weights[m.id] ?? m.defaultWeight;
        const values = resolveParams(m.params, sel.params[m.id]);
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
            {on &&
              Object.entries(m.params).map(([key, spec]) => {
                const text = label(paramKey(m.id, key), key);
                const value = values[key];
                if (spec.type === 'boolean') {
                  return (
                    <label class="inline param" key={key}>
                      <input
                        type="checkbox"
                        checked={value === true}
                        onChange={(e) => setNameParam(m.id, key, e.currentTarget.checked)}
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
                        onInput={(e) => setNameParam(m.id, key, Number(e.currentTarget.value))}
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
                      onChange={(e) => setNameParam(m.id, key, e.currentTarget.value)}
                    >
                      {spec.options.map((o) => (
                        <option key={o} value={o}>
                          {label(optionKey(m.id, key, o), o)}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}
          </div>
        );
      })}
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
