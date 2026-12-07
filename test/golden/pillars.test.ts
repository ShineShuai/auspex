import { describe, expect, it } from 'vitest';
import { chartFromWallClock } from '../../src/engine/chart';
import { computePillars, formatPillars } from '../../src/engine/pillars';
import { termSeconds } from '../../src/engine/time/terms';

const H = 3_600_000;
const BEIJING = { tz: 'Asia/Shanghai', lon: 116.4 };

describe('computePillars', () => {
  it('2000-01-01 12:00 Beijing clock = 己卯 丙子 戊午 戊午', () => {
    const r = computePillars(
      { utcMs: Date.UTC(2000, 0, 1, 4), lon: 116.4, civilOffsetMs: 8 * H },
      { solar: 'civil', rollover: '23' },
    );
    expect(formatPillars(r.pillars)).toBe('己卯 丙子 戊午 戊午');
  });

  it('year and month flip exactly at the 2024 立春 instant', () => {
    const s = termSeconds(2024, 2);
    const at = (sec: number) =>
      formatPillars(
        computePillars(
          { utcMs: sec * 1000, lon: 120, civilOffsetMs: 8 * H },
          { solar: 'civil', rollover: '23' },
        ).pillars,
      ).split(' ');
    expect(at(s - 1).slice(0, 2)).toEqual(['癸卯', '乙丑']);
    expect(at(s).slice(0, 2)).toEqual(['甲辰', '丙寅']);
  });
});

describe('chartFromWallClock', () => {
  const wall = { y: 2024, mo: 6, d: 15, h: 23, mi: 45 };
  const place = { tz: 'Asia/Shanghai', lon: 112 };
  const names = (rollover: '23' | '00') => {
    const out = chartFromWallClock(wall, place, { solar: 'true', rollover });
    if (out.status !== 'ok') throw new Error(out.status);
    return { text: formatPillars(out.result.pillars), adj: out.result.adjustedMs };
  };

  it('published late-子 case: 23:45 at 112°E (true solar ≈ 23:13)', () => {
    const a = names('23');
    const b = names('00');
    expect(a.text).toBe('甲辰 庚午 辛亥 戊子'); // day changes at 23:00, hour stem of the next day
    expect(b.text).toBe('甲辰 庚午 庚戌 戊子'); // day changes at midnight, same hour pillar
    const hours = (((a.adj % 86_400_000) + 86_400_000) % 86_400_000) / H;
    expect(hours).toBeGreaterThan(23.15);
    expect(hours).toBeLessThan(23.25);
  });

  it('reports gaps and overlaps instead of guessing; a pick resolves them', () => {
    const gap = { y: 1986, mo: 5, d: 4, h: 2, mi: 30 };
    const out = chartFromWallClock(gap, BEIJING, { solar: 'true', rollover: '23' });
    expect(out.status).toBe('gap');
    const picked = chartFromWallClock(gap, BEIJING, { solar: 'true', rollover: '23' }, 0);
    expect(picked.status).toBe('ok');
  });

  it('DST does not change solar-time charts or civil charts (standard time is used)', () => {
    // 1988-07-01 13:30 in DST (+9) is the same instant as 12:30 at a fixed +8.
    const dst = { y: 1988, mo: 7, d: 1, h: 13, mi: 30 };
    const std = { y: 1988, mo: 7, d: 1, h: 12, mi: 30 };
    for (const solar of ['true', 'mean', 'civil'] as const) {
      const a = chartFromWallClock(dst, BEIJING, { solar, rollover: '23' });
      const b = chartFromWallClock(
        std,
        { tz: 'Etc/GMT-8', lon: 116.4 },
        { solar, rollover: '23' },
      );
      if (a.status !== 'ok' || b.status !== 'ok') throw new Error('unresolved');
      expect(formatPillars(a.result.pillars)).toBe(formatPillars(b.result.pillars));
    }
  });

  it('rejects instants outside 1900-2100', () => {
    const rules = { solar: 'civil', rollover: '23' } as const;
    expect(() =>
      chartFromWallClock({ y: 1899, mo: 6, d: 1, h: 12, mi: 0 }, BEIJING, rules),
    ).toThrow(RangeError);
    expect(() =>
      chartFromWallClock({ y: 2101, mo: 6, d: 1, h: 12, mi: 0 }, BEIJING, rules),
    ).toThrow(RangeError);
  });
});
