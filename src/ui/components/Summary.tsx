// The answer first: day master, strength, helpful elements and the time rule behind them.
import { stemChar, stemElement } from '../../engine/ganzhi';
import type { FuyiValue } from '../../engine/modules/fuyi';
import type { StrengthValue } from '../../engine/modules/strength';
import type { TallyValue } from '../../engine/modules/tally';
import { rankUseful } from '../../engine/usefulRank';
import { fmt, t } from '../../i18n';
import { bandName, elementName } from '../../i18n/glossary';
import { contextOf } from '../cards';
import { analysis, rules } from '../chartState';
import { lang } from '../state';

const SOLAR_KEYS = { true: 'solarTrue', mean: 'solarMean', civil: 'solarCivil' } as const;

export function Summary({ onRules }: { onRules: () => void }) {
  const L = lang.value;
  const a = analysis.value;
  if (a.status !== 'ok') return null;
  const { val } = contextOf(a);
  const dm = a.result.pillars.day.stem;
  const strength = val<StrengthValue>('strength');
  const fuyi = val<FuyiValue>('fuyi');
  const tally = val<TallyValue>('tally');
  const helpful = fuyi && tally ? rankUseful(dm, fuyi.lean, tally.weighted).order : [];
  const element = elementName(L, stemElement(dm));
  return (
    <div class="card summary no-print">
      <h2>{fmt(t(L, 'summaryDayMaster'), { element, stem: stemChar(dm) })}</h2>
      {strength && <p>{bandName(L, strength.band)}</p>}
      {helpful.length > 0 && (
        <p>
          {t(L, 'summaryHelpful')} {helpful.map((o) => elementName(L, o.element)).join(' · ')}
        </p>
      )}
      <button type="button" onClick={onRules}>
        {t(L, SOLAR_KEYS[rules.value.solar])} · {rules.value.rollover}:00
      </button>
    </div>
  );
}
