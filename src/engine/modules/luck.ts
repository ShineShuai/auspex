import { type Pillar, pillarFromIndex, pillarIndex, yearPillar } from '../ganzhi';
import { nominalAge } from '../lunar';
import { jieAt } from '../time/terms';
import { defineModule } from './registry';
import {
  detectRelations,
  type RelationKind,
  type RelationPillar,
  type RelationSlot,
} from './relations';

export interface LuckParams {
  /** `auto`: by year-stem polarity and gender. `forward` / `reverse` override (needed without gender). */
  direction: 'auto' | 'forward' | 'reverse';
  /**
   * `minutes`: whole minutes to the 节 (4320 min = 1 year, 360 = 1 month, 12 = 1 day).
   * `precise`: exact fraction. `days`: the traditional count by whole calendar days and 时辰
   * (1 day = 4 months, 1 时辰 = 10 days; lunar-typescript sect 1).
   */
  start: 'minutes' | 'precise' | 'days';
  /** `xu`: exact nominal age (虚岁: 1 at birth, +1 at each 春节; the calendar-year count after 2101-01-28). `zhou`: completed years at the start of the period. */
  age: 'xu' | 'zhou';
  count: number;
}

/** One way a luck or annual pillar meets the natal chart (合冲刑害 of a pillar from outside the chart). */
export interface Interaction {
  kind: RelationKind;
  /** The natal members involved; the luck or annual pillar itself is the other side and is not listed. */
  with: { pillar: RelationPillar; part: 'stem' | 'branch' }[];
  /** Element the combination would transform to (0 wood .. 4 water); null when none or disputed. */
  element: number | null;
}

export interface AnnualPillar {
  year: number;
  pillar: Pillar;
  /** How this year's pillar meets the natal chart. */
  interactions: Interaction[];
}

export interface LuckPeriod {
  /** 1-based. */
  index: number;
  pillar: Pillar;
  /** The calendar moment the period starts, on the recorded clock: the first start plus ten years each. */
  start: { y: number; mo: number; d: number; h: number; mi: number };
  /** Gregorian years the period spans (10 calendar years from the start year). */
  startYear: number;
  endYear: number;
  ageFrom: number;
  ageTo: number;
  /** 流年: the ten annual pillars inside the period. */
  annual: AnnualPillar[];
  /** How the period's pillar meets the natal chart. */
  interactions: Interaction[];
}

export interface LuckValue {
  forward: boolean;
  directionSource: 'auto' | 'manual';
  /** Whole minutes from birth to the 节 in the direction of travel (truncated to minutes). */
  gapMinutes: number;
  /** Age at which the first luck pillar starts, as years / months / days / hours of life. */
  startAge: { years: number; months: number; days: number; hours: number };
  /** The calendar moment the first luck pillar starts, on the recorded clock. */
  start: { y: number; mo: number; d: number; h: number; mi: number };
  /** True when the birth hour is unknown and noon was assumed, so the start is only approximate. */
  approximate: boolean;
  /** The relations module's 半合 setting, which every luck, year and month interaction follows. */
  half: boolean;
  /** The birth date on the recorded clock (what the nominal age at any later date counts from). */
  birth: { y: number; mo: number; d: number };
  periods: LuckPeriod[];
}

const DAY_MS = 86_400_000;
const MIN_PER_YEAR = 4320; // 3 days: 3 days of birth-to-节 distance equal 1 year of life
const MIN_PER_MONTH = 360;
const MIN_PER_DAY = 12;
const TROPICAL_YEAR_MS = 365.2422 * 86_400_000;

/** Calendar month arithmetic on a wall clock (ms as UTC fields); the day is clamped to the month. */
function addMonths(ms: number, n: number): number {
  const t = new Date(ms);
  const total = t.getUTCFullYear() * 12 + t.getUTCMonth() + n;
  const year = Math.floor(total / 12);
  const month = total - year * 12;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = Math.min(t.getUTCDate(), last);
  return Date.UTC(year, month, day, t.getUTCHours(), t.getUTCMinutes(), t.getUTCSeconds());
}

/** 时辰 index of a wall clock (ms as UTC fields); 23:xx counts with 亥 so the index grows all day. */
function zhiIndex(wallMs: number): number {
  const hour = new Date(wallMs).getUTCHours();
  return hour === 23 ? 11 : Math.floor((hour + 1) / 2) % 12;
}

const wallOf = (ms: number): LuckValue['start'] => {
  const d = new Date(ms);
  return {
    y: d.getUTCFullYear(),
    mo: d.getUTCMonth() + 1,
    d: d.getUTCDate(),
    h: d.getUTCHours(),
    mi: d.getUTCMinutes(),
  };
};

/** The natal pillars in the order `interactionsOf` takes them. */
const NATAL_KEYS: readonly RelationPillar[] = ['year', 'month', 'day', 'hour'];
type SlotKey = RelationPillar | 'outside';

/**
 * The relations a pillar from outside the chart (a luck or an annual pillar) has with the natal pillars:
 * 五合 and 相冲 of stems; 六合 六冲 六害 六破 刑 自刑 of branches; and the 三合 (半合 when `half`), 三会 and
 * 三刑 groups that the pillar completes. There is one detector (`detectRelations` in `relations.ts`, the
 * one `relationsModule` runs): the pillar goes last into the chart and the relations that name it are kept.
 * `natal` is year, month, day (and hour when known), in that order.
 */
export function interactionsOf(x: Pillar, natal: readonly Pillar[], half = true): Interaction[] {
  const slots: RelationSlot<SlotKey>[] = [
    ...natal.map((p, i) => ({ key: NATAL_KEYS[i] ?? 'year', stem: p.stem, branch: p.branch })),
    { key: 'outside', stem: x.stem, branch: x.branch },
  ];
  const out: Interaction[] = [];
  for (const r of detectRelations(slots, { half, adjacentOnly: false })) {
    if (!r.members.some((m) => m.pillar === 'outside')) continue;
    const natalMembers = r.members.flatMap((m) =>
      m.pillar === 'outside' ? [] : [{ pillar: m.pillar, part: m.part }],
    );
    out.push({ kind: r.kind, with: natalMembers, element: r.element });
  }
  return out;
}

/**
 * 大运 (luck pillars). The month pillar steps forward or backward through the 60-cycle every ten
 * years. Direction: forward for yang years and men or yin years and women, else backward. The
 * first pillar starts after (distance to the next/previous 节) / 3 days = years of life.
 */
export const luckModule = defineModule<LuckParams, LuckValue>({
  id: 'luck',
  deps: [],
  reads: ['relations'],
  params: {
    direction: { type: 'enum', options: ['auto', 'forward', 'reverse'], default: 'auto' },
    start: { type: 'enum', options: ['days', 'minutes', 'precise'], default: 'days' },
    age: { type: 'enum', options: ['xu', 'zhou'], default: 'xu' },
    count: { type: 'number', min: 3, max: 12, step: 1, default: 8 },
  },
  run(ctx, p) {
    const birth = ctx.birth;
    if (!birth) return null;
    const yang = ctx.pillars.year.stem % 2 === 0;
    let forward: boolean;
    if (p.direction === 'auto') {
      if (!birth.gender) return null; // direction needs gender; the UI asks for it
      forward = yang === (birth.gender === 'm');
    } else {
      forward = p.direction === 'forward';
    }

    const sec = birth.utcMs / 1000;
    let jie: ReturnType<typeof jieAt>;
    try {
      jie = jieAt(sec);
    } catch {
      return null; // outside the supported range
    }
    const gapSeconds = forward ? jie.end - sec : sec - jie.start;
    const minute = (s: number): number => Math.floor(s / 60);
    const gapMinutes = forward ? minute(jie.end) - minute(sec) : minute(sec) - minute(jie.start);

    let years: number;
    let months: number;
    let days: number;
    let hours: number;
    let startMs: number;
    if (p.start === 'minutes') {
      let m = gapMinutes;
      years = Math.floor(m / MIN_PER_YEAR);
      m -= years * MIN_PER_YEAR;
      months = Math.floor(m / MIN_PER_MONTH);
      m -= months * MIN_PER_MONTH;
      days = Math.floor(m / MIN_PER_DAY);
      m -= days * MIN_PER_DAY;
      hours = m * 2;
      startMs = addMonths(addMonths(birth.localMs, years * 12), months);
      startMs += (days * 24 + hours) * 3_600_000;
    } else if (p.start === 'days') {
      // Both ends read on the clock of the birth record: whole calendar days, then 时辰 of the day.
      const off = birth.localMs - birth.utcMs;
      const [from, to] = forward ? [birth.utcMs, jie.end * 1000] : [jie.start * 1000, birth.utcMs];
      let hourDiff = zhiIndex(to + off) - zhiIndex(from + off);
      let dayDiff = Math.floor((to + off) / DAY_MS) - Math.floor((from + off) / DAY_MS);
      if (hourDiff < 0) {
        hourDiff += 12;
        dayDiff -= 1;
      }
      const monthPart = Math.floor((hourDiff * 10) / 30); // 1 时辰 = 10 days = 1/3 month
      const totalMonths = dayDiff * 4 + monthPart; // 1 day = 4 months
      years = Math.floor(totalMonths / 12);
      months = totalMonths % 12;
      days = hourDiff * 10 - monthPart * 30;
      hours = 0;
      startMs = addMonths(addMonths(birth.localMs, years * 12), months) + days * DAY_MS;
    } else {
      const lifeYears = gapSeconds / (3 * 86_400);
      startMs = birth.localMs + lifeYears * TROPICAL_YEAR_MS;
      years = Math.floor(lifeYears);
      const monthsF = (lifeYears - years) * 12;
      months = Math.floor(monthsF);
      const daysF = (monthsF - months) * 30;
      days = Math.floor(daysF);
      hours = Math.floor((daysF - days) * 24);
    }

    const start = wallOf(startMs);
    const birthYear = new Date(birth.localMs).getUTCFullYear();
    const dayOf = (ms: number) => {
      const d = new Date(ms);
      return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
    };
    const birthDay = dayOf(birth.localMs);
    const half = ctx.paramsOf('relations').half === true;
    const monthIndex = pillarIndex(ctx.pillars.month);
    const natal = ctx.hourKnown
      ? [ctx.pillars.year, ctx.pillars.month, ctx.pillars.day, ctx.pillars.hour]
      : [ctx.pillars.year, ctx.pillars.month, ctx.pillars.day];
    const periods: LuckPeriod[] = [];
    for (let i = 1; i <= p.count; i++) {
      const startYear = start.y + (i - 1) * 10;
      // 虚岁: 1 at birth, +1 at every 春节 (exact while the lunar calendar covers the date, i.e. until
      // 2101-01-28; later it falls back to the calendar-year difference + 1).
      const periodStart = i === 1 ? startMs : addMonths(startMs, 120 * (i - 1));
      const ageFrom =
        p.age === 'xu'
          ? (nominalAge(birthDay, dayOf(periodStart)) ?? startYear - birthYear + 1)
          : years + (i - 1) * 10;
      const periodPillar = pillarFromIndex(monthIndex + (forward ? i : -i));
      periods.push({
        index: i,
        pillar: periodPillar,
        interactions: interactionsOf(periodPillar, natal, half),
        start: wallOf(periodStart),
        startYear,
        endYear: startYear + 9,
        ageFrom,
        ageTo: ageFrom + 9,
        annual: Array.from({ length: 10 }, (_, k) => {
          const pillar = yearPillar(startYear + k);
          return {
            year: startYear + k,
            pillar,
            interactions: interactionsOf(pillar, natal, half),
          };
        }),
      });
    }
    return {
      value: {
        forward,
        directionSource: p.direction === 'auto' ? 'auto' : 'manual',
        gapMinutes,
        startAge: { years, months, days, hours },
        start,
        approximate: !ctx.hourKnown,
        half,
        birth: { y: birthDay.y, mo: birthDay.m, d: birthDay.d },
        periods,
      },
      trace: [
        {
          id: 'luck',
          rule: `luck-${p.start}`,
          in: {
            yearStem: ctx.pillars.year.stem,
            gender: birth.gender ?? null,
            direction: p.direction,
          },
          out: {
            forward,
            gapMinutes,
            startAge: { years, months, days, hours },
            start,
            approximate: !ctx.hourKnown,
          },
        },
      ],
    };
  },
});
