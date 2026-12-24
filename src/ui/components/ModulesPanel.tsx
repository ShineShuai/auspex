import { registry, resolveParams } from '../../engine/modules';
import { fmt, type MessageKey, t } from '../../i18n';
import { modules, setModuleEnabled, setModuleParam } from '../chartState';
import { lang } from '../state';
import { ParamControl } from './ParamControl';

const MODULE_KEYS: Record<string, MessageKey> = {
  tally: 'modTally',
  strength: 'modStrength',
  fuyi: 'modFuyi',
  tiaohou: 'modTiaohou',
  relations: 'modRelations',
  extras: 'modExtras',
  luck: 'modLuck',
};
const PARAM_KEYS: Record<string, MessageKey> = {
  'tally.hidden': 'paramTallyHidden',
  'tally.monthK': 'paramTallyMonthK',
  'tally.seasonal': 'paramTallySeasonal',
  'strength.veryWeakBelow': 'paramStrengthVeryWeak',
  'strength.weakBelow': 'paramStrengthWeak',
  'strength.strongAbove': 'paramStrengthStrong',
  'strength.veryStrongAbove': 'paramStrengthVeryStrong',
  'strength.borderline': 'paramStrengthBorderline',
  'relations.half': 'paramRelationsHalf',
  'relations.adjacentOnly': 'paramRelationsAdjacentOnly',
  'tiaohou.method': 'paramTiaohouMethod',
  'tiaohou.chartAware': 'paramTiaohouChart',
  'extras.earth': 'paramExtrasEarth',
  'luck.direction': 'paramLuckDirection',
  'luck.start': 'paramLuckStart',
  'luck.age': 'paramLuckAge',
  'luck.count': 'paramLuckCount',
};
/** One line under a select that says what the chosen option does. */
const OPTION_HINTS: Record<string, MessageKey> = {
  'tiaohou.method.seasonal': 'hintTiaohouSeasonal',
  'tiaohou.method.qiongtong': 'hintTiaohouQiongtong',
  'extras.earth.fire': 'hintExtrasEarthFire',
  'extras.earth.water': 'hintExtrasEarthWater',
};
/** A parameter that only means something while another one has a given value. */
const ONLY_WHEN: Record<string, [param: string, value: string]> = {
  'tiaohou.chartAware': ['method', 'qiongtong'],
};
const OPTION_KEYS: Record<string, MessageKey> = {
  'tiaohou.method.seasonal': 'optTiaohouSeasonal',
  'tiaohou.method.qiongtong': 'optTiaohouQiongtong',
  'extras.earth.fire': 'optExtrasEarthFire',
  'extras.earth.water': 'optExtrasEarthWater',
  'luck.direction.auto': 'optLuckDirectionAuto',
  'luck.direction.forward': 'optLuckDirectionForward',
  'luck.direction.reverse': 'optLuckDirectionReverse',
  'luck.start.minutes': 'optLuckStartMinutes',
  'luck.start.precise': 'optLuckStartPrecise',
  'luck.start.days': 'optLuckStartDays',
  'luck.age.xu': 'optLuckAgeXu',
  'luck.age.zhou': 'optLuckAgeZhou',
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
              Object.entries(m.params).some(([key, spec]) => values[key] !== spec.default) && (
                <button
                  type="button"
                  class="small param-reset"
                  onClick={() => {
                    for (const [key, spec] of Object.entries(m.params)) {
                      if (values[key] !== spec.default) setModuleParam(m.id, key, spec.default);
                    }
                  }}
                >
                  {t(L, 'modReset')}
                </button>
              )}
            {active &&
              Object.entries(m.params).map(([key, spec]) => {
                const id = `${m.id}.${key}`;
                const value = values[key];
                const only = ONLY_WHEN[id];
                const hint = OPTION_HINTS[`${id}.${String(value)}`];
                return (
                  <ParamControl
                    key={key}
                    spec={spec}
                    value={value}
                    label={t(L, PARAM_KEYS[id] ?? 'modulesTitle')}
                    optionLabel={(o) => {
                      const k = OPTION_KEYS[`${id}.${o}`];
                      return k ? t(L, k) : o;
                    }}
                    hint={hint ? t(L, hint) : undefined}
                    disabled={only !== undefined && values[only[0]] !== only[1]}
                    onChange={(v) => setModuleParam(m.id, key, v)}
                  />
                );
              })}
          </div>
        );
      })}
    </section>
  );
}
