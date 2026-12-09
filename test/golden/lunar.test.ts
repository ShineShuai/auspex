import { Lunar, Solar } from 'lunar-typescript';
import { describe, expect, it } from 'vitest';
import {
  type LunarDate,
  lunarToSolar,
  lunarYear,
  nominalAge,
  type SolarDay,
  solarToLunar,
  springFestival,
} from '../../src/engine/lunar';

// Verification of the lunar calendar (src/engine/lunar, data/lunar.json). Oracles: lunar-typescript
// for every date of 1900-2100, and hand-written facts (春节 dates, leap months). Owner: Dev A.
const DAY = 86_400_000;
const eachDay = (from: number, to: number, f: (y: number, m: number, d: number) => void) => {
  for (let t = from; t <= to; t += DAY) {
    const d = new Date(t);
    f(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
  }
};
const iso = (y: number, m: number, d: number) =>
  `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

/**
 * Known differences with the historical almanac that lunar-typescript reproduces: in 1906 the new
 * moon of 闰四月-1 fell at 23:52 Beijing local mean time (00:06 UTC+8), 14 minutes from midnight,
 * and the almanac started the month one day later (04-24). 30 days differ: 04-23 .. 05-22.
 */
const KNOWN_DIFFERENCES = new Set<string>();
eachDay(Date.UTC(1906, 3, 23), Date.UTC(1906, 4, 22), (y, m, d) =>
  KNOWN_DIFFERENCES.add(iso(y, m, d)),
);

describe('solar -> lunar, all 73,414 days of 1900-2100 vs lunar-typescript', () => {
  it('agrees everywhere except the one documented lunation of 1906', () => {
    const unexpected: string[] = [];
    const seen = new Set<string>();
    eachDay(Date.UTC(1900, 0, 1), Date.UTC(2100, 11, 31), (y, m, d) => {
      const o = Solar.fromYmd(y, m, d).getLunar();
      const mine = solarToLunar({ y, m, d });
      const same =
        mine !== null &&
        mine.year === o.getYear() &&
        mine.month === Math.abs(o.getMonth()) &&
        mine.leap === o.getMonth() < 0 &&
        mine.day === o.getDay();
      if (!same) {
        seen.add(iso(y, m, d));
        if (!KNOWN_DIFFERENCES.has(iso(y, m, d))) unexpected.push(iso(y, m, d));
      }
    });
    expect(unexpected).toEqual([]);
    expect(seen.size).toBe(KNOWN_DIFFERENCES.size); // the documented difference still exists (or update the doc)
  });
});

describe('lunar -> solar', () => {
  it('agrees with lunar-typescript for every lunar date of 1900-2100 (outside 1906)', () => {
    let compared = 0;
    for (let year = 1900; year <= 2100; year++) {
      if (year === 1906) continue; // known difference, see above
      for (const m of lunarYear(year)?.months ?? []) {
        for (const day of [1, Math.ceil(m.length / 2), m.length]) {
          const o = Lunar.fromYmd(year, m.leap ? -m.number : m.number, day).getSolar();
          expect(
            lunarToSolar({ year, month: m.number, day, leap: m.leap }),
            `${year}-${m.number}-${day}`,
          ).toEqual({
            y: o.getYear(),
            m: o.getMonth(),
            d: o.getDay(),
          });
          compared++;
        }
      }
    }
    expect(compared).toBeGreaterThan(7000); // three days in each of ~2,470 months
  });

  it('round trips: every lunar date and every solar date of the range', () => {
    for (let year = 1899; year <= 2100; year++) {
      for (const m of lunarYear(year)?.months ?? []) {
        for (let day = 1; day <= m.length; day++) {
          const l: LunarDate = { year, month: m.number, day, leap: m.leap };
          const s = lunarToSolar(l);
          expect(s && solarToLunar(s), JSON.stringify(l)).toEqual(l);
        }
      }
    }
    eachDay(Date.UTC(1899, 1, 10), Date.UTC(2101, 0, 28), (y, m, d) => {
      const l = solarToLunar({ y, m, d });
      expect(l && lunarToSolar(l), iso(y, m, d)).toEqual({ y, m, d });
    });
  });

  it('rejects dates that do not exist', () => {
    const short = lunarYear(2024)?.months.find((m) => m.length === 29);
    expect(short).toBeDefined();
    expect(
      lunarToSolar({ year: 2024, month: short?.number ?? 1, day: 30, leap: false }),
    ).toBeNull();
    expect(lunarToSolar({ year: 2024, month: 4, day: 1, leap: true })).toBeNull(); // 2024 has no leap month
    expect(lunarToSolar({ year: 2023, month: 2, day: 1, leap: true })).not.toBeNull(); // 2023 has 闰二月
    expect(lunarToSolar({ year: 2023, month: 13, day: 1, leap: false })).toBeNull();
    expect(lunarToSolar({ year: 2023, month: 1, day: 0, leap: false })).toBeNull();
    expect(lunarToSolar({ year: 1898, month: 1, day: 1, leap: false })).toBeNull();
    expect(lunarToSolar({ year: 2101, month: 1, day: 1, leap: false })).toBeNull();
  });

  it('is null outside the calendar (before 1899-02-10 and after 2101-01-28)', () => {
    expect(solarToLunar({ y: 1899, m: 2, d: 9 })).toBeNull();
    expect(solarToLunar({ y: 1899, m: 2, d: 10 })).toEqual({
      year: 1899,
      month: 1,
      day: 1,
      leap: false,
    });
    expect(solarToLunar({ y: 2101, m: 1, d: 28 })?.year).toBe(2100);
    expect(solarToLunar({ y: 2101, m: 1, d: 29 })).toBeNull();
  });
});

describe('hand-written facts (public calendars)', () => {
  it.each([
    [1900, '1900-01-31'],
    [1990, '1990-01-27'],
    [2000, '2000-02-05'],
    [2001, '2001-01-24'],
    [2023, '2023-01-22'],
    [2024, '2024-02-10'],
    [2025, '2025-01-29'],
    [2026, '2026-02-17'],
    [2028, '2028-01-26'],
  ])('春节 %i is %s', (year, date) => {
    const s = springFestival(year);
    expect(s && iso(s.y, s.m, s.d)).toBe(date);
  });

  it.each([
    [1995, 8],
    [2001, 4],
    [2004, 2],
    [2006, 7],
    [2009, 5],
    [2012, 4],
    [2017, 6],
    [2020, 4],
    [2023, 2],
    [2025, 6],
    [2028, 5],
  ])('%i has a leap month after month %i, and the years in between have none', (year, month) => {
    expect(lunarYear(year)?.leapMonth).toBe(month);
    expect(lunarYear(year + 1)?.leapMonth).toBe(0);
  });

  it('well-known dates', () => {
    expect(solarToLunar({ y: 2024, m: 2, d: 10 })).toEqual({
      year: 2024,
      month: 1,
      day: 1,
      leap: false,
    });
    expect(solarToLunar({ y: 2024, m: 9, d: 17 })).toEqual({
      year: 2024,
      month: 8,
      day: 15,
      leap: false,
    }); // 中秋
    expect(solarToLunar({ y: 2023, m: 4, d: 20 })).toEqual({
      year: 2023,
      month: 3,
      day: 1,
      leap: false,
    });
    expect(solarToLunar({ y: 2023, m: 3, d: 22 })).toEqual({
      year: 2023,
      month: 2,
      day: 1,
      leap: true,
    }); // 闰二月初一
    expect(lunarToSolar({ year: 2000, month: 1, day: 1, leap: false })).toEqual({
      y: 2000,
      m: 2,
      d: 5,
    });
  });
});

describe('nominalAge (exact 虚岁: +1 at every 春节, not every 1 January)', () => {
  const day = (y: number, m: number, d: number): SolarDay => ({ y, m, d });

  it('is 1 at birth and grows on 春节', () => {
    const born = day(2023, 12, 31); // lunar 2023 month 11
    expect(nominalAge(born, born)).toBe(1);
    expect(nominalAge(born, day(2024, 2, 9))).toBe(1); // the day before 春节
    expect(nominalAge(born, day(2024, 2, 10))).toBe(2); // 春节 2024
  });

  it('differs from the calendar-year count between 1 January and 春节', () => {
    const born = day(1995, 6, 15);
    expect(nominalAge(born, day(2024, 1, 15))).toBe(2024 - 1995); // before 春节 2024: 29, not 30
    expect(nominalAge(born, day(2024, 2, 10))).toBe(2024 - 1995 + 1);
  });

  it('a birth before 春节 is already in the previous lunar year', () => {
    const born = day(2024, 1, 20); // lunar 2023
    expect(nominalAge(born, day(2024, 2, 10))).toBe(2);
  });

  it('is null outside the calendar', () => {
    expect(nominalAge(day(1898, 1, 1), day(2000, 1, 1))).toBeNull();
    expect(nominalAge(day(2000, 1, 1), day(2102, 1, 1))).toBeNull();
  });
});
