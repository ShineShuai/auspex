import { describe, expect, it } from 'vitest';
import lunar from '../../data/lunar.json';
import { LUNAR_FIRST_YEAR, LUNAR_LAST_YEAR, lunarYear } from '../../src/engine/lunar';

// Structure checks of data/lunar.json (tools/gen_lunar.py). The calendar itself is verified
// against lunar-typescript in test/golden/lunar.test.ts. Owner: Dev A.
describe('data/lunar.json', () => {
  it('has the documented shape: lunar years 1899-2100', () => {
    expect(lunar.meta.generator).toBe('tools/gen_lunar.py');
    expect(lunar.from).toBe(1899);
    expect(lunar.to).toBe(2100);
    expect(lunar.years).toHaveLength(202);
    expect(LUNAR_FIRST_YEAR).toBe(1899);
    expect(LUNAR_LAST_YEAR).toBe(2100);
    for (const row of lunar.years) {
      const [spring = Number.NaN, leap = -1, mask = -1] = row;
      expect(Number.isInteger(spring) && Number.isInteger(mask)).toBe(true);
      expect(leap >= 0 && leap <= 12).toBe(true);
      expect(mask).toBeGreaterThanOrEqual(0);
      expect(mask).toBeLessThan(1 << 13);
    }
  });

  it('years are contiguous and every month has 29 or 30 days', () => {
    for (let y = 1899; y <= 2100; y++) {
      const ly = lunarYear(y);
      expect(ly?.months.length, `${y}`).toBe(ly?.leapMonth ? 13 : 12);
      for (const m of ly?.months ?? []) expect([29, 30]).toContain(m.length);
      const next = lunarYear(y + 1);
      if (next) expect(ly?.endDay, `${y}`).toBe(next.months[0]?.startDay);
    }
  });

  it('a lunar year is 353-355 days, or 383-385 with a leap month', () => {
    for (let y = 1899; y <= 2100; y++) {
      const ly = lunarYear(y);
      const days = (ly?.endDay ?? 0) - (ly?.months[0]?.startDay ?? 0);
      if (ly?.leapMonth) {
        expect(days, `${y}`).toBeGreaterThanOrEqual(383);
        expect(days, `${y}`).toBeLessThanOrEqual(385);
      } else {
        expect(days, `${y}`).toBeGreaterThanOrEqual(353);
        expect(days, `${y}`).toBeLessThanOrEqual(355);
      }
    }
  });

  it('about seven leap months per 19 years (Metonic cycle), and never two in a row', () => {
    const leaps = lunar.years.map((r) => ((r[1] ?? 0) > 0 ? 1 : 0) as number);
    const total = leaps.reduce((a, b) => a + b, 0);
    expect(total).toBeGreaterThanOrEqual(72);
    expect(total).toBeLessThanOrEqual(76);
    for (let i = 1; i < leaps.length; i++)
      expect((leaps[i] ?? 0) + (leaps[i - 1] ?? 0)).toBeLessThanOrEqual(1);
  });

  it('records the rule for the years before 1929 and the oracle it was verified against', () => {
    expect(lunar.meta.earlyOffset).toBe('lmt');
    expect(lunar.meta.earlyOffsetRule).toContain('UTC+7:45:40');
    expect(lunar.meta.verifiedAgainst).toMatch(/^lunar-typescript \d+\.\d+\.\d+/);
    expect(lunar.meta.verifiedAgainst).toContain('1906-04-23');
  });

  it('stays tiny (the whole calendar is a few kilobytes)', () => {
    expect(JSON.stringify(lunar).length).toBeLessThan(6000);
  });
});
