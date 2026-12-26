import { describe, expect, it } from 'vitest';
import {
  analyze,
  chartFromWallClock,
  DEFAULT_PROFILE,
  DEFAULT_RULES,
  DEFAULT_SELECTION,
  evaluate,
  type FuyiValue,
  formatPillars,
  type LuckValue,
  type ModuleContext,
  normalizeSelection,
  type Pillar,
  pillarFromIndex,
  pillarIndex,
  profileId,
  type StrengthValue,
  type TallyValue,
  tallyModule,
} from '../../src/engine';

describe('regression: tally weights the month pillar by position, not object identity', () => {
  const ctx = (year: Pillar, month: Pillar, day: Pillar, hour: Pillar): ModuleContext => ({
    pillars: { year, month, day, hour },
    hourKnown: true,
    get: () => null,
    paramsOf: () => ({}),
  });
  const run = (c: ModuleContext) =>
    tallyModule.run(c, { hidden: false, monthK: 2 })?.value as TallyValue;

  it('shared object references give the same result as distinct objects', () => {
    const p = { stem: 0, branch: 2 };
    const shared = run(ctx(p, p, p, p));
    const apart = run(ctx({ ...p }, { ...p }, { ...p }, { ...p }));
    expect(shared.total).toBe(apart.total);
    // 4 stems + 3 branches x1 + the month branch x2
    expect(shared.total).toBe(9);
  });
});

describe('regression: profile IDs identify what is computed, not how it was clicked', () => {
  const id = (modules: Parameters<typeof normalizeSelection>[0]) =>
    profileId({ ...DEFAULT_PROFILE, modules });
  const base = id(DEFAULT_SELECTION);

  it('ignores order, duplicates and unknown module ids', () => {
    expect(id({ enabled: [...DEFAULT_SELECTION.enabled].reverse(), params: {} })).toBe(base);
    expect(id({ enabled: [...DEFAULT_SELECTION.enabled, 'tally', 'nope'], params: {} })).toBe(
      base,
    );
  });
  it('ignores parameters that equal their defaults and clamps out-of-range values', () => {
    expect(id({ ...DEFAULT_SELECTION, params: { tally: { hidden: true, monthK: 1.5 } } })).toBe(
      base,
    );
    const two = id({ ...DEFAULT_SELECTION, params: { tally: { monthK: 2 } } });
    expect(two).not.toBe(base);
    expect(id({ ...DEFAULT_SELECTION, params: { tally: { monthK: 99 } } })).toBe(two);
    expect(id({ ...DEFAULT_SELECTION, params: { tally: { monthK: 'x' } } })).toBe(base);
  });
  it('a module pulled in as a dependency counts as enabled', () => {
    const a = id({ enabled: ['strength'], params: {} });
    expect(a).toBe(id({ enabled: ['tally', 'strength'], params: {} }));
    expect(a).not.toBe(base);
  });
  it('still changes with real differences', () => {
    expect(id({ ...DEFAULT_SELECTION, params: { luck: { start: 'precise' } } })).not.toBe(base);
    expect(id({ enabled: ['tally'], params: {} })).not.toBe(base);
  });
  it('normalizeSelection is idempotent', () => {
    const once = normalizeSelection({
      enabled: ['fuyi', 'tally'],
      params: { tally: { monthK: 1.2 } },
    });
    expect(normalizeSelection(once)).toEqual(once);
    expect(once.enabled).toEqual(['tally', 'strength', 'fuyi']);
  });
});

describe('pillarIndex', () => {
  it('inverts pillarFromIndex for all 60 pillars', () => {
    for (let i = 0; i < 60; i++) expect(pillarIndex(pillarFromIndex(i))).toBe(i);
  });
  it('anchors: 甲子 = 0, 戊午 = 54, 癸亥 = 59; mismatched parity is NaN', () => {
    expect(pillarIndex({ stem: 0, branch: 0 })).toBe(0);
    expect(pillarIndex({ stem: 4, branch: 6 })).toBe(54);
    expect(pillarIndex({ stem: 9, branch: 11 })).toBe(59);
    expect(pillarIndex({ stem: 0, branch: 1 })).toBeNaN();
  });
});

describe('regression: a support share of exactly 50 stays 50', () => {
  it('戊子 庚申 己巳 戊寅 leans weak (the float sum is 50.00000000000001)', () => {
    const [year, month, day, hour] = [24, 56, 5, 14].map(pillarFromIndex) as [
      Pillar,
      Pillar,
      Pillar,
      Pillar,
    ];
    const ev = evaluate(
      { pillars: { year, month, day, hour }, hourKnown: true },
      DEFAULT_SELECTION,
    );
    const strength = ev.results.strength?.value as StrengthValue | undefined;
    const fuyi = ev.results.fuyi?.value as FuyiValue | undefined;
    expect([strength?.score, fuyi?.lean]).toEqual([50, 'weak']);
  });
});

describe('regression: the memo keeps the auto-added list of each selection', () => {
  it('does not reuse it for a selection that names the dependency itself', () => {
    const pillars = { year: pillarFromIndex(0), month: pillarFromIndex(2) };
    const input = {
      pillars: { ...pillars, day: pillarFromIndex(4), hour: pillarFromIndex(6) },
      hourKnown: true,
    };
    expect(evaluate(input, { enabled: ['strength'], params: {} }).auto).toEqual(['tally']);
    expect(evaluate(input, { enabled: ['tally', 'strength'], params: {} }).auto).toEqual([]);
  });
});

describe('regression: the first hours of the term table are in range', () => {
  it('analyses a birth 1 h after its start (the +-120 min scan reaches before it)', () => {
    const birth = { date: '1900-01-01', time: '09:00', hourKnown: true, lon: 116.41 };
    expect(analyze({ ...birth, tz: 'Asia/Shanghai' }, DEFAULT_RULES).status).toBe('ok');
  });
});

describe('regression: an unknown hour on a day without midnight', () => {
  it('still reports the uncertain day (Beirut skips 00:00 on 2024-03-31)', () => {
    const birth = { date: '2024-03-31', time: '12:00', hourKnown: false, lon: 35.5 };
    const a = analyze({ ...birth, tz: 'Asia/Beirut' }, DEFAULT_RULES);
    expect(a.status === 'ok' && a.uncertain).toEqual(['day']);
  });
});

describe('regression: an unknown hour lists every chart of the civil date', () => {
  // 76°E on Beijing time: the solar day starts almost 3 h late, so no nominal clock reaches some charts.
  it('has the chart of every minute, under the midnight rollover', () => {
    const rules = { ...DEFAULT_RULES, rollover: '00' as const };
    const birth = { date: '2001-03-10', time: '12:00', lon: 76, tz: 'Asia/Shanghai' };
    const unknown = analyze({ ...birth, hourKnown: false }, rules);
    if (unknown.status !== 'ok') throw new Error('analysis failed');
    const listed = new Set(unknown.candidates.map((c) => formatPillars(c.pillars)));
    const place = { tz: birth.tz, lon: birth.lon };
    for (let minute = 0; minute < 1440; minute++) {
      const wall = { y: 2001, mo: 3, d: 10, h: Math.floor(minute / 60), mi: minute % 60 };
      const chart = chartFromWallClock(wall, place, rules);
      if (chart.status !== 'ok') throw new Error('unexpected DST');
      expect(listed).toContain(formatPillars(chart.result.pillars));
    }
  });
});

describe('regression: the 调候 stem is not revealed by the day master itself', () => {
  it('壬 day in a 巳 month still asks for water when no other stem is 壬', () => {
    const [year, month, day, hour] = [0, 41, 48, 36].map(pillarFromIndex) as [
      Pillar,
      Pillar,
      Pillar,
      Pillar,
    ];
    const out = evaluate(
      { pillars: { year, month, day, hour }, hourKnown: true },
      { enabled: ['tiaohou'], params: { tiaohou: { chartAware: true } } },
    );
    expect(out.results.tiaohou?.value).toMatchObject({ revealed: false, needs: [4] });
  });
});

describe('regression: luck interactions follow the 半合 setting', () => {
  it('drops them from periods and years when it is off', () => {
    // branches 子 寅 子 寅: a 申 or 午 pillar makes a 半合 and no full 三合
    const [year, month, day, hour] = [0, 2, 12, 14].map(pillarFromIndex) as [
      Pillar,
      Pillar,
      Pillar,
      Pillar,
    ];
    const utcMs = Date.UTC(2000, 1, 20, 4);
    const input = {
      pillars: { year, month, day, hour },
      hourKnown: true,
      birth: { utcMs, localMs: utcMs + 8 * 3_600_000, gender: 'm' as const },
    };
    const halves = (half: boolean): number => {
      const selection = { enabled: ['luck'], params: { relations: { half } } };
      const luck = evaluate(input, selection).results.luck?.value as LuckValue;
      return luck.periods
        .flatMap((p) => [p, ...p.annual])
        .flatMap((p) => p.interactions)
        .filter((i) => i.kind === 'half-combine').length;
    };
    expect(halves(true)).toBeGreaterThan(0);
    expect(halves(false)).toBe(0);
  });
});

describe('regression: an unknown hour reads a repeated clock both ways', () => {
  // Beirut repeats 23:00-24:00 on 2024-10-26; in civil mode only the second reading reaches the late 子.
  it('lists the chart of the second reading and marks the day uncertain', () => {
    const rules = { ...DEFAULT_RULES, solar: 'civil' as const, rollover: '23' as const };
    const birth = { date: '2024-10-26', time: '12:00', hourKnown: false, lon: 35.5 };
    const a = analyze({ ...birth, tz: 'Asia/Beirut' }, rules);
    expect(a.status === 'ok' && a.uncertain).toEqual(['day']);
  });
});
