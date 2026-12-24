import numerology from '../../../../data/numerology81.json';
import { defineScoreModule } from '../registry';
import { step } from '../step';
import type { Flag, NameChar } from '../types';

/** How 四 to 十 count: by their value (the school's rule) or by the strokes they are written with. */
export type NumeralCount = 'value' | 'written';

export interface WugeParams {
  /** Also grade the 三才 (heaven-person-earth element triple). */
  sancai: boolean;
  numerals: NumeralCount;
}

export interface Grids {
  tian: number;
  ren: number;
  di: number;
  wai: number;
  zong: number;
}

/**
 * 五格 from Kangxi strokes (Kumasaki 1928): one or two surname characters, one or two given
 * characters. The virtual 1 stands in for a missing half.
 */
export function grids(surname: readonly number[], given: readonly number[]): Grids | null {
  const [s1, s2] = surname;
  const [g1, g2] = given;
  if (s1 === undefined || g1 === undefined || surname.length > 2 || given.length > 2) return null;
  const compound = s2 !== undefined;
  const sTotal = compound ? s1 + s2 : s1;
  const tian = compound ? s1 + s2 : s1 + 1;
  const ren = (compound ? s2 : s1) + g1;
  const di = g2 === undefined ? g1 + 1 : g1 + g2;
  const zong = sTotal + g1 + (g2 ?? 0);
  const wai = compound ? (g2 === undefined ? s1 + 1 : s1 + g2) : g2 === undefined ? 2 : g2 + 1;
  return { tian, ren, di, wai, zong };
}

/** Grades are defined for 1-81; larger numbers reduce by 80. */
export const reduceNumber = (n: number): number => (n > 81 ? n - 80 : n);

/** Element by last digit: 1,2 wood; 3,4 fire; 5,6 earth; 7,8 metal; 9,0 water. */
export const numberElement = (n: number): number =>
  n % 10 === 0 ? 4 : Math.floor(((n % 10) - 1) / 2);

const ELEMENT_CHAR = ['木', '火', '土', '金', '水'] as const;
const POINTS: Record<string, number> = { 大吉: 100, 吉: 85, 半吉: 60, 凶: 30, 大凶: 0 };
// 天格 is fixed by the surname and carries no verdict; 人格 matters most.
const GRID_WEIGHT = { ren: 0.4, di: 0.25, zong: 0.25, wai: 0.1 } as const;
const SANCAI_SHARE = 0.2;

/** Naming schools count a numeral by its value, not by its strokes; 一二三 agree anyway. */
const NUMERALS: Readonly<Record<string, number>> = {
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
  十: 10,
};

/** Do the two ways of counting differ for this name? */
export const hasNumeral = (name: string): boolean => Array.from(name).some((ch) => ch in NUMERALS);

/** The strokes 五格 counts for a character: Kangxi strokes, or a numeral's value; 0 when unknown. */
export const wugeStrokes = (
  { ch, record }: NameChar,
  numerals: NumeralCount = 'value',
): number => {
  if (!record) return 0;
  return (numerals === 'value' ? NUMERALS[ch] : undefined) ?? record.kangxi;
};

/**
 * 三才五格 (opt-in; off by default). The system is modern and Japanese in origin (熊﨑健翁, 1929). The
 * grades (data/numerology81.json, `reviewed: false`) are compared with other published tables in
 * data/numerology81-crosscheck.json: schools differ, most of all on 三才.
 */
export const wugeModule = defineScoreModule<WugeParams>({
  id: 'wuge',
  needs: ['chars'],
  defaultWeight: 10,
  params: {
    sancai: { type: 'boolean', default: true },
    numerals: { type: 'enum', options: ['value', 'written'], default: 'value' },
  },
  traits: (c, _ctx, p) => ({ own: String(wugeStrokes(c, p.numerals)) }),
  score(ctx, p) {
    const strokes = (role: 'surname' | 'given') =>
      ctx.chars.filter((c) => c.role === role).map((c) => wugeStrokes(c, p.numerals));
    const g = grids(strokes('surname'), strokes('given'));
    if (!g || [...strokes('surname'), ...strokes('given')].some((n) => n <= 0)) return null;
    const grade = (n: number): string => numerology.shuli[reduceNumber(n) - 1] ?? '半吉';
    const flags: Flag[] = [];
    for (const c of ctx.chars) {
      const n = wugeStrokes(c, p.numerals);
      if (c.record && n !== c.record.kangxi) {
        flags.push({ id: 'numeral-value', severity: 'info', data: { ch: c.ch, n } });
      }
    }
    for (const key of ['ren', 'di', 'zong', 'wai'] as const) {
      if (numerology.unverified.includes(reduceNumber(g[key]))) {
        flags.push({
          id: 'numerology-unverified',
          severity: 'info',
          data: { grid: key, n: g[key] },
        });
      }
    }
    const parts: { id: string; score: number }[] = (['ren', 'di', 'zong', 'wai'] as const).map(
      (key) => ({
        id: key,
        score: POINTS[grade(g[key])] ?? 0,
      }),
    );
    const gridScore = parts.reduce(
      (a, x) => a + x.score * GRID_WEIGHT[x.id as keyof typeof GRID_WEIGHT],
      0,
    );
    let score = gridScore;
    let combo: string | null = null;
    if (p.sancai) {
      combo = [g.tian, g.ren, g.di]
        .map((n) => ELEMENT_CHAR[numberElement(reduceNumber(n))])
        .join('');
      const sancaiScore = POINTS[(numerology.sancai as Record<string, string>)[combo] ?? ''] ?? 0;
      parts.push({ id: 'sancai', score: sancaiScore });
      score = (1 - SANCAI_SHARE) * gridScore + SANCAI_SHARE * sancaiScore;
    }
    return {
      score,
      parts,
      flags,
      trace: [
        step(
          'name.wuge',
          'wuge-kumasaki',
          { surname: strokes('surname'), given: strokes('given'), sancai: p.sancai },
          {
            ...g,
            grades: { ren: grade(g.ren), di: grade(g.di), zong: grade(g.zong), wai: grade(g.wai) },
            sancai: combo,
            score,
          },
        ),
      ],
    };
  },
});
