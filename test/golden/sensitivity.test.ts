import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/engine/analysis';
import { computePillars, formatPillars } from '../../src/engine/pillars';
import { ruleMatrix, timeEvents } from '../../src/engine/sensitivity';
import { termSeconds } from '../../src/engine/time/terms';

const H = 3_600_000;
const civil = { solar: 'civil', rollover: '23' } as const;
const at = (utcMs: number) => ({ utcMs, lon: 120, civilOffsetMs: 8 * H });

describe('timeEvents', () => {
  it('finds the 13:00 hour boundary 30 minutes after a 12:30 birth (to the second)', () => {
    const birth = Date.UTC(2024, 5, 15, 4, 30); // 12:30 Beijing
    const events = timeEvents(at(birth), civil, 120);
    const first = events.find((e) => e.deltaMin > 0);
    expect(first?.changed).toEqual(['hour']);
    expect(Math.abs((first?.deltaMin ?? 0) - 30)).toBeLessThan(1 / 60);
    expect(events.map((e) => e.deltaMin)).toEqual(
      [...events.map((e) => e.deltaMin)].sort((a, b) => a - b),
    );
  });

  it('finds the 立春 boundary: year and month change 5 minutes after a birth just before it', () => {
    const s = termSeconds(2024, 2);
    const birth = (s - 5 * 60) * 1000;
    const ev = timeEvents(at(birth), civil, 120).find((e) => e.changed.includes('month'));
    expect(ev?.changed).toEqual(['year', 'month']);
    expect(Math.abs((ev?.deltaMin ?? 0) - 5)).toBeLessThan(1 / 60);
    expect(ev?.utcMs).toBe(s * 1000);
  });

  it('day and hour change together at 23:00 (rollover 23) but apart under rollover 00', () => {
    const birth = Date.UTC(2024, 5, 15, 14, 50); // 22:50 Beijing
    const a = timeEvents(at(birth), civil, 30);
    expect(a).toHaveLength(1);
    expect(a[0]?.changed).toEqual(['day', 'hour']);
    const b = timeEvents(at(birth), { solar: 'civil', rollover: '00' }, 30);
    expect(b.map((e) => e.changed)).toEqual([['hour']]);
  });

  it('before/after pillars match computePillars on both sides of each event', () => {
    const birth = Date.UTC(2024, 5, 15, 4, 30);
    for (const e of timeEvents(at(birth), civil, 240)) {
      expect(formatPillars(e.before)).toBe(
        formatPillars(computePillars(at(e.utcMs - 1000), civil).pillars),
      );
      expect(formatPillars(e.after)).toBe(
        formatPillars(computePillars(at(e.utcMs), civil).pillars),
      );
    }
  });
});

describe('ruleMatrix', () => {
  it('23:45 at 112°E: day pillar differs between the rollover columns, hour pillar does not', () => {
    const utcMs = Date.UTC(2024, 5, 15, 15, 45); // 23:45 Beijing
    const cells = ruleMatrix(
      { utcMs, lon: 112, civilOffsetMs: 8 * H },
      { solar: 'true', rollover: '23' },
    );
    const names = Object.fromEntries(
      cells.map((c) => [`${c.solar}/${c.rollover}`, formatPillars(c.pillars)]),
    );
    expect(names['true/23']).toBe('甲辰 庚午 辛亥 戊子');
    expect(names['true/00']).toBe('甲辰 庚午 庚戌 戊子');
    expect(names['civil/23']).toBe('甲辰 庚午 辛亥 戊子');
    expect(cells.find((c) => c.solar === 'true' && c.rollover === '23')?.differs).toBe(false);
    expect(cells.find((c) => c.solar === 'true' && c.rollover === '00')?.differs).toBe(true);
  });
});

describe('analyze', () => {
  const base = {
    date: '2024-06-15',
    time: '23:45',
    hourKnown: true,
    lon: 112,
    tz: 'Asia/Shanghai',
  };
  const rules = { solar: 'true', rollover: '23' } as const;

  it('flags a late-子 birth as convention-sensitive and near a boundary', () => {
    const a = analyze(base, rules);
    if (a.status !== 'ok') throw new Error(a.status);
    expect(a.stability.conventionSensitive).toBe(true);
    expect(a.stability.predicted).toBe(false);
    expect(a.stability.nearestMin).not.toBeNull();
  });

  it('a mid-hour weekday birth is stable under every rule', () => {
    const a = analyze({ ...base, time: '12:00', lon: 120 }, { solar: 'civil', rollover: '23' });
    if (a.status !== 'ok') throw new Error(a.status);
    expect(a.stability.timeSensitive).toBe(false);
    expect(a.stability.conventionSensitive).toBe(false);
  });

  it('reports invalid input and out-of-range years', () => {
    expect(analyze({ ...base, date: '2024-02-30' }, rules)).toEqual({
      status: 'invalid',
      reason: 'date',
    });
    expect(analyze({ ...base, time: '25:00' }, rules)).toEqual({
      status: 'invalid',
      reason: 'time',
    });
    expect(analyze({ ...base, tz: 'Mars/Base' }, rules)).toEqual({
      status: 'invalid',
      reason: 'tz',
    });
    expect(analyze({ ...base, lon: 200 }, rules)).toEqual({ status: 'invalid', reason: 'lon' });
    expect(analyze({ ...base, date: '1899-06-15' }, rules)).toEqual({ status: 'range' });
  });

  it('asks about a DST gap and resolves it with a pick', () => {
    const gap = { ...base, date: '1986-05-04', time: '02:30', lon: 116.4 };
    const a = analyze(gap, rules);
    expect(a.status).toBe('gap');
    expect(analyze({ ...gap, pick: 1 }, rules).status).toBe('ok');
  });

  it('marks predicted years after 2026', () => {
    const a = analyze({ ...base, date: '2060-06-15', time: '12:00' }, rules);
    if (a.status !== 'ok') throw new Error(a.status);
    expect(a.stability.predicted).toBe(true);
  });

  it('unknown hour: a 立春 day leaves year and month uncertain, an ordinary day does not', () => {
    const lichun = analyze(
      { ...base, date: '2024-02-04', hourKnown: false, lon: 120 },
      { solar: 'civil', rollover: '00' },
    );
    if (lichun.status !== 'ok') throw new Error(lichun.status);
    expect(lichun.uncertain).toEqual(['year', 'month']);
    expect(lichun.events).toEqual([]);
    const plain = analyze(
      { ...base, date: '2024-06-15', hourKnown: false, lon: 120 },
      { solar: 'civil', rollover: '00' },
    );
    if (plain.status !== 'ok') throw new Error(plain.status);
    expect(plain.uncertain).toEqual([]);
    const late = analyze(
      { ...base, date: '2024-06-15', hourKnown: false, lon: 120 },
      { solar: 'civil', rollover: '23' },
    );
    if (late.status !== 'ok') throw new Error(late.status);
    expect(late.uncertain).toEqual(['day']); // a 23:xx birth would belong to the next day
  });
});
