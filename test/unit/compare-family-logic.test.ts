import { Solar } from 'lunar-typescript';
import { describe, expect, it } from 'vitest';
import { analyze } from '../../src/engine/analysis';
import {
  branchRelations,
  lunarYearBranch,
  type Ok,
  pooledShares,
  sharesOf,
  zodiacOf,
} from '../../src/ui/components/CompareFamilyLogic';

// Logic of the family view. Oracles: lunar-typescript's own zodiac (lunar year and 立春 year) and
// hand-worked arithmetic. Owner: Dev A.
const analysed = (date: string): Ok => {
  const a = analyze(
    // a fixed UTC+8 zone: Asia/Shanghai had wartime DST in 1940-45, which would move 立春 by an hour
    { date, time: '12:00', hourKnown: true, lon: 120, tz: 'Etc/GMT-8' },
    { solar: 'civil', rollover: '23' },
  );
  if (a.status !== 'ok') throw new Error(`${date}: ${a.status}`);
  return a;
};
const ANIMAL = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];

describe('zodiac: by 立春 and by 春节', () => {
  it('lunarYearBranch: 4 is 甲子 (鼠); 2024 is 龙', () => {
    expect(lunarYearBranch(4)).toBe(0);
    expect(lunarYearBranch(1984)).toBe(0);
    expect(lunarYearBranch(2024)).toBe(4);
    expect(lunarYearBranch(1900)).toBe(0);
  });

  it('born between 立春 (Feb 4) and 春节 (Feb 10) of 2024 the two readings differ: 龙 by BaZi, 兔 by the lunar year', () => {
    const z = zodiacOf(analysed('2024-02-06'));
    expect(ANIMAL[z.lichun]).toBe('龙');
    expect(ANIMAL[z.spring ?? -1]).toBe('兔');
  });

  it('born in January before both boundaries they agree; after both they agree', () => {
    const jan = zodiacOf(analysed('2024-01-15'));
    expect([ANIMAL[jan.lichun], ANIMAL[jan.spring ?? -1]]).toEqual(['兔', '兔']);
    const summer = zodiacOf(analysed('2024-06-15'));
    expect([ANIMAL[summer.lichun], ANIMAL[summer.spring ?? -1]]).toEqual(['龙', '龙']);
  });

  it('agrees with lunar-typescript on 1,500 days of 1930-2090 (both readings)', () => {
    let n = 0;
    let differing = 0;
    for (
      let t = Date.UTC(1930, 0, 1);
      t < Date.UTC(2090, 0, 1);
      t += 37 * 86_400_000 + 3_600_000
    ) {
      const d = new Date(t);
      const [y, m, day] = [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()];
      const text = `${y}-${String(m).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const z = zodiacOf(analysed(text));
      const l = Solar.fromYmdHms(y, m, day, 12, 0, 0).getLunar(); // same 12:00 as the chart
      expect(ANIMAL[z.spring ?? -1], `${text} 春节`).toBe(l.getYearShengXiao());
      expect(ANIMAL[z.lichun], `${text} 立春`).toBe(l.getYearShengXiaoExact());
      if (z.lichun !== z.spring) differing++;
      n++;
    }
    expect(n).toBeGreaterThan(1500);
    expect(differing).toBeGreaterThan(0); // the readings do differ for some births
  });
});

describe('element shares', () => {
  it('shares are percentages of the weighted characters', () => {
    expect(sharesOf({ weighted: [2, 1, 1, 0, 4], total: 8 })).toEqual([25, 12.5, 12.5, 0, 50]);
  });

  it('pooling counts every character equally (a six-character chart weighs less than an eight-character one)', () => {
    const eight = { weighted: [2, 2, 2, 1, 1], total: 8 };
    const six = { weighted: [3, 0, 0, 3, 0], total: 6 };
    const p = pooledShares([eight, six]);
    expect(p[0]).toBeCloseTo((100 * 5) / 14, 9);
    expect(p[1]).toBeCloseTo((100 * 2) / 14, 9);
    expect(p[3]).toBeCloseTo((100 * 4) / 14, 9);
    expect(p.reduce((a, b) => a + b, 0)).toBeCloseTo(100, 9);
  });
});

describe('relations between the zodiac branches', () => {
  const m = (who: 'child' | 'father' | 'mother', branch: number) => ({ who, branch });
  const kinds = (r: ReturnType<typeof branchRelations>) =>
    r.map((x) => `${x.kind}:${x.who.join('-')}`).sort();

  it('pairs: 子丑 六合 (土), 子午 六冲, 子未 六害, 子酉 六破; 午未 六合 has no element', () => {
    const r = branchRelations([m('child', 0), m('father', 1)]);
    expect(r).toEqual([
      { kind: 'six-combine', who: ['child', 'father'], branches: [0, 1], element: 2 },
    ]);
    expect(kinds(branchRelations([m('child', 0), m('mother', 6)]))).toEqual([
      'six-clash:child-mother',
    ]);
    expect(kinds(branchRelations([m('child', 0), m('mother', 7)]))).toEqual(['harm:child-mother']);
    expect(kinds(branchRelations([m('father', 0), m('mother', 9)]))).toEqual([
      'break:father-mother',
    ]);
    const noon = branchRelations([m('child', 6), m('father', 7)]);
    expect(noon[0]?.kind).toBe('six-combine');
    expect(noon[0]?.element).toBeUndefined();
  });

  it('one pair can carry two relations (巳申 is both 六合 and 六破)', () => {
    expect(kinds(branchRelations([m('child', 5), m('father', 8)]))).toEqual([
      'break:child-father',
      'six-combine:child-father',
    ]);
  });

  it('三合 needs all three: 申 子 辰 is water; 申 子 alone has no relation in the pair tables', () => {
    const tri = branchRelations([m('child', 4), m('father', 8), m('mother', 0)]);
    expect(tri.filter((x) => x.kind === 'tri-combine')).toEqual([
      { kind: 'tri-combine', who: ['child', 'father', 'mother'], branches: [4, 8, 0], element: 4 },
    ]);
    expect(branchRelations([m('child', 8), m('father', 0)])).toEqual([]);
  });

  it('the same animal and unrelated branches give nothing', () => {
    expect(branchRelations([m('child', 3), m('father', 3)])).toEqual([]);
    expect(branchRelations([m('child', 0), m('father', 4), m('mother', 2)])).toEqual([]); // 子 辰 寅
  });

  it('a single person has no relations', () => {
    expect(branchRelations([m('child', 0)])).toEqual([]);
    expect(branchRelations([])).toEqual([]);
  });
});
