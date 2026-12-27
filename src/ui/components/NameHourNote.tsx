import { fmt, t } from '../../i18n';
import { analysis, hourSpread } from '../chartState';
import { lang } from '../state';
import { leanKey } from './Strength';

/** An unknown birth hour: the name is scored against three pillars, and the hour could move the chart. */
export function NameHourNote() {
  const L = lang.value;
  const a = analysis.value;
  if (a.status !== 'ok' || a.hourKnown) return null;
  const range = hourSpread.value; // null while the strength module is off
  return (
    <p class="note">
      {t(L, 'nameHourUnknown')}
      {range &&
        ` ${fmt(t(L, 'nameHourRange'), {
          n: range.count,
          min: range.scoreMin.toFixed(1),
          max: range.scoreMax.toFixed(1),
          lean: t(L, leanKey(range.lean)),
        })}`}
    </p>
  );
}
