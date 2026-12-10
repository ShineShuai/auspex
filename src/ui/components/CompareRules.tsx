import { signal } from '@preact/signals';
import type { TimeRules } from '../../engine/pillars';
import { t } from '../../i18n';
import { lang } from '../state';

/** The alternative rules the compare view puts next to the current ones. */
export const altRules = signal<TimeRules>({ solar: 'civil', rollover: '00' });

export function CompareRules() {
  const L = lang.value;
  const r = altRules.value;
  return (
    <div class="compare-rules">
      <label>
        {t(L, 'ruleSolar')}
        <select
          value={r.solar}
          onChange={(e) => {
            const v = e.currentTarget.value;
            if (v === 'true' || v === 'mean' || v === 'civil') altRules.value = { ...r, solar: v };
          }}
        >
          <option value="true">{t(L, 'solarTrue')}</option>
          <option value="mean">{t(L, 'solarMean')}</option>
          <option value="civil">{t(L, 'solarCivil')}</option>
        </select>
      </label>
      <label>
        {t(L, 'ruleRollover')}
        <select
          value={r.rollover}
          onChange={(e) => {
            const v = e.currentTarget.value;
            if (v === '23' || v === '00') altRules.value = { ...r, rollover: v };
          }}
        >
          <option value="23">{t(L, 'roll23')}</option>
          <option value="00">{t(L, 'roll00')}</option>
        </select>
      </label>
    </div>
  );
}
