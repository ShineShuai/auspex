import type { Analysis } from '../engine/analysis';
import { branchChar, stemChar, stemElement } from '../engine/ganzhi';
import {
  type ExtrasValue,
  type FuyiValue,
  type LuckValue,
  NAYIN_ZH,
  type StrengthValue,
  type TiaohouValue,
} from '../engine/modules';
import type { TimeRules } from '../engine/pillars';
import { CONVENTIONS_VERSION } from '../engine/profile';
import { bandName, elementName } from './glossary';
import { fmt, type Lang, type MessageKey, t } from './index';

export interface SummaryInput {
  L: Lang;
  a: Extract<Analysis, { status: 'ok' }>;
  input: { tz: string; lon: number; gender: 'm' | 'f' | '' };
  rules: TimeRules;
  profile: string;
  /** A module's value, or null when it is off or unavailable. */
  val: <R>(id: string) => R | null;
}

const SOLAR_KEYS: Record<TimeRules['solar'], MessageKey> = {
  true: 'solarTrue',
  mean: 'solarMean',
  civil: 'solarCivil',
};
const pad = (n: number): string => String(n).padStart(2, '0');
const names = (L: Lang, list: readonly number[]): string =>
  list.length === 0
    ? t(L, 'sumNone')
    : list.map((i) => elementName(L, i)).join(L === 'zh' ? '、' : ', ');

/** The header lines: the profile, the birth as recorded and the time rules. */
export function summaryHead(s: SummaryInput): string[] {
  const { L, a, input, rules } = s;
  const d = new Date(a.localMs);
  const clock = `${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
  const when = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${
    a.hourKnown ? clock : t(L, 'sumHourUnknown')
  }`;
  const sex =
    input.gender === '' ? '' : ` · ${t(L, input.gender === 'm' ? 'genderM' : 'genderF')}`;
  return [
    fmt(t(L, 'sumHead'), { n: CONVENTIONS_VERSION, id: s.profile }),
    fmt(t(L, 'sumBirth'), { when, tz: input.tz, lon: input.lon, gender: sex }),
    fmt(t(L, 'sumRules'), {
      solar: t(L, SOLAR_KEYS[rules.solar]),
      rollover: rules.rollover === '23' ? '23:00' : '00:00',
    }),
  ];
}

/** The chart as plain text, in the language of the page, to paste into a message or a note. */
export function chartSummary(s: SummaryInput): string {
  const { L, a, val } = s;
  const p = a.result.pillars;
  const keys = ['year', 'month', 'day', 'hour'] as const;
  const lines = summaryHead(s);
  const pillars = keys.map((k) =>
    k === 'hour' && !a.hourKnown ? '?' : stemChar(p[k].stem) + branchChar(p[k].branch),
  );
  lines.push(fmt(t(L, 'sumPillars'), { list: pillars.join(' ') }));
  const extras = val<ExtrasValue>('extras');
  if (extras) {
    const list = extras.pillars.map((x) => (x ? (NAYIN_ZH[x.nayin] ?? '') : '?'));
    lines.push(fmt(t(L, 'sumNayin'), { list: list.join(' · ') }));
  }
  const strength = val<StrengthValue>('strength');
  lines.push(
    fmt(t(L, 'sumDay'), {
      stem: stemChar(p.day.stem),
      element: elementName(L, stemElement(p.day.stem)),
    }),
  );
  if (strength) {
    lines.push(
      fmt(t(L, 'sumStrength'), {
        band: bandName(L, strength.band),
        score: Math.round(strength.score),
      }),
    );
  }
  const fuyi = val<FuyiValue>('fuyi');
  if (fuyi) {
    lines.push(
      fmt(t(L, 'sumUseful'), { useful: names(L, fuyi.useful), avoid: names(L, fuyi.avoid) }),
    );
  }
  const tiaohou = val<TiaohouValue>('tiaohou');
  if (tiaohou) lines.push(fmt(t(L, 'sumTiaohou'), { needs: names(L, tiaohou.needs) }));
  const luck = val<LuckValue>('luck');
  if (luck) {
    const st = luck.start;
    lines.push(
      fmt(t(L, 'sumLuck'), {
        dir: t(L, luck.forward ? 'luckForward' : 'luckReverse'),
        date: `${luck.approximate ? '≈ ' : ''}${st.y}-${pad(st.mo)}-${pad(st.d)}`,
        list: luck.periods
          .slice(0, 3)
          .map(
            (x) =>
              `${stemChar(x.pillar.stem)}${branchChar(x.pillar.branch)} ${x.startYear}–${x.endYear}`,
          )
          .join(' · '),
      }),
    );
  }
  return lines.join('\n');
}
