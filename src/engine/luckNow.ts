import { type Pillar, yearPillar } from './ganzhi';
import {
  MONTHS_FIRST_YEAR,
  MONTHS_LAST_YEAR,
  type MonthlyPillar,
  monthlyPillars,
} from './luckMonths';
import { nominalAge } from './lunar';
import { type Interaction, interactionsOf, type LuckPeriod, type LuckValue } from './modules/luck';
import type { RelationKind } from './modules/relations';
import { termSeconds } from './time/terms';

/**
 * Where a chart stands at a given moment: the luck pillar in force, the year and the month.
 *
 * Not exported from `engine/lunar/index.ts` (it imports `modules/luck`, which imports that index).
 */
export interface Day {
  y: number;
  m: number;
  d: number;
}

/** How a year's pillar meets the luck pillar in force (the luck pillar is the other side, so only parts are named). */
export interface LuckRelation {
  kind: RelationKind;
  parts: ('stem' | 'branch')[];
  element: number | null;
}

export interface NowYear {
  /** The BaZi year: the Gregorian year of the 立春 that opened it. It is the previous year until 立春. */
  year: number;
  pillar: Pillar;
  /** Unix seconds of the 立春 that opens the year and of the next one. */
  startSec: number;
  endSec: number;
  interactions: Interaction[];
  /** Against the luck pillar in force; empty before the first luck pillar and after the last listed one. */
  withLuck: LuckRelation[];
}

export interface LuckNow {
  /** The viewer's calendar date, from the instant and the viewer's UTC offset. */
  today: Day;
  /** `before`: the first luck pillar has not started; `in`: `period` is in force; `after`: past the last period listed. */
  phase: 'before' | 'in' | 'after';
  period: LuckPeriod | null;
  /** The date the period in force ends (the next one starts), or the end of the last listed period when `after`. */
  periodEnd: Day | null;
  /** 虚岁 on `today`; null before the birth or past the lunar tables. */
  ageNow: number | null;
  year: NowYear | null;
  month: MonthlyPillar | null;
}

const key = (a: Day): number => a.y * 10_000 + a.m * 100 + a.d;
const daysIn = (y: number, m: number): number => new Date(Date.UTC(y, m, 0)).getUTCDate();
/** `n` calendar months later; the day is clamped to the month (29 February + 12 months is 28 February). */
function plusMonths(a: Day, n: number): Day {
  const total = a.y * 12 + (a.m - 1) + n;
  const y = Math.floor(total / 12);
  const m = total - y * 12 + 1;
  return { y, m, d: Math.min(a.d, daysIn(y, m)) };
}
const dayOf = (s: LuckPeriod['start']): Day => ({ y: s.y, m: s.mo, d: s.d });

/**
 * What is in force at `now`: `ms` is the instant (unix ms), `offsetMin` the viewer's UTC offset, which decides the
 * calendar date compared with the luck dates (those are dates on the birth record's clock, so the day can be one off
 * for a viewer far from the birth place). `natal` is year, month, day (and hour when known), as for `monthlyPillars`.
 * The luck pillar changes on its start date; the year at 立春 and the month at its 节, both to the second.
 */
export function luckNow(
  v: LuckValue,
  natal: readonly Pillar[],
  now: { ms: number; offsetMin: number },
  half = true,
): LuckNow {
  const local = new Date(now.ms + now.offsetMin * 60_000);
  const today: Day = {
    y: local.getUTCFullYear(),
    m: local.getUTCMonth() + 1,
    d: local.getUTCDate(),
  };

  let current: LuckPeriod | null = null;
  let next: LuckPeriod | undefined;
  for (const [i, p] of v.periods.entries()) {
    if (key(dayOf(p.start)) <= key(today)) {
      current = p;
      next = v.periods[i + 1];
    }
  }
  // Every start is the first one plus whole decades, so the end of the last period counts from the first start.
  const first = v.periods[0];
  const listEnd = first ? plusMonths(dayOf(first.start), 120 * v.periods.length) : null;
  let phase: LuckNow['phase'] = current ? 'in' : 'before';
  let periodEnd: Day | null = next ? dayOf(next.start) : current ? listEnd : null;
  if (current && !next && listEnd && key(today) >= key(listEnd)) {
    phase = 'after';
    current = null;
    periodEnd = listEnd;
  }

  // The BaZi year and month change at the 节 (Beijing time is only the table's clock: the instant is absolute).
  const sec = Math.floor(now.ms / 1000);
  const beijingYear = new Date(now.ms + 8 * 3_600_000).getUTCFullYear();
  const inTable = beijingYear >= MONTHS_FIRST_YEAR && beijingYear <= MONTHS_LAST_YEAR + 1;
  const baziYear = inTable && sec < termSeconds(beijingYear, 2) ? beijingYear - 1 : beijingYear;
  const months = monthlyPillars(baziYear, natal, half);
  const month = months.find((m) => sec >= m.startSec && sec < m.endSec) ?? null;
  const pillar = yearPillar(baziYear);
  const year: NowYear | null =
    months.length === 0
      ? null
      : {
          year: baziYear,
          pillar,
          startSec: termSeconds(baziYear, 2),
          endSec: termSeconds(baziYear + 1, 2),
          interactions: interactionsOf(pillar, natal, half),
          withLuck: current
            ? interactionsOf(pillar, [current.pillar], half).map((i) => ({
                kind: i.kind,
                parts: i.with.map((w) => w.part),
                element: i.element,
              }))
            : [],
        };

  return {
    today,
    phase,
    period: current,
    periodEnd,
    ageNow: nominalAge({ y: v.birth.y, m: v.birth.mo, d: v.birth.d }, today),
    year,
    month,
  };
}
