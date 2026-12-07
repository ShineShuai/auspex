import { Solar } from 'lunar-typescript';
import { describe, expect, it } from 'vitest';
import { computePillars, formatPillars, type TimeRules } from '../../src/engine/pillars';
import { jieAt, termSeconds } from '../../src/engine/time/terms';

// Independent oracle: lunar-typescript (SSS algorithm), Beijing clock, no solar correction.
const H = 3_600_000;

function oracle(utcMs: number, rollover: '23' | '00'): string {
  const d = new Date(utcMs + 8 * H);
  const s = Solar.fromYmdHms(
    d.getUTCFullYear(),
    d.getUTCMonth() + 1,
    d.getUTCDate(),
    d.getUTCHours(),
    d.getUTCMinutes(),
    d.getUTCSeconds(),
  );
  const ec = s.getLunar().getEightChar();
  ec.setSect(rollover === '23' ? 1 : 2); // 1: day changes at 23:00; 2: at midnight
  return `${ec.getYear()} ${ec.getMonth()} ${ec.getDay()} ${ec.getTime()}`;
}

const ours = (utcMs: number, rollover: '23' | '00'): string => {
  const rules: TimeRules = { solar: 'civil', rollover };
  return formatPillars(computePillars({ utcMs, lon: 120, civilOffsetMs: 8 * H }, rules).pillars);
};

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('differential vs lunar-typescript', () => {
  it('random instants 1900-2100 (away from term boundaries), both rollover rules', () => {
    const rand = mulberry32(20261206);
    const lo = Date.UTC(1900, 0, 2);
    const hi = Date.UTC(2100, 11, 30);
    let compared = 0;
    while (compared < 3000) {
      const utcMs = Math.floor(lo + rand() * (hi - lo));
      const j = jieAt(utcMs / 1000);
      if (utcMs / 1000 - j.start < 60 || j.end - utcMs / 1000 < 60) continue;
      for (const rollover of ['23', '00'] as const) {
        expect(ours(utcMs, rollover), `${new Date(utcMs).toISOString()} ${rollover}`).toBe(
          oracle(utcMs, rollover),
        );
      }
      compared++;
    }
    expect(compared).toBe(3000);
  });

  it('every 节 1900-2100: pillars agree just before and just after the boundary', () => {
    let compared = 0;
    for (let year = 1900; year <= 2100; year++) {
      const margin = year <= 2026 ? 8 : 25; // table vs oracle: <=3 s observed up to 2026, <=17 s after
      for (let j = 0; j < 12; j++) {
        const t = termSeconds(year, 2 * j);
        for (const sec of [t - margin, t + margin]) {
          expect(ours(sec * 1000, '23'), `${year} jie ${j} ${sec - t}s`).toBe(
            oracle(sec * 1000, '23'),
          );
          compared++;
        }
      }
    }
    expect(compared).toBe(201 * 12 * 2);
  });
});
