import { describe, expect, it } from 'vitest';
import { adjustedMs, equationOfTimeMinutes } from '../../src/engine/time/solar';
import eot from './eot.json';

// Reference values: tools/gen_eot_fixtures.py (ERFA right ascension, independent of the TS series).
describe('equation of time', () => {
  it.each(eot)('matches the ERFA reference at $utcMs', ({ utcMs, minutes }) => {
    expect(Math.abs(equationOfTimeMinutes(utcMs) - minutes)).toBeLessThan(0.05); // 3 s (observed max 1.6 s)
  });
});

describe('adjustedMs', () => {
  const utc = Date.UTC(2024, 5, 15, 4, 0);
  const H = 3_600_000;

  it('civil = UTC + standard offset', () => {
    expect(adjustedMs(utc, 'civil', 120, 8 * H)).toBe(utc + 8 * H);
  });

  it('mean = UTC + lon/15 h (no time zone involved)', () => {
    expect(adjustedMs(utc, 'mean', 120, 8 * H)).toBe(utc + 8 * H);
    expect(adjustedMs(utc, 'mean', 87.6, 8 * H)).toBeCloseTo(utc + (87.6 / 15) * H, 0);
  });

  it('true = mean + equation of time', () => {
    const diff = adjustedMs(utc, 'true', 120, 8 * H) - adjustedMs(utc, 'mean', 120, 8 * H);
    expect(diff / 60_000).toBeCloseTo(equationOfTimeMinutes(utc), 6);
  });
});
