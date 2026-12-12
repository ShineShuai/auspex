import { Lunar, Solar } from 'lunar-typescript';
import { describe, expect, it } from 'vitest';
import {
  formatDateText,
  lunarTextToSolarText,
  lunarYear,
  parseDateText,
  solarTextToLunarText,
} from '../../src/engine/lunar';
import { parseBirth } from '../../src/engine/share/birth';

// Text conversions behind the lunar birth input. Oracles: lunar-typescript and hand-written dates.
// Owner: Dev A.
describe('date text helpers', () => {
  it('parse and format are inverse, and reject other shapes', () => {
    expect(parseDateText('2024-02-10')).toEqual({ y: 2024, m: 2, d: 10 });
    expect(formatDateText(2024, 2, 10)).toBe('2024-02-10');
    expect(formatDateText(899, 1, 1)).toBe('0899-01-01');
    for (const bad of [
      '',
      '2024-2-10',
      '24-02-10',
      '2024/02/10',
      '2024-02-10T00:00',
      'abcd-ef-gh',
    ]) {
      expect(parseDateText(bad), bad).toBeNull();
    }
  });
});

describe('lunar text -> Gregorian text', () => {
  it.each([
    ['2024-01-01', false, '2024-02-10'], // 春节
    ['2023-02-01', true, '2023-03-22'], // 闰二月初一
    ['2023-02-01', false, '2023-02-20'], // 二月初一 comes before the leap month
    ['2000-01-01', false, '2000-02-05'],
    ['1900-01-01', false, '1900-01-31'],
  ])('%s (leap %s) = %s', (text, leap, solar) => {
    expect(lunarTextToSolarText(text, leap)).toBe(solar);
  });

  it('returns null for dates that do not exist', () => {
    expect(lunarTextToSolarText('2024-13-01', false)).toBeNull(); // month 13
    expect(lunarTextToSolarText('2024-01-31', false)).toBeNull(); // day 31
    expect(lunarTextToSolarText('2024-01-00', false)).toBeNull();
    expect(lunarTextToSolarText('2024-04-01', true)).toBeNull(); // 2024 has no leap month
    expect(lunarTextToSolarText('1898-01-01', false)).toBeNull(); // before the calendar
    expect(lunarTextToSolarText('2101-01-01', false)).toBeNull(); // after the calendar
    expect(lunarTextToSolarText('not a date', false)).toBeNull();
    const short = lunarYear(2024)?.months.find((m) => m.length === 29);
    expect(lunarTextToSolarText(formatDateText(2024, short?.number ?? 1, 30), false)).toBeNull();
  });

  it('agrees with lunar-typescript on 600 lunar dates (leap months included)', () => {
    let n = 0;
    for (let year = 1901; year <= 2100; year++) {
      if (year === 1906) continue; // documented difference, see test/golden/lunar.test.ts
      for (const m of lunarYear(year)?.months ?? []) {
        if ((year + m.number) % 5 !== 0 && !m.leap) continue;
        const day = 1 + ((year * 7 + m.number) % m.length);
        const o = Lunar.fromYmd(year, m.leap ? -m.number : m.number, day).getSolar();
        expect(
          lunarTextToSolarText(formatDateText(year, m.number, day), m.leap),
          `${year}-${m.number}-${day}`,
        ).toBe(formatDateText(o.getYear(), o.getMonth(), o.getDay()));
        n++;
      }
    }
    expect(n).toBeGreaterThan(450);
  });
});

describe('Gregorian text -> lunar text', () => {
  it('known dates', () => {
    expect(solarTextToLunarText('2024-02-10')).toEqual({ date: '2024-01-01', leap: false });
    expect(solarTextToLunarText('2023-03-22')).toEqual({ date: '2023-02-01', leap: true });
    expect(solarTextToLunarText('2026-12-01')).toEqual(
      (() => {
        const l = Solar.fromYmd(2026, 12, 1).getLunar();
        return {
          date: formatDateText(l.getYear(), Math.abs(l.getMonth()), l.getDay()),
          leap: l.getMonth() < 0,
        };
      })(),
    );
  });

  it('null outside the calendar and for non-dates', () => {
    expect(solarTextToLunarText('1899-02-09')).toBeNull();
    expect(solarTextToLunarText('2101-01-29')).toBeNull();
    expect(solarTextToLunarText('')).toBeNull();
  });

  it('round trips for every day of 1990-2030', () => {
    for (let t = Date.UTC(1990, 0, 1); t <= Date.UTC(2030, 11, 31); t += 86_400_000) {
      const d = new Date(t);
      const text = formatDateText(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
      const l = solarTextToLunarText(text);
      expect(l && lunarTextToSolarText(l.date, l.leap), text).toBe(text);
    }
  });
});

describe('share link birth: calendar, leap and bounds', () => {
  const base = {
    date: '2023-02-01',
    time: '12:00',
    hourKnown: true,
    lon: 116.4,
    tz: 'Asia/Shanghai',
  };

  it('accepts a lunar birth with its leap flag; a solar birth carries no extra fields', () => {
    expect(parseBirth({ ...base, calendar: 'lunar', leap: true })).toEqual({
      ...base,
      calendar: 'lunar',
      leap: true,
    });
    expect(parseBirth({ ...base, calendar: 'lunar' })).toEqual({
      ...base,
      calendar: 'lunar',
      leap: false,
    });
    expect(parseBirth({ ...base, calendar: 'solar' })).toEqual(base);
    expect(parseBirth(base)).toEqual(base);
  });

  it('a leap flag is only valid with the lunar calendar', () => {
    expect(parseBirth({ ...base, calendar: 'solar', leap: true })).toBeNull();
    expect(parseBirth({ ...base, leap: true })).toBeNull();
    expect(parseBirth({ ...base, leap: false })).toBeNull();
  });

  it('rejects other values (the whole link is refused)', () => {
    expect(parseBirth({ ...base, calendar: 'julian' })).toBeNull();
    expect(parseBirth({ ...base, calendar: 'lunar', leap: 'yes' })).toBeNull();
    expect(parseBirth({ ...base, leap: 1 })).toBeNull();
  });

  it('bounds every field: hostile and malformed values refuse the link', () => {
    const bad: Record<string, unknown>[] = [
      { date: '2024-2-1' },
      { date: '2024-02-10T12:00:00Z' },
      { date: '9'.repeat(5000) },
      { time: '9:00' },
      { time: '12:00:00' },
      { tz: 'Asia/Shanghai; DROP TABLE' },
      { tz: 'A'.repeat(65) },
      { tz: '../../etc/passwd ' },
      { lon: 181 },
      { lon: -180.5 },
      { lon: Number.POSITIVE_INFINITY },
      { lon: '116' },
      { placeId: '<script>alert(1)</script>' },
      { placeId: 'x'.repeat(41) },
      { placeId: '' },
      { placeId: 'city 123' },
      { hourKnown: 'true' },
      { gender: 'x' },
    ];
    for (const patch of bad) {
      expect(parseBirth({ ...base, ...patch }), JSON.stringify(patch).slice(0, 60)).toBeNull();
    }
  });

  it('accepts the values the app itself produces', () => {
    for (const patch of [
      { placeId: 'city:1815286' },
      { placeId: 'sanfrancisco' },
      { placeId: 'custom' },
      { tz: 'America/Argentina/Buenos_Aires' },
      { tz: 'Etc/GMT-8' },
      { tz: '' },
      { lon: -180 },
      { lon: 180 },
      { lon: 0 },
    ]) {
      expect(parseBirth({ ...base, ...patch }), JSON.stringify(patch)).toMatchObject(patch);
    }
  });
});
