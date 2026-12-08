import { describe, expect, it } from 'vitest';
import {
  DEFAULT_PROFILE,
  DEFAULT_SELECTION,
  type ModuleContext,
  normalizeSelection,
  type Pillar,
  pillarFromIndex,
  pillarIndex,
  profileId,
  type TallyValue,
  tallyModule,
} from '../../src/engine';

describe('regression: tally weights the month pillar by position, not object identity', () => {
  const ctx = (year: Pillar, month: Pillar, day: Pillar, hour: Pillar): ModuleContext => ({
    pillars: { year, month, day, hour },
    hourKnown: true,
    get: () => null,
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
