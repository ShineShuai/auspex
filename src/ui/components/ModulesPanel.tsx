import { registry, resolveParams } from '../../engine/modules';
import { fmt, type MessageKey, t } from '../../i18n';
import { modules, setModuleEnabled, setModuleParam } from '../chartState';
import { lang } from '../state';

const MODULE_KEYS: Record<string, MessageKey> = {
  tally: 'modTally',
  strength: 'modStrength',
  fuyi: 'modFuyi',
  tiaohou: 'modTiaohou',
};
const PARAM_KEYS: Record<string, MessageKey> = {
  'tally.hidden': 'paramTallyHidden',
  'tally.monthK': 'paramTallyMonthK',
  'tally.seasonal': 'paramTallySeasonal',
};

export function ModulesPanel() {
  const L = lang.value;
  const selection = modules.value;
  const { order, auto } = registry.plan(selection);
  return (
    <section class="card">
      <h2>{t(L, 'modulesTitle')}</h2>
      {registry.modules.map((m) => {
        const active = order.includes(m.id);
        const needed = auto.includes(m.id);
        const requiredBy = registry.modules
          .filter((o) => order.includes(o.id) && o.deps.includes(m.id))
          .map((o) => t(L, MODULE_KEYS[o.id] ?? 'modulesTitle'));
        const values = resolveParams(m.params, selection.params[m.id]);
        return (
          <div key={m.id} class="module">
            <label class="inline">
              <input
                type="checkbox"
                checked={active}
                disabled={needed}
                onChange={(e) => setModuleEnabled(m.id, e.currentTarget.checked)}
              />
              {t(L, MODULE_KEYS[m.id] ?? 'modulesTitle')}
            </label>
            {needed && (
              <span class="muted small">
                {' '}
                {fmt(t(L, 'modRequired'), { list: requiredBy.join(', ') })}
              </span>
            )}
            {active &&
              Object.entries(m.params).map(([key, spec]) => {
                const label = t(L, PARAM_KEYS[`${m.id}.${key}`] ?? 'modulesTitle');
                const value = values[key];
                if (spec.type === 'boolean') {
                  return (
                    <label class="inline param" key={key}>
                      <input
                        type="checkbox"
                        checked={value === true}
                        onChange={(e) => setModuleParam(m.id, key, e.currentTarget.checked)}
                      />
                      {label}
                    </label>
                  );
                }
                if (spec.type === 'number') {
                  return (
                    <label class="inline param" key={key}>
                      {label}
                      <input
                        type="range"
                        min={spec.min}
                        max={spec.max}
                        step={spec.step}
                        value={typeof value === 'number' ? value : spec.default}
                        onInput={(e) => setModuleParam(m.id, key, Number(e.currentTarget.value))}
                      />
                      <span>{String(value)}</span>
                    </label>
                  );
                }
                return (
                  <label class="inline param" key={key}>
                    {label}
                    <select
                      value={String(value)}
                      onChange={(e) => setModuleParam(m.id, key, e.currentTarget.value)}
                    >
                      {spec.options.map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}
          </div>
        );
      })}
    </section>
  );
}
