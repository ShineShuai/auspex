// A frozen copy of `interactionsOf` as it was before it became a filter over `detectRelations`.
// It has its own loops for the rules, so it is an independent check that the refactor changed nothing:
// the new function must give the same relations, in the same order, for every combination of branches
// and of stems, and for random charts. The tables (STEM_COMBINE ...) are shared on purpose: a change of
// a table is a change of the rules and must show in luck as in the chart. Delete this file when you
// trust `detectRelations` (the hand-worked cases in `luck.test.ts` stay).
import { describe, expect, it } from 'vitest';
import { type Pillar, pillarFromIndex } from '../../src/engine/ganzhi';
import { type Interaction, interactionsOf } from '../../src/engine/modules/luck';
import {
  BREAK,
  HARM,
  MEETING,
  PUNISH_GROUPS,
  PUNISH_PAIRS,
  type RelationKind,
  type RelationPillar,
  SELF_PUNISH,
  SIX_CLASH,
  SIX_COMBINE,
  STEM_CLASH,
  STEM_COMBINE,
  TRI_COMBINE,
} from '../../src/engine/modules/relations';

const NATAL_KEYS: readonly RelationPillar[] = ['year', 'month', 'day', 'hour'];
const pairIs = (x: number, y: number, u: number, v: number): boolean =>
  (u === x && v === y) || (u === y && v === x);

function frozenInteractionsOf(x: Pillar, natal: readonly Pillar[], half = true): Interaction[] {
  const slots = natal.map((p, i) => ({
    key: NATAL_KEYS[i] ?? 'year',
    stem: p.stem,
    branch: p.branch,
  }));
  const out: Interaction[] = [];
  const add = (
    kind: RelationKind,
    rel: { pillar: RelationPillar; part: 'stem' | 'branch' }[],
    element: number | null,
  ) => out.push({ kind, with: rel, element });
  const natalHas = (b: number) => slots.some((s) => s.branch === b);
  const firstNatal = (b: number) => slots.find((s) => s.branch === b);
  const inAll = (b: number) => b === x.branch || natalHas(b);
  const completeIn = (g: readonly number[]) => g.every(inAll);

  for (const s of slots) {
    const st = [{ pillar: s.key, part: 'stem' as const }];
    const br = [{ pillar: s.key, part: 'branch' as const }];
    for (const [a, b, el] of STEM_COMBINE)
      if (pairIs(a, b, x.stem, s.stem)) add('stem-combine', st, el);
    for (const [a, b] of STEM_CLASH) if (pairIs(a, b, x.stem, s.stem)) add('stem-clash', st, null);
    for (const [a, b, el] of SIX_COMBINE)
      if (pairIs(a, b, x.branch, s.branch)) add('six-combine', br, el);
    for (const [a, b] of SIX_CLASH)
      if (pairIs(a, b, x.branch, s.branch)) add('six-clash', br, null);
    for (const [a, b] of HARM) if (pairIs(a, b, x.branch, s.branch)) add('harm', br, null);
    for (const [a, b] of BREAK) if (pairIs(a, b, x.branch, s.branch)) add('break', br, null);
    for (const [a, b] of PUNISH_PAIRS)
      if (pairIs(a, b, x.branch, s.branch)) add('punish', br, null);
    for (const g of PUNISH_GROUPS) {
      // the triple holds the first pillar of each branch: it alone stands for the pairs among those
      if (completeIn(g) && !natalHas(x.branch) && firstNatal(s.branch) === s) continue;
      for (const [u, v] of [
        [g[0], g[1]],
        [g[1], g[2]],
        [g[0], g[2]],
      ] as const) {
        if (pairIs(u, v, x.branch, s.branch)) add('punish', br, null);
      }
    }
    if (x.branch === s.branch && SELF_PUNISH.includes(x.branch)) add('self-punish', br, null);
  }

  // Groups: only those that this pillar completes (its branch is new to the natal chart).
  const others = (g: readonly number[]) =>
    g
      .filter((b) => b !== x.branch)
      .flatMap((b) => {
        const s = firstNatal(b);
        return s ? [{ pillar: s.key, part: 'branch' as const }] : [];
      });
  if (!natalHas(x.branch)) {
    for (const g of PUNISH_GROUPS) {
      if (g.includes(x.branch) && completeIn(g)) add('punish', others(g), null);
    }
    for (const [first, strong, last, el] of TRI_COMBINE) {
      const g = [first, strong, last];
      if (!g.includes(x.branch)) continue;
      if (completeIn(g)) {
        add('tri-combine', others(g), el);
      } else if (half) {
        // 半合: the strong (旺) branch with one of the other two; one of the pair is the new pillar
        const end = natalHas(first) ? first : natalHas(last) ? last : -1;
        if (x.branch === strong && end >= 0) add('half-combine', others([end, strong]), el);
        else if (x.branch !== strong && natalHas(strong))
          add('half-combine', others([x.branch, strong]), el);
      }
    }
    for (const [a, b, c, el] of MEETING) {
      const g = [a, b, c];
      if (g.includes(x.branch) && completeIn(g)) add('meeting', others(g), el);
    }
  }
  return out;
}

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);

/** The first case where the two implementations differ, or null (a cheap check for many cases). */
function firstDifference(
  cases: Iterable<{ x: Pillar; natal: Pillar[]; half: boolean }>,
): string | null {
  for (const { x, natal, half } of cases) {
    const mine = JSON.stringify(interactionsOf(x, natal, half));
    const frozen = JSON.stringify(frozenInteractionsOf(x, natal, half));
    if (mine !== frozen) {
      return `${JSON.stringify({ x, natal, half })}\n  new:    ${mine}\n  frozen: ${frozen}`;
    }
  }
  return null;
}

function* branchCases(size: number, step: number) {
  for (let code = 0; code < 12 ** size; code += step) {
    const natal: Pillar[] = range(size).map((k) => ({
      stem: 0,
      branch: Math.floor(code / 12 ** k) % 12,
    }));
    for (let b = 0; b < 12; b++) {
      for (const half of [true, false]) yield { x: { stem: 0, branch: b }, natal, half };
    }
  }
}

function* stemCases(step: number) {
  for (let code = 0; code < 10 ** 4; code += step) {
    // branches 子 午 午 午: the stems are the only thing that varies
    const natal: Pillar[] = range(4).map((k) => ({
      stem: Math.floor(code / 10 ** k) % 10,
      branch: k === 0 ? 0 : 6,
    }));
    for (let s = 0; s < 10; s++) yield { x: { stem: s, branch: 0 }, natal, half: true };
  }
}

describe('interactionsOf after the refactor equals the frozen implementation', () => {
  // Every third or seventh chart, not every one: a relation involves two or three stems or branches, and each such
  // pattern (a pair of stems, three branches of a season) still occurs in dozens of the charts that are left.
  it('for every third combination of branches of a chart of three pillars and a pillar from outside', () => {
    expect(firstDifference(branchCases(3, 3))).toBeNull(); // 576 charts x 12 x 2
  });

  it('for every seventh combination of branches of a chart of four pillars', () => {
    expect(firstDifference(branchCases(4, 7))).toBeNull(); // 2,963 charts x 12 x 2
  });

  it('for every seventh combination of stems of a chart of four pillars', () => {
    expect(firstDifference(stemCases(7))).toBeNull(); // 1,429 charts x 10
  });

  it('for 20,000 random charts of the 60 pillars', () => {
    const rand = mulberry32(2026);
    const jiazi = () => pillarFromIndex(Math.floor(rand() * 60));
    function* cases() {
      for (let n = 0; n < 20_000; n++) {
        yield { x: jiazi(), natal: range(3 + (n % 2)).map(jiazi), half: n % 3 !== 0 };
      }
    }
    expect(firstDifference(cases())).toBeNull();
  }, 20_000);
});
