import { t } from '../../i18n';
import { rules, updateRules } from '../chartState';
import { lang } from '../state';

export function RulesEditor() {
  const L = lang.value;
  return (
    <div class="fields">
      <label>
        {t(L, 'ruleSolar')}
        <select
          value={rules.value.solar}
          onChange={(e) => {
            const v = e.currentTarget.value;
            if (v === 'true' || v === 'mean' || v === 'civil') updateRules({ solar: v });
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
          value={rules.value.rollover}
          onChange={(e) => {
            const v = e.currentTarget.value;
            if (v === '23' || v === '00') updateRules({ rollover: v });
          }}
        >
          <option value="23">{t(L, 'roll23')}</option>
          <option value="00">{t(L, 'roll00')}</option>
        </select>
      </label>
    </div>
  );
}
