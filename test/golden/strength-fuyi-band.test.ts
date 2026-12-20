// 扶抑 in the balanced band: the lean flips at a score of exactly 50, the band is 42 to 58.
import { describe, expect, it } from 'vitest';
import { evaluate } from '../../src/engine';
import { type FuyiValue, fuyiModule, STRENGTH_BANDS } from '../../src/engine/modules';

const bandOf = (score: number, edges: readonly number[] = STRENGTH_BANDS): number =>
  edges.filter((edge) => score > edge).length;

function fuyiAt(
  score: number,
  edges: [number, number, number, number] = [...STRENGTH_BANDS],
): FuyiValue {
  const strength = {
    score,
    band: bandOf(score, edges),
    borderline: false,
    support: 0,
    drain: 0,
    dmElement: 2,
    edges,
    window: 3,
  };
  const ctx = { get: (id: string) => (id === 'strength' ? strength : undefined) };
  const out = fuyiModule.run(ctx as never, {});
  if (!out) throw new Error('no value');
  return out.value as FuyiValue;
}

describe('fuyi in the balanced band', () => {
  it.each([
    [49.9, 'weak', true],
    [50, 'weak', true], // a tie goes to weak: `score > 50` is strong
    [50.1, 'strong', true],
    [42.5, 'weak', true],
    [57.9, 'strong', true],
    [41, 'weak', false],
    [60, 'strong', false],
  ])('score %s is read as %s (balanced: %s)', (score, lean, balanced) => {
    const f = fuyiAt(score);
    expect(f.lean).toBe(lean);
    expect(f.balanced).toBe(balanced);
    expect(f.score).toBe(score);
  });

  it('offers the other reading with the two lists swapped', () => {
    for (const score of [30, 49, 50, 51, 70]) {
      const f = fuyiAt(score);
      expect(f.other.useful).toEqual(f.avoid);
      expect(f.other.avoid).toEqual(f.useful);
    }
  });

  it('puts the same lists in the other reading that the opposite lean has', () => {
    expect(fuyiAt(50).other).toEqual({ useful: fuyiAt(51).useful, avoid: fuyiAt(51).avoid });
    expect(fuyiAt(51).other).toEqual({ useful: fuyiAt(50).useful, avoid: fuyiAt(50).avoid });
  });

  it("carries the balanced band that was used: the user's weakBelow and strongAbove", () => {
    expect(fuyiAt(50).band).toEqual([42, 58]);
    expect(fuyiAt(50, [20, 47, 52, 90]).band).toEqual([47, 52]);
  });

  it("reads the balanced band by the user's edges, not by 42 and 58", () => {
    const mine: [number, number, number, number] = [20, 47, 52, 90];
    // 44 is balanced by default and weak by these edges; 55 is the other way round.
    expect(fuyiAt(44).balanced).toBe(true);
    expect(fuyiAt(44, mine).balanced).toBe(false);
    expect(fuyiAt(55).balanced).toBe(true);
    expect(fuyiAt(55, mine).balanced).toBe(false);
    expect(fuyiAt(49.5, mine).balanced).toBe(true);
    // the lean still flips at exactly 50, whatever the band
    expect(fuyiAt(49.9, mine).lean).toBe('weak');
    expect(fuyiAt(50.1, mine).lean).toBe('strong');
  });
});

describe("fuyi through the engine, with the user's strength edges", () => {
  // 甲子 丙寅 戊辰 壬戌 with the month counted once: strength 46.25.
  const chart = {
    hourKnown: true,
    pillars: {
      year: { stem: 0, branch: 0 },
      month: { stem: 2, branch: 2 },
      day: { stem: 4, branch: 4 },
      hour: { stem: 8, branch: 10 },
    },
  };
  const run = (strength: Record<string, number>): FuyiValue => {
    const r = evaluate(chart, {
      enabled: ['fuyi'],
      params: { tally: { monthK: 1 }, strength },
    });
    return r.results.fuyi?.value as FuyiValue;
  };

  it("reports the balanced band of the user's edges and reads the chart by them", () => {
    const byDefault = run({});
    expect(byDefault.score).toBeCloseTo(46.25, 9);
    expect(byDefault.band).toEqual([42, 58]);
    expect(byDefault.balanced).toBe(true);
    const mine = run({ weakBelow: 50, strongAbove: 55 }); // 46.25 is weak, not balanced, by these edges
    expect(mine.band).toEqual([50, 55]);
    expect(mine.balanced).toBe(false);
    expect(mine.lean).toBe('weak');
    expect(run({ weakBelow: 40, strongAbove: 64 }).balanced).toBe(true);
  });
});
