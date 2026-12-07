import { describe, expect, it } from 'vitest';
import { offsetMsAt, resolveLocal, standardOffsetMs } from '../../src/engine/time/tz';

const H = 3_600_000;
const wall = (y: number, mo: number, d: number, h: number, mi: number) =>
  Date.UTC(y, mo - 1, d, h, mi);

describe('Asia/Shanghai', () => {
  const tz = 'Asia/Shanghai';

  it('is +8 normally and +9 during 1986-91 DST', () => {
    expect(offsetMsAt(tz, Date.UTC(2024, 0, 1))).toBe(8 * H);
    expect(offsetMsAt(tz, Date.UTC(1988, 6, 1))).toBe(9 * H);
  });

  it('reports the 1986-05-04 02:30 gap with both readings', () => {
    const local = wall(1986, 5, 4, 2, 30);
    expect(resolveLocal(local, tz)).toEqual({
      kind: 'gap',
      candidates: [local - 9 * H, local - 8 * H],
    });
  });

  it('reports the 1986-09-14 01:30 overlap, earlier reading first', () => {
    const local = wall(1986, 9, 14, 1, 30);
    expect(resolveLocal(local, tz)).toEqual({
      kind: 'ambiguous',
      candidates: [local - 9 * H, local - 8 * H],
    });
  });

  it('resolves ordinary times', () => {
    const local = wall(1986, 5, 4, 3, 30);
    expect(resolveLocal(local, tz)).toEqual({ kind: 'ok', utcMs: local - 9 * H, offsetMs: 9 * H });
  });

  it('uses local mean time (+8:05:43) before 1901', () => {
    expect(offsetMsAt(tz, Date.UTC(1900, 5, 1))).toBe((8 * 3600 + 5 * 60 + 43) * 1000);
  });

  it('standard offset removes DST', () => {
    expect(standardOffsetMs(tz, Date.UTC(1988, 6, 1, 4))).toBe(8 * H);
    expect(standardOffsetMs(tz, Date.UTC(2024, 0, 1))).toBe(8 * H);
  });
});

describe('America/New_York', () => {
  const tz = 'America/New_York';

  it('gap on 2024-03-10 02:30 and overlap on 2024-11-03 01:30', () => {
    expect(resolveLocal(wall(2024, 3, 10, 2, 30), tz).kind).toBe('gap');
    expect(resolveLocal(wall(2024, 11, 3, 1, 30), tz).kind).toBe('ambiguous');
  });

  it('standard offset is -5 h in July', () => {
    expect(standardOffsetMs(tz, Date.UTC(2024, 6, 1))).toBe(-5 * H);
  });
});

describe('Asia/Urumqi', () => {
  it('tzdb uses unofficial local time +6 (certificates use Beijing time: pick Asia/Shanghai)', () => {
    expect(offsetMsAt('Asia/Urumqi', Date.UTC(2024, 0, 1))).toBe(6 * H);
  });
});
