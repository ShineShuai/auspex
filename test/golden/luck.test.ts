import { Solar } from 'lunar-typescript';
import { describe, expect, it } from 'vitest';
import {
  type BirthFacts,
  computePillars,
  evaluate,
  type LuckValue,
  type ModuleSelection,
  pillarName,
} from '../../src/engine';
import { type Pillar, pillarFromIndex } from '../../src/engine/ganzhi';
import { interactionsOf } from '../../src/engine/modules/luck';
import type { Relation } from '../../src/engine/modules/relations';
import { jieAt, termSeconds } from '../../src/engine/time/terms';

const H = 3_600_000;
const MIN = 60_000;
const BJT = 8 * H;
const sel = (params: Record<string, unknown> = {}): ModuleSelection => ({
  enabled: ['luck'],
  params: { luck: params },
});

/** Pillars of an instant on the Beijing civil clock, and the facts luck needs. */
function input(utcMs: number, gender?: 'm' | 'f', hourKnown = true) {
  const pillars = computePillars(
    { utcMs, lon: 120, civilOffsetMs: BJT },
    { solar: 'civil', rollover: '23' },
  ).pillars;
  const birth: BirthFacts = { utcMs, localMs: utcMs + BJT, ...(gender ? { gender } : {}) };
  return { pillars, hourKnown, birth };
}
const luck = (
  utcMs: number,
  gender: 'm' | 'f' | undefined,
  params: Record<string, unknown> = {},
) => {
  // Tests of the minutes method name it explicitly: the module default is `days` (see the pin below).
  const out = evaluate(input(utcMs, gender), sel({ start: 'minutes', ...params })).results.luck;
  return (out?.value as LuckValue | undefined) ?? null;
};

/** Exact 虚岁 by lunar-typescript's own lunar years: independent of src/engine/lunar. */
function oracleNominal(
  birthY: number,
  birthM: number,
  birthD: number,
  y: number,
  m: number,
  d: number,
) {
  const lunarYearOf = (yy: number, mm: number, dd: number): number =>
    Solar.fromYmd(yy, mm, dd).getLunar().getYear();
  return lunarYearOf(y, m, d) - lunarYearOf(birthY, birthM, birthD) + 1;
}
/** The oracle's 虚岁 at the start of period `i` (1-based); undefined when that date is past the lunar tables. */
function oracleAgeAt(startSolar: Solar, i: number, birth: Date): number | undefined {
  const s = startSolar.nextYear(10 * (i - 1));
  if (s.getYear() >= 2101) return undefined;
  return oracleNominal(
    birth.getUTCFullYear(),
    birth.getUTCMonth() + 1,
    birth.getUTCDate(),
    s.getYear(),
    s.getMonth(),
    s.getDay(),
  );
}

// 2010-05-20 12:00 Beijing clock: 庚寅 year (庚 = yang), month 辛巳.
const NOON = Date.UTC(2010, 4, 20, 4, 0);

describe('luck: direction (year-stem polarity x gender)', () => {
  it('yang year: man forward, woman reverse', () => {
    expect(luck(NOON, 'm')?.forward).toBe(true);
    expect(luck(NOON, 'f')?.forward).toBe(false);
  });
  it('yin year: man reverse, woman forward', () => {
    const yin = Date.UTC(2009, 4, 20, 4, 0); // 己丑 year
    expect(luck(yin, 'm')?.forward).toBe(false);
    expect(luck(yin, 'f')?.forward).toBe(true);
  });
  it('is unavailable without gender unless the direction is chosen', () => {
    expect(luck(NOON, undefined)).toBeNull();
    expect(luck(NOON, undefined, { direction: 'forward' })?.forward).toBe(true);
    expect(luck(NOON, undefined, { direction: 'reverse' })?.directionSource).toBe('manual');
    expect(luck(NOON, 'm')?.directionSource).toBe('auto');
  });
  it('a manual direction overrides gender', () => {
    expect(luck(NOON, 'f', { direction: 'forward' })?.forward).toBe(true);
  });
  it('is unavailable without birth facts', () => {
    const { pillars, hourKnown } = input(NOON, 'm');
    expect(evaluate({ pillars, hourKnown }, sel()).results.luck).toBeNull();
  });
});

describe('luck: start age arithmetic (4320 min = 1 year, 360 = 1 month, 12 = 1 day, 1 = 2 hours)', () => {
  const gap = 3 * 4320 + 5 * 360 + 7 * 12 + 2; // 3 y 5 m 7 d 4 h
  it('forward: distance to the next 节', () => {
    const next = jieAt(NOON / 1000).end * 1000;
    const v = luck(next - gap * MIN, 'm');
    expect(v?.gapMinutes).toBe(gap);
    expect(v?.startAge).toEqual({ years: 3, months: 5, days: 7, hours: 4 });
  });
  it('reverse: distance back to the previous 节', () => {
    const prev = jieAt(NOON / 1000).start * 1000;
    const v = luck(prev + gap * MIN, 'f');
    expect(v?.forward).toBe(false);
    expect(v?.gapMinutes).toBe(gap);
    expect(v?.startAge).toEqual({ years: 3, months: 5, days: 7, hours: 4 });
  });
  it('the start date adds years, months, days and hours to the recorded clock', () => {
    const next = jieAt(NOON / 1000).end * 1000;
    const birthUtc = next - gap * MIN;
    const v = luck(birthUtc, 'm');
    const d = new Date(birthUtc + BJT);
    // Calendar arithmetic by hand: +3 years, +5 months, then +7 days 4 hours.
    const expected = new Date(
      Date.UTC(
        d.getUTCFullYear() + 3,
        d.getUTCMonth() + 5,
        d.getUTCDate() + 7,
        d.getUTCHours() + 4,
        d.getUTCMinutes(),
      ),
    );
    expect(v?.start).toEqual({
      y: expected.getUTCFullYear(),
      mo: expected.getUTCMonth() + 1,
      d: expected.getUTCDate(),
      h: expected.getUTCHours(),
      mi: expected.getUTCMinutes(),
    });
  });
  it('clamps the day of month like the calendar does (29 Feb + 1 year = 28 Feb)', () => {
    const next = jieAt(NOON / 1000).end * 1000;
    const facts = input(next - 4320 * MIN, 'm');
    const birth: BirthFacts = { ...facts.birth, localMs: Date.UTC(2000, 1, 29, 12, 0) };
    const out = evaluate({ ...facts, birth }, sel()).results.luck?.value as LuckValue;
    expect(out.startAge.years).toBe(1);
    expect([out.start.y, out.start.mo, out.start.d]).toEqual([2001, 2, 28]);
  });
  it('precise: the exact fraction (3 days = 1 year) and a tropical-year start date', () => {
    const next = jieAt(NOON / 1000).end * 1000;
    const birthUtc = next - 2 * 86_400_000 - 12 * H; // 2.5 days -> 0.8333 years
    const v = luck(birthUtc, 'm', { start: 'precise' });
    expect(v?.startAge.years).toBe(0);
    expect(v?.startAge.months).toBe(10); // 0.8333 * 12 = 10.0
    const lifeYears = (2.5 * 86_400) / (3 * 86_400);
    const startMs = birthUtc + BJT + lifeYears * 365.2422 * 86_400_000;
    const d = new Date(startMs);
    expect([v?.start.y, v?.start.mo, v?.start.d]).toEqual([
      d.getUTCFullYear(),
      d.getUTCMonth() + 1,
      d.getUTCDate(),
    ]);
  });
});

describe('luck: periods', () => {
  it('steps the month pillar +-1 in the 60-cycle and spans ten calendar years each', () => {
    // 2010-05-20: month 辛巳; forward: 壬午 癸未 甲申 ...; reverse: 庚辰 己卯 戊寅 ...
    const fwd = luck(NOON, 'm', { count: 4 });
    expect(fwd?.periods.map((p) => pillarName(p.pillar))).toEqual([
      '壬午',
      '癸未',
      '甲申',
      '乙酉',
    ]);
    const rev = luck(NOON, 'f', { count: 4 });
    expect(rev?.periods.map((p) => pillarName(p.pillar))).toEqual([
      '庚辰',
      '己卯',
      '戊寅',
      '丁丑',
    ]);
    const [a, b] = fwd?.periods ?? [];
    expect(b ? b.startYear - (a?.startYear ?? 0) : 0).toBe(10);
    expect(a ? a.endYear - a.startYear : 0).toBe(9);
    expect(a?.annual).toHaveLength(10);
    expect(a?.annual[0]?.year).toBe(a?.startYear);
  });
  it('annual pillars are the 流年 of the Gregorian years (2024 = 甲辰)', () => {
    const v = luck(Date.UTC(1990, 5, 15, 4, 0), 'm', { count: 8 });
    const all = v?.periods.flatMap((p) => p.annual) ?? [];
    const y2024 = all.find((a) => a.year === 2024);
    expect(y2024 && pillarName(y2024.pillar)).toBe('甲辰');
  });
  it('age modes: xu = exact 虚岁 (+1 at each 春节), zhou = completed years at the start', () => {
    const base = luck(NOON, 'm', { age: 'xu' });
    const zhou = luck(NOON, 'm', { age: 'zhou' });
    const first = base?.periods[0];
    const z = zhou?.periods[0];
    const st = base?.start;
    expect(first?.ageFrom).toBe(oracleNominal(2010, 5, 20, st?.y ?? 0, st?.mo ?? 1, st?.d ?? 1));
    const second = base?.periods[1];
    expect(second?.ageFrom).toBe(
      oracleNominal(2010, 5, 20, (st?.y ?? 0) + 10, st?.mo ?? 1, st?.d ?? 1),
    );
    expect(z?.ageFrom).toBe(base?.startAge.years);
    expect(z && z.ageTo - z.ageFrom).toBe(9);
    expect(zhou?.periods[1]?.ageFrom).toBe((z?.ageFrom ?? 0) + 10);
  });
  it('count is clamped to 3..12 and the unknown hour is flagged approximate', () => {
    expect(luck(NOON, 'm', { count: 99 })?.periods).toHaveLength(12);
    expect(luck(NOON, 'm', { count: 0 })?.periods).toHaveLength(3);
    const f = input(NOON, 'm', false);
    const v = evaluate(f, sel()).results.luck?.value as LuckValue;
    expect(v.approximate).toBe(true);
  });
});

// Independent oracle: lunar-typescript Yun, minutes method (sect 2), Beijing clock.
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('differential vs lunar-typescript (Yun, sect 2)', () => {
  it('direction, start age, start date and pillars agree on 800 random births, both genders', {
    timeout: 120_000,
  }, () => {
    const rand = mulberry32(61206);
    const lo = Date.UTC(1900, 0, 2);
    const hi = Date.UTC(2100, 0, 1); // luck runs decades past birth; oracle supports far beyond
    let compared = 0;
    while (compared < 800) {
      const utcMs = Math.floor((lo + rand() * (hi - lo)) / 60_000) * 60_000; // whole minutes
      const j = jieAt(utcMs / 1000);
      if (utcMs / 1000 - j.start < 120 || j.end - utcMs / 1000 < 120) continue;
      const w = new Date(utcMs + BJT);
      const lunar = Solar.fromYmdHms(
        w.getUTCFullYear(),
        w.getUTCMonth() + 1,
        w.getUTCDate(),
        w.getUTCHours(),
        w.getUTCMinutes(),
        0,
      ).getLunar();
      for (const gender of ['m', 'f'] as const) {
        const yun = lunar.getEightChar().getYun(gender === 'm' ? 1 : 0, 2);
        const ours = luck(utcMs, gender, { count: 10 });
        const tag = `${new Date(utcMs).toISOString()} ${gender}`;
        expect(ours?.forward, tag).toBe(yun.isForward());
        const total = (s: { years: number; months: number; days: number; hours: number }) =>
          s.years * 4320 + s.months * 360 + s.days * 12 + s.hours / 2;
        const theirs = {
          years: yun.getStartYear(),
          months: yun.getStartMonth(),
          days: yun.getStartDay(),
          hours: yun.getStartHour(),
        };
        // Our 节 differs from theirs by a few seconds, which can move a minute boundary.
        expect(Math.abs(total(ours?.startAge ?? theirs) - total(theirs)), tag).toBeLessThanOrEqual(
          1,
        );
        const start = yun.getStartSolar();
        const oursStart = Date.UTC(
          ours?.start.y ?? 0,
          (ours?.start.mo ?? 1) - 1,
          ours?.start.d,
          ours?.start.h,
          ours?.start.mi,
        );
        const theirStart = Date.UTC(
          start.getYear(),
          start.getMonth() - 1,
          start.getDay(),
          start.getHour(),
          start.getMinute(),
        );
        expect(Math.abs(oursStart - theirStart), tag).toBeLessThanOrEqual(2 * H);
        const timeOfDay = ((theirStart % (24 * H)) + 24 * H) % (24 * H);
        const nearMidnight = timeOfDay < 2 * H || timeOfDay > 22 * H; // the age can change at 春节 midnight
        const nearYearEdge =
          Math.abs(theirStart - Date.UTC(start.getYear(), 0, 1)) < 2 * H ||
          Math.abs(Date.UTC(start.getYear() + 1, 0, 1) - theirStart) < 2 * H;
        yun.getDaYun(10).forEach((dy, i) => {
          if (i === 0) return; // index 0 is the childhood span before 起运
          const p = ours?.periods[i - 1];
          expect(p && pillarName(p.pillar), `${tag} #${i}`).toBe(dy.getGanZhi());
          if (nearYearEdge) return;
          expect(p?.startYear, `${tag} #${i} year`).toBe(dy.getStartYear());
          const age = oracleAgeAt(start, i, w);
          if (age !== undefined && !nearMidnight) expect(p?.ageFrom, `${tag} #${i} age`).toBe(age);
          expect(
            p?.annual.map((a) => pillarName(a.pillar)),
            `${tag} #${i} annual`,
          ).toEqual(dy.getLiuNian(10).map((l) => l.getGanZhi()));
        });
      }
      compared++;
    }
  });
});

// ---------------------------------------------------------------------------------------------
// The traditional day-and-时辰 start method (`start: 'days'`), oracle: lunar-typescript sect 1.
// Owner: Dev A.
// ---------------------------------------------------------------------------------------------
const at = (y: number, mo: number, d: number, h: number, mi: number) =>
  Date.UTC(y, mo - 1, d, h, mi) - BJT;
const startText = (v: LuckValue | null): string =>
  v
    ? `${v.start.y}-${String(v.start.mo).padStart(2, '0')}-${String(v.start.d).padStart(2, '0')} ${String(v.start.h).padStart(2, '0')}:${String(v.start.mi).padStart(2, '0')}`
    : '';

describe("luck: start 'days' (whole calendar days and 时辰), worked examples from lunar-typescript", () => {
  it.each([
    [at(1990, 6, 15, 12, 0), 'm', true, [7, 5, 0], '1997-11-15 12:00'],
    [at(1990, 6, 15, 12, 0), 'f', false, [3, 1, 0], '1993-07-15 12:00'],
    [at(1985, 11, 23, 23, 50), 'f', true, [4, 6, 10], '1990-06-02 23:50'], // 23:xx counts as 亥
    [at(2024, 2, 4, 16, 0), 'm', false, [9, 10, 0], '2033-12-04 16:00'],
    [at(2010, 5, 20, 12, 0), 'm', true, [5, 6, 10], '2015-11-30 12:00'],
    [at(2000, 1, 5, 0, 10), 'm', false, [9, 4, 10], '2009-05-15 00:10'],
  ] as const)('%#', (utc, gender, forward, [y, m, d], start) => {
    const v = luck(utc, gender, { start: 'days' });
    expect(v?.forward).toBe(forward);
    expect([v?.startAge.years, v?.startAge.months, v?.startAge.days, v?.startAge.hours]).toEqual([
      y,
      m,
      d,
      0,
    ]);
    expect(startText(v)).toBe(start);
  });

  it('differs from the minutes method only in granularity (within one 时辰 of life = 10 days)', () => {
    const a = luck(NOON, 'm', { start: 'days' });
    const b = luck(NOON, 'm', { start: 'minutes' });
    const total = (s: NonNullable<typeof a>['startAge']) =>
      s.years * 360 + s.months * 30 + s.days + s.hours / 24;
    expect(
      Math.abs(
        total(a?.startAge ?? b?.startAge ?? { years: 0, months: 0, days: 0, hours: 0 }) -
          total(b?.startAge ?? { years: 0, months: 0, days: 0, hours: 0 }),
      ),
    ).toBeLessThanOrEqual(10);
    expect(a?.gapMinutes).toBe(b?.gapMinutes);
  });
});

describe("differential vs lunar-typescript (Yun, sect 1: 'days')", () => {
  for (const gender of ['m', 'f'] as const) {
    it(`${gender}: direction, start age, start instant and pillars agree on 800 random births`, {
      timeout: 120_000,
    }, () => {
      const rand = mulberry32(88 + (gender === 'm' ? 1 : 2));
      const lo = Date.UTC(1900, 0, 3);
      const hi = Date.UTC(2100, 0, 1);
      let compared = 0;
      while (compared < 800) {
        const utcMs = Math.floor((lo + rand() * (hi - lo)) / 60_000) * 60_000;
        const ours = luck(utcMs, gender, { start: 'days', count: 10 });
        const j = jieAt(utcMs / 1000);
        const target = (ours?.forward ? j.end : j.start) * 1000;
        // Skip births whose 节 lies within 15 s of a 时辰 boundary or midnight on the Beijing clock:
        // our table and the oracle differ by up to 3 s (17 s after 2026), which could flip one unit.
        const secOfDay = ((((target + BJT) / 1000) % 7200) + 7200) % 7200;
        if (Math.abs(secOfDay - 3600) < 15 || secOfDay < 15 || secOfDay > 7185) continue;
        const w = new Date(utcMs + BJT);
        const yun = Solar.fromYmdHms(
          w.getUTCFullYear(),
          w.getUTCMonth() + 1,
          w.getUTCDate(),
          w.getUTCHours(),
          w.getUTCMinutes(),
          0,
        )
          .getLunar()
          .getEightChar()
          .getYun(gender === 'm' ? 1 : 0, 1);
        const tag = `${new Date(utcMs).toISOString()} ${gender}`;
        expect(ours?.forward, tag).toBe(yun.isForward());
        expect(
          [ours?.startAge.years, ours?.startAge.months, ours?.startAge.days, ours?.startAge.hours],
          tag,
        ).toEqual([
          yun.getStartYear(),
          yun.getStartMonth(),
          yun.getStartDay(),
          yun.getStartHour(),
        ]);
        const s = yun.getStartSolar();
        expect(startText(ours), tag).toBe(
          `${s.getYear()}-${String(s.getMonth()).padStart(2, '0')}-${String(s.getDay()).padStart(2, '0')} ${String(s.getHour()).padStart(2, '0')}:${String(s.getMinute()).padStart(2, '0')}`,
        );
        yun.getDaYun(10).forEach((dy, i) => {
          if (i === 0) return;
          const p = ours?.periods[i - 1];
          expect(p && pillarName(p.pillar), `${tag} #${i}`).toBe(dy.getGanZhi());
          expect(p?.startYear, `${tag} #${i} year`).toBe(dy.getStartYear());
          const age = oracleAgeAt(s, i, w);
          if (age !== undefined) expect(p?.ageFrom, `${tag} #${i} age`).toBe(age);
        });
        compared++;
      }
    });
  }
});

describe('luck: the default start method is `days` (the traditional count; lunar-typescript default)', () => {
  const run = (params: Record<string, unknown>) => {
    const out = evaluate(input(NOON, 'm'), sel(params)).results.luck;
    return out?.value as LuckValue | undefined;
  };

  it('no parameters = start `days`; `minutes` and `precise` are opt-in', () => {
    const byDefault = run({});
    const days = run({ start: 'days' });
    expect(byDefault).toEqual(days);
    expect(byDefault?.startAge).not.toEqual(run({ start: 'minutes' })?.startAge);
  });

  it('an unknown start value falls back to the default', () => {
    expect(run({ start: 'nonsense' })).toEqual(run({ start: 'days' }));
  });
});

describe('luck: exact 虚岁 (age counted at each 春节)', () => {
  const periodsOf = (utcMs: number, params: Record<string, unknown> = {}) =>
    luck(utcMs, 'm', { start: 'days', age: 'xu', count: 8, ...params });

  it('matches lunar years on 300 random births and differs from the calendar-year count often enough to matter', () => {
    const rand = mulberry32(2026);
    let differs = 0;
    let total = 0;
    for (let n = 0; n < 300; n++) {
      const utcMs =
        Math.floor(
          (Date.UTC(1930, 0, 3) + rand() * (Date.UTC(2000, 0, 1) - Date.UTC(1930, 0, 3))) / 60_000,
        ) * 60_000;
      const v = periodsOf(utcMs);
      const w = new Date(utcMs + BJT);
      for (const [i, p] of (v?.periods ?? []).entries()) {
        const s = new Date(Date.UTC(v?.start.y ?? 0, (v?.start.mo ?? 1) - 1, v?.start.d));
        const y = s.getUTCFullYear() + 10 * i;
        const expected = oracleNominal(
          w.getUTCFullYear(),
          w.getUTCMonth() + 1,
          w.getUTCDate(),
          y,
          s.getUTCMonth() + 1,
          s.getUTCDate(),
        );
        expect(p.ageFrom, `${new Date(utcMs).toISOString()} #${i + 1}`).toBe(expected);
        total++;
        if (p.ageFrom !== p.startYear - w.getUTCFullYear() + 1) differs++;
      }
    }
    expect(total).toBe(2400);
    expect(differs / total).toBeGreaterThan(0.05); // the old calendar-year count was wrong for 5%+ of periods
  });

  it('born before 春节 2024 (lunar 2023) but starting after 春节: one more than the calendar-year count', () => {
    // 2024-01-20 12:00 Beijing: lunar 2023; the first luck period starts in a later year.
    const v = periodsOf(Date.UTC(2024, 0, 20, 4, 0));
    const first = v?.periods[0];
    expect(first?.ageFrom).toBe((first?.startYear ?? 0) - 2024 + 2);
  });

  it('past the lunar calendar (after 2101-01-28) it falls back to the calendar-year count', () => {
    const v = periodsOf(Date.UTC(2090, 5, 15, 4, 0), { count: 12 });
    const last = v?.periods[11];
    expect(last?.startYear).toBeGreaterThan(2101);
    expect(last?.ageFrom).toBe((last?.startYear ?? 0) - 2090 + 1);
  });

  it('`zhou` is unaffected: completed years at the start of each period', () => {
    const v = periodsOf(NOON, { age: 'zhou' });
    expect(v?.periods[1]?.ageFrom).toBe((v?.startAge.years ?? 0) + 10);
  });
});

// ---------------------------------------------------------------------------------------------
// The `days` method exactly ON a 时辰 or midnight boundary. The random differential test skips these
// (our 节 table and the oracle may differ by 3 s), so the rule at the boundary itself is pinned here
// with hand-worked expectations. The clock offset is chosen so that the 2024 立春 falls exactly where
// we want it on the birth's clock; the birth is 2024-01-25 12:00 (午, index 6) and the person is a woman
// in a yin year (癸卯), so the count runs forward to 立春.
// Rule: dayDiff = calendar days between the two clock readings; hourDiff = 时辰 index difference
// (borrowing a day when negative; 23:xx counts as 亥 = 11); months = 4 * dayDiff + floor(10 * hourDiff / 30);
// days = 10 * hourDiff - 30 * floor(10 * hourDiff / 30).
// ---------------------------------------------------------------------------------------------
describe("luck 'days': the rule exactly on a boundary (hand-worked)", () => {
  const J = termSeconds(2024, 2) * 1000; // 立春 2024
  const birthLocal = Date.UTC(2024, 0, 25, 12, 0, 0);
  const pillars = {
    year: { stem: 9, branch: 3 }, // 癸卯 (yin)
    month: { stem: 1, branch: 1 }, // 乙丑
    day: { stem: 0, branch: 0 },
    hour: { stem: 0, branch: 0 },
  };
  /** Start age (years, months, days) when 立春 reads `jieClock` on the birth's clock. */
  const startAgeWith = (jieClock: number): [number, number, number] => {
    const offset = jieClock - J; // localMs - utcMs
    const utcMs = birthLocal - offset;
    expect(jieAt(utcMs / 1000).end * 1000).toBe(J); // the count really runs to this 立春
    const r = evaluate(
      { pillars, hourKnown: true, birth: { utcMs, localMs: birthLocal, gender: 'f' } },
      sel({ start: 'days' }),
    );
    const v = r.results.luck?.value as LuckValue | undefined;
    expect(v?.forward).toBe(true);
    return [v?.startAge.years ?? -1, v?.startAge.months ?? -1, v?.startAge.days ?? -1];
  };
  const at = (d: number, h: number, mi: number, sec: number) => Date.UTC(2024, 1, d, h, mi, sec);

  it('17:00:00 starts 酉 (9), 16:59:59 is still 申 (8): one 时辰 = 10 days of life apart', () => {
    // 10 days, hourDiff 9-6 = 3 -> 40 + 1 = 41 months, 0 days
    expect(startAgeWith(at(4, 17, 0, 0))).toEqual([3, 5, 0]);
    // 10 days, hourDiff 8-6 = 2 -> 40 + 0 months, 20 days
    expect(startAgeWith(at(4, 16, 59, 59))).toEqual([3, 4, 20]);
  });

  it('midnight starts a new day: 00:00:00 vs 23:59:59 the evening before', () => {
    // Feb 5 00:00:00: 11 days, hourDiff 0-6 = -6 -> 6 and 10 days: 40 + 2 = 42 months, 0 days
    expect(startAgeWith(at(5, 0, 0, 0))).toEqual([3, 6, 0]);
    // Feb 4 23:59:59 counts as 亥 (11): 10 days, hourDiff 5 -> 40 + 1 = 41 months, 20 days
    expect(startAgeWith(at(4, 23, 59, 59))).toEqual([3, 5, 20]);
  });

  it('23:00:00 is not a boundary of the index (23:xx counts with 亥): same result as 22:59:59', () => {
    expect(startAgeWith(at(4, 23, 0, 0))).toEqual([3, 5, 20]);
    expect(startAgeWith(at(4, 22, 59, 59))).toEqual([3, 5, 20]);
  });

  it('01:00:00 starts 丑 (1) and 00:59:59 is still 子 (0)', () => {
    // 01:00:00: 11 days, hourDiff 1-6 = -5 -> 7, 10 days: 40 + floor(70/30)=2 -> 42 months, 70 - 60 = 10 days
    expect(startAgeWith(at(5, 1, 0, 0))).toEqual([3, 6, 10]);
    // 00:59:59: hourDiff 0-6 -> 6, 10 days: 40 + 2 = 42 months, 0 days
    expect(startAgeWith(at(5, 0, 59, 59))).toEqual([3, 6, 0]);
  });
});

// ---------------------------------------------------------------------------------------------
// Luck and annual pillars against the natal chart. Oracle: `relationsModule` (Dev B), fed a chart whose
// fourth pillar is the pillar from outside: every relation of that module that involves the fourth
// pillar must be one of `interactionsOf`, and the other way round.
// ---------------------------------------------------------------------------------------------
describe('luck: interactions of a pillar from outside with the natal chart', () => {
  const key = (i: {
    kind: string;
    with: { pillar: string; part: string }[];
    element: number | null;
  }): string =>
    `${i.kind}|${i.with
      .map((w) => `${w.pillar}.${w.part}`)
      .sort()
      .join(',')}|${i.element}`;
  const jiazi = (rand: () => number) => pillarFromIndex(Math.floor(rand() * 60));

  it('equals the relations module on 20,000 random charts, with and without 半合', () => {
    const rand = mulberry32(4242);
    for (const half of [true, false]) {
      for (let n = 0; n < 10_000; n++) {
        const natal = [jiazi(rand), jiazi(rand), jiazi(rand)];
        const x = jiazi(rand);
        const pillars = {
          year: natal[0] as Pillar,
          month: natal[1] as Pillar,
          day: natal[2] as Pillar,
          hour: x,
        };
        const ev = evaluate(
          { pillars, hourKnown: true },
          { enabled: ['relations'], params: { relations: { half, adjacentOnly: false } } },
        );
        const theirs = ((ev.results.relations?.value ?? []) as Relation[])
          .filter((r) => r.members.some((m) => m.pillar === 'hour'))
          .map((r) => ({
            kind: r.kind,
            with: r.members
              .filter((m) => m.pillar !== 'hour')
              .map((m) => ({ pillar: m.pillar, part: m.part })),
            element: r.element,
          }))
          .map(key)
          .sort();
        const mine = interactionsOf(x, natal, half).map(key).sort();
        expect(mine, `${natal.map(pillarName).join(' ')} + ${pillarName(x)} half=${half}`).toEqual(
          theirs,
        );
      }
    }
  });

  it('hand-worked: 庚子 against 壬申 甲午 丁酉', () => {
    // stems: 庚 clashes 甲 (month); branches: 子 clashes 午 (month), breaks 酉 (day), and with 申 (year) makes a
    // 半合 of the water triad 申子辰 (子 is its strong branch). 庚 meets 壬 and 丁 in no relation.
    const natal = [
      { stem: 8, branch: 8 }, // 壬申
      { stem: 0, branch: 6 }, // 甲午
      { stem: 3, branch: 9 }, // 丁酉
    ];
    expect(interactionsOf({ stem: 6, branch: 0 }, natal).map(key).sort()).toEqual([
      'break|day.branch|null',
      'half-combine|year.branch|4',
      'six-clash|month.branch|null',
      'stem-clash|month.stem|null',
    ]);
    expect(interactionsOf({ stem: 6, branch: 0 }, natal, false).map(key)).not.toContain(
      'half-combine|year.branch|4',
    );
  });

  it('a 辰 completes the water triad 申子辰 when the chart already has 申 and 子', () => {
    const natal = [
      { stem: 8, branch: 8 }, // 壬申
      { stem: 0, branch: 0 }, // 甲子
      { stem: 2, branch: 2 }, // 丙寅
    ];
    const r = interactionsOf({ stem: 4, branch: 4 }, natal); // 戊辰
    expect(r.map(key)).toContain('tri-combine|month.branch,year.branch|4');
    expect(r.some((i) => i.kind === 'half-combine')).toBe(false);
  });

  it('a pillar whose branch the chart already has creates no group relation (it repeats, it does not complete)', () => {
    const natal = [
      { stem: 8, branch: 8 }, // 申
      { stem: 0, branch: 0 }, // 子
      { stem: 4, branch: 4 }, // 辰: the triad is already complete in the chart
    ];
    const r = interactionsOf({ stem: 8, branch: 8 }, natal); // another 申
    expect(r.filter((i) => i.kind === 'tri-combine' || i.kind === 'half-combine')).toEqual([]);
  });

  it('the module attaches them to every luck period and every annual pillar', () => {
    const inp = input(NOON, 'm');
    const natal = [inp.pillars.year, inp.pillars.month, inp.pillars.day, inp.pillars.hour];
    const v = luck(NOON, 'm', { start: 'days', count: 8 });
    expect(v?.periods).toHaveLength(8);
    let withSomething = 0;
    for (const p of v?.periods ?? []) {
      expect(p.interactions).toEqual(interactionsOf(p.pillar, natal));
      expect(p.annual).toHaveLength(10);
      for (const y of p.annual) {
        expect(y.interactions).toEqual(interactionsOf(y.pillar, natal));
        if (y.interactions.length > 0) withSomething++;
      }
    }
    expect(withSomething).toBeGreaterThan(10); // a chart is met by many of its years
  });

  it('with an unknown hour only the three natal pillars are used', () => {
    const inp = input(NOON, 'm', false);
    const v = evaluate({ ...inp, hourKnown: false }, sel({ start: 'days' })).results.luck?.value as
      | LuckValue
      | undefined;
    const natal = [inp.pillars.year, inp.pillars.month, inp.pillars.day];
    for (const p of v?.periods ?? []) {
      expect(p.interactions).toEqual(interactionsOf(p.pillar, natal));
      expect(p.interactions.every((i) => i.with.every((w) => w.pillar !== 'hour'))).toBe(true);
    }
  });
});
