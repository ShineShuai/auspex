/** Sexagenary-cycle primitives (干支). Pure functions, no DOM, no I/O. */

export const STEMS = '甲乙丙丁戊己庚辛壬癸';
export const BRANCHES = '子丑寅卯辰巳午未申酉戌亥';

/** Element order: 0 wood, 1 fire, 2 earth, 3 metal, 4 water. */
export const ELEMENTS = ['wood', 'fire', 'earth', 'metal', 'water'] as const;
export type Element = (typeof ELEMENTS)[number];

/** Main-qi element of each branch (子 water, 丑 earth, 寅 wood, ...). */
export const BRANCH_ELEMENT = [4, 2, 0, 0, 2, 1, 1, 2, 3, 3, 2, 4] as const;

export interface Pillar {
  stem: number;
  branch: number;
}

const mod = (n: number, m: number): number => ((n % m) + m) % m;

export const stemChar = (i: number): string => STEMS.charAt(mod(i, 10));
export const branchChar = (i: number): string => BRANCHES.charAt(mod(i, 12));
export const pillarName = (p: Pillar): string => stemChar(p.stem) + branchChar(p.branch);
export const stemElement = (stem: number): number => mod(stem, 10) >> 1;

/** Pillar at sexagenary index `i` (0 = 甲子). */
export function pillarFromIndex(i: number): Pillar {
  const k = mod(i, 60);
  return { stem: k % 10, branch: k % 12 };
}

/**
 * Sexagenary index (0 = 甲子) of a pillar: the inverse of {@link pillarFromIndex}. Solves
 * k = stem (mod 10), k = branch (mod 12); NaN for a stem/branch pair of different parity.
 */
export function pillarIndex(p: Pillar): number {
  const stem = mod(p.stem, 10);
  const diff = mod(p.branch - stem, 12);
  if (diff % 2 !== 0) return Number.NaN;
  return stem + 10 * ((5 * (diff / 2)) % 6);
}

/** Julian Day Number (integer, noon-based) of a proleptic Gregorian date. */
export function jdn(y: number, m: number, d: number): number {
  const a = Math.floor((14 - m) / 12);
  const y2 = y + 4800 - a;
  const m2 = m + 12 * a - 3;
  return (
    d +
    Math.floor((153 * m2 + 2) / 5) +
    365 * y2 +
    Math.floor(y2 / 4) -
    Math.floor(y2 / 100) +
    Math.floor(y2 / 400) -
    32045
  );
}

/** Sexagenary index (0 = 甲子) of the day with the given JDN. Anchor: 2000-01-01 = 戊午. */
export const dayIndex = (jdnValue: number): number => mod(jdnValue + 49, 60);

/** Day pillar of a civil date. Rollover and solar-time rules are applied by callers. */
export const dayPillar = (y: number, m: number, d: number): Pillar =>
  pillarFromIndex(dayIndex(jdn(y, m, d)));

/** Year pillar of a BaZi year (the Gregorian year in which 立春 falls). 1984 = 甲子. */
export const yearPillar = (baziYear: number): Pillar => pillarFromIndex(baziYear - 4);

/** Month branch for month index `m` (0 = 寅 month, starting at 立春). */
export const monthBranch = (m: number): number => mod(m + 2, 12);

/** Month stem by the 五虎遁 rule; `m` as in {@link monthBranch}. */
export const monthStem = (yearStem: number, m: number): number =>
  mod(mod(yearStem, 5) * 2 + 2 + m, 10);

/** Hour branch from local (solar) hours 0 <= h < 24; 23:00-01:00 is 子. */
export const hourBranch = (hours: number): number => mod(Math.floor((hours + 1) / 2), 12);

/** Hour stem by the 五鼠遁 rule. For late 子 (23:00-24:00) pass the NEXT day's stem. */
export const hourStem = (dayStem: number, hourBr: number): number =>
  mod(mod(dayStem, 5) * 2 + hourBr, 10);
