import type { Analysis } from '../../engine/analysis';
import { solarToLunar } from '../../engine/lunar';
import {
  BREAK,
  HARM,
  type RelationKind,
  SIX_CLASH,
  SIX_COMBINE,
  TRI_COMBINE,
} from '../../engine/modules/relations';
import type { TallyValue } from '../../engine/modules/tally';

/**
 * Pure logic of the family view (child + parents): zodiac, element shares, relations between the
 * zodiac branches. Facts only: no verdicts. Owner: Dev A.
 */

export type Who = 'child' | 'father' | 'mother';
export type Ok = Extract<Analysis, { status: 'ok' }>;

/** The branch (0 子 .. 11 亥) of a lunar year: 4 is 甲子 year. */
export const lunarYearBranch = (year: number): number => (((year - 4) % 12) + 12) % 12;

export interface Zodiac {
  /** By the BaZi year (changes at 立春): the year pillar's branch. */
  lichun: number;
  /** By the lunar year (changes at 春节), the popular reading; null outside the lunar calendar. */
  spring: number | null;
}

/** The two zodiac readings of an analysed birth. They differ between 立春 and 春节 of some years. */
export function zodiacOf(a: Ok): Zodiac {
  const d = new Date(a.localMs);
  const l = solarToLunar({ y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() });
  return { lichun: a.result.pillars.year.branch, spring: l ? lunarYearBranch(l.year) : null };
}

/** Each element's share (percent, 0-100) of the weighted characters of one chart. */
export function sharesOf(t: Pick<TallyValue, 'weighted' | 'total'>): number[] {
  return t.weighted.map((w) => (100 * w) / t.total);
}

/** Shares over several charts pooled: every counted character weighs the same. */
export function pooledShares(ts: readonly Pick<TallyValue, 'weighted' | 'total'>[]): number[] {
  const total = ts.reduce((n, t) => n + t.total, 0);
  return [0, 1, 2, 3, 4].map(
    (e) => (100 * ts.reduce((n, t) => n + (t.weighted[e] ?? 0), 0)) / total,
  );
}

export interface FamilyRelation {
  kind: Extract<RelationKind, 'six-combine' | 'six-clash' | 'harm' | 'break' | 'tri-combine'>;
  who: Who[];
  /** The branches involved, as indices. */
  branches: number[];
  /** Element of a combination (六合, 三合) when it has one. */
  element?: number;
}

const samePair = (x: readonly (number | null)[], a: number, b: number): boolean =>
  (x[0] === a && x[1] === b) || (x[0] === b && x[1] === a);

/**
 * Relations between the zodiac branches of up to three people: 六合, 六冲, 六害 and 六破 for every
 * pair, and 三合 when all three branches form one triad. Tables from engine/modules/relations.
 */
export function branchRelations(
  members: readonly { who: Who; branch: number }[],
): FamilyRelation[] {
  const out: FamilyRelation[] = [];
  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      const [p, q] = [members[i], members[j]];
      if (!p || !q) continue;
      const who = [p.who, q.who];
      const branches = [p.branch, q.branch];
      const six = SIX_COMBINE.find((x) => samePair(x, p.branch, q.branch));
      if (six)
        out.push({
          kind: 'six-combine',
          who,
          branches,
          ...(six[2] === null ? {} : { element: six[2] }),
        });
      if (SIX_CLASH.some((x) => samePair(x, p.branch, q.branch)))
        out.push({ kind: 'six-clash', who, branches });
      if (HARM.some((x) => samePair(x, p.branch, q.branch)))
        out.push({ kind: 'harm', who, branches });
      if (BREAK.some((x) => samePair(x, p.branch, q.branch)))
        out.push({ kind: 'break', who, branches });
    }
  }
  if (members.length === 3) {
    const set = new Set(members.map((m) => m.branch));
    const triad = TRI_COMBINE.find((t) => [t[0], t[1], t[2]].every((b) => set.has(b)));
    if (triad) {
      out.push({
        kind: 'tri-combine',
        who: members.map((m) => m.who),
        branches: members.map((m) => m.branch),
        element: triad[3],
      });
    }
  }
  return out;
}
