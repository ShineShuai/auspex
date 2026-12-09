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
import { jieAt } from '../../src/engine/time/terms';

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
  const out = evaluate(input(utcMs, gender), sel(params)).results.luck;
  return (out?.value as LuckValue | undefined) ?? null;
};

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
  it('age modes: xu = calendar-year difference + 1, zhou = completed years at the start', () => {
    const base = luck(NOON, 'm', { age: 'xu' });
    const zhou = luck(NOON, 'm', { age: 'zhou' });
    const first = base?.periods[0];
    const z = zhou?.periods[0];
    expect(first?.ageFrom).toBe((first?.startYear ?? 0) - 2010 + 1);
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
        const nearYearEdge =
          Math.abs(theirStart - Date.UTC(start.getYear(), 0, 1)) < 2 * H ||
          Math.abs(Date.UTC(start.getYear() + 1, 0, 1) - theirStart) < 2 * H;
        yun.getDaYun(10).forEach((dy, i) => {
          if (i === 0) return; // index 0 is the childhood span before 起运
          const p = ours?.periods[i - 1];
          expect(p && pillarName(p.pillar), `${tag} #${i}`).toBe(dy.getGanZhi());
          if (nearYearEdge) return;
          expect(p?.startYear, `${tag} #${i} year`).toBe(dy.getStartYear());
          expect(p?.ageFrom, `${tag} #${i} age`).toBe(dy.getStartAge());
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
          expect(p?.ageFrom, `${tag} #${i} age`).toBe(dy.getStartAge());
        });
        compared++;
      }
    });
  }
});
