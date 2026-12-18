// 扶抑 in the balanced band: the lean flips at a score of exactly 50, the band is 42 to 58.
import { describe, expect, it } from 'vitest';
import { type FuyiValue, fuyiModule, STRENGTH_BANDS } from '../../src/engine/modules';

const bandOf = (score: number): number => STRENGTH_BANDS.filter((edge) => score > edge).length;

function fuyiAt(score: number): FuyiValue {
  const strength = {
    score,
    band: bandOf(score),
    borderline: false,
    support: 0,
    drain: 0,
    dmElement: 2,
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
});
