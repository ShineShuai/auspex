import { branchChar, type Pillar, stemChar } from '../../engine/ganzhi';
import { formatPillars } from '../../engine/pillars';
import { PILLAR_KEYS } from '../../engine/sensitivity';
import { t } from '../../i18n';
import { pillarName } from '../../i18n/glossary';
import { analysis, analyzeBirth, birth, rules } from '../chartState';
import { lang } from '../state';

/** The nominal clock range of each 时辰, 子 first (in solar time). */
const RANGES = [
  '23–01',
  '01–03',
  '03–05',
  '05–07',
  '07–09',
  '09–11',
  '11–13',
  '13–15',
  '15–17',
  '17–19',
  '19–21',
  '21–23',
];

const text = (p: Pillar): string => `${stemChar(p.stem)}${branchChar(p.branch)}`;
const same = (a: Pillar, b: Pillar): boolean => a.stem === b.stem && a.branch === b.branch;

/**
 * The hours view of the compare route: every chart the birth date can have (one per birth hour, early and
 * late 子 apart, plus those a shifted solar day or a 节 adds), under the Chart page's rules and place. Facts only.
 */
export function CompareHours() {
  const L = lang.value;
  const me = analysis.value;
  // The date and place of the chart with the hour taken as unknown: `analyze` then lists every 时辰.
  const all = analyzeBirth({ ...birth.value, hourKnown: false }, rules.value);
  if (all.status !== 'ok') {
    return (
      <div>
        <p class="muted">{t(L, 'compareNeedsBirth')}</p>
      </div>
    );
  }
  const entered = me.status === 'ok' && me.hourKnown ? me.result.pillars : null;
  const rows = all.candidates;
  const base = entered ?? rows[0]?.pillars ?? null;
  const isEntered = (r: (typeof rows)[number]): boolean =>
    entered !== null && PILLAR_KEYS.every((k) => same(r.pillars[k], entered[k]));
  return (
    <div>
      <p class="muted small">{t(L, 'hoursIntro')}</p>
      <p class="muted small">{t(L, entered ? 'hoursDiffEntered' : 'hoursDiffFirst')}</p>
      <div class="scroll">
        <table class="compare-table hours-table">
          <thead>
            <tr>
              <th>{t(L, 'hoursColHour')}</th>
              <th>{t(L, 'hoursColClock')}</th>
              {PILLAR_KEYS.map((k) => (
                <th key={k}>{pillarName(L, k)}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              // the pillar's own hour: solar time can differ from the clock by hours
              const { branch } = r.pillars.hour;
              const late = r.solarHour === 23;
              const tag = branch === 0 ? ` ${t(L, late ? 'hoursLateZi' : 'hoursEarlyZi')}` : '';
              const range = branch === 0 ? (late ? '23–24' : '00–01') : RANGES[branch];
              const yours = isEntered(r);
              return (
                <tr
                  key={`${r.clock} ${formatPillars(r.pillars)}`}
                  class={yours ? 'current' : ''}
                  aria-current={yours ? 'true' : undefined}
                >
                  <th scope="row">
                    {branchChar(branch)}
                    {tag} ({range}){yours ? ` · ${t(L, 'hoursYours')}` : ''}
                  </th>
                  <td>{r.clock}</td>
                  {PILLAR_KEYS.map((k) => (
                    <td
                      key={k}
                      class={`cell-big${k !== 'hour' && base && !same(r.pillars[k], base[k]) ? ' diff' : ''}`}
                    >
                      {text(r.pillars[k])}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
