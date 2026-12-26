import type { Pillar } from '../ganzhi';
import { defineModule } from './registry';

export type RelationKind =
  | 'stem-combine'
  | 'stem-clash'
  | 'six-combine'
  | 'six-clash'
  | 'harm'
  | 'break'
  | 'punish'
  | 'self-punish'
  | 'tri-combine'
  | 'half-combine'
  | 'meeting';

export type RelationPillar = 'year' | 'month' | 'day' | 'hour';

export interface RelationMember {
  pillar: RelationPillar;
  part: 'stem' | 'branch';
}

export interface Relation {
  kind: RelationKind;
  members: RelationMember[];
  /** Element the combination would transform to (0 wood .. 4 water); null when none or disputed. */
  element: number | null;
  /** True when every member sits in the same or in neighbouring pillars. */
  adjacent: boolean;
}

export interface RelationsParams {
  /** Also report two-of-three 三合 pairs that contain the strong (旺) branch. */
  half: boolean;
  /** Only keep relations between neighbouring pillars (some schools ignore distant ones). */
  adjacentOnly: boolean;
}

// Stems 0 甲 .. 9 癸; branches 0 子 .. 11 亥; elements 0 wood, 1 fire, 2 earth, 3 metal, 4 water.
/** 天干五合 [a, b, transformed element]. */
export const STEM_COMBINE: readonly (readonly [number, number, number])[] = [
  [0, 5, 2], // 甲己 土
  [1, 6, 3], // 乙庚 金
  [2, 7, 4], // 丙辛 水
  [3, 8, 0], // 丁壬 木
  [4, 9, 1], // 戊癸 火
];
/** 天干相冲: 甲庚 乙辛 丙壬 丁癸 (戊己 have none). */
export const STEM_CLASH: readonly (readonly [number, number])[] = [
  [0, 6],
  [1, 7],
  [2, 8],
  [3, 9],
];
/** 地支六合 [a, b, element]; 午未 is disputed (土 or 日月), so no element. */
export const SIX_COMBINE: readonly (readonly [number, number, number | null])[] = [
  [0, 1, 2], // 子丑 土
  [2, 11, 0], // 寅亥 木
  [3, 10, 1], // 卯戌 火
  [4, 9, 3], // 辰酉 金
  [5, 8, 4], // 巳申 水
  [6, 7, null], // 午未
];
/** 地支六冲: each branch against the one six places away. */
export const SIX_CLASH: readonly (readonly [number, number])[] = [
  [0, 6],
  [1, 7],
  [2, 8],
  [3, 9],
  [4, 10],
  [5, 11],
];
/** 六害 (穿). */
export const HARM: readonly (readonly [number, number])[] = [
  [0, 7], // 子未
  [1, 6], // 丑午
  [2, 5], // 寅巳
  [3, 4], // 卯辰
  [8, 11], // 申亥
  [9, 10], // 酉戌
];
/** 六破. */
export const BREAK: readonly (readonly [number, number])[] = [
  [0, 9], // 子酉
  [1, 4], // 丑辰
  [2, 11], // 寅亥
  [3, 6], // 卯午
  [5, 8], // 巳申
  [7, 10], // 未戌
];
/** 三合 局: [first, strong (旺) branch, last, element]. */
export const TRI_COMBINE: readonly (readonly [number, number, number, number])[] = [
  [8, 0, 4, 4], // 申子辰 水
  [11, 3, 7, 0], // 亥卯未 木
  [2, 6, 10, 1], // 寅午戌 火
  [5, 9, 1, 3], // 巳酉丑 金
];
/** 三会 方: three consecutive branches of a season. */
export const MEETING: readonly (readonly [number, number, number, number])[] = [
  [2, 3, 4, 0], // 寅卯辰 木
  [5, 6, 7, 1], // 巳午未 火
  [8, 9, 10, 3], // 申酉戌 金
  [11, 0, 1, 4], // 亥子丑 水
];
/** 三刑 groups: 寅巳申 (无恩), 丑戌未 (恃势); 子卯 is the pair 无礼. */
export const PUNISH_GROUPS: readonly (readonly [number, number, number])[] = [
  [2, 5, 8],
  [1, 10, 7],
];
export const PUNISH_PAIRS: readonly (readonly [number, number])[] = [[0, 3]];
/** 自刑: a branch that punishes itself when it appears twice. */
export const SELF_PUNISH: readonly number[] = [4, 6, 9, 11];

const KEYS: readonly RelationPillar[] = ['year', 'month', 'day', 'hour'];

/** One pillar for `detectRelations`. `key` names it in the result; its place in the list is its position. */
export interface RelationSlot<K extends string = RelationPillar> {
  key: K;
  stem: number;
  branch: number;
}

/** A relation found by `detectRelations`; `Relation` is the case of the four natal pillars. */
export interface DetectedRelation<K extends string = RelationPillar> {
  kind: RelationKind;
  members: { pillar: K; part: 'stem' | 'branch' }[];
  element: number | null;
  adjacent: boolean;
}

/**
 * The 合冲刑害破 among a list of pillars (the one place that knows the rules). A group (三合 三会 三刑)
 * is reported on the first pillar of the list that has each of its branches, so a pillar that repeats a
 * branch an earlier one has takes no part in the group: to ask what a pillar from outside the chart
 * (a luck or an annual pillar) adds, put it last and keep the relations that name it (`interactionsOf`).
 */
export function detectRelations<K extends string>(
  list: readonly RelationSlot<K>[],
  p: RelationsParams,
): DetectedRelation<K>[] {
  type Slot = RelationSlot<K> & { position: number };
  const slots: Slot[] = list.map((s, position) => ({ ...s, position }));
  const near = (a: Slot, b: Slot): boolean => Math.abs(a.position - b.position) <= 1;
  const out: DetectedRelation<K>[] = [];
  const push = (
    kind: RelationKind,
    at: { slot: Slot; part: 'stem' | 'branch' }[],
    element: number | null,
  ): void => {
    const adjacent = at.every((a, i) => at.every((b, j) => i === j || near(a.slot, b.slot)));
    if (p.adjacentOnly && !adjacent) return;
    out.push({
      kind,
      members: at.map((a) => ({ pillar: a.slot.key, part: a.part })),
      element,
      adjacent,
    });
  };
  const firstWith = (branch: number): Slot | undefined => slots.find((s) => s.branch === branch);
  const completeGroup = PUNISH_GROUPS.map((g) => g.every((b) => firstWith(b) !== undefined));

  for (let i = 0; i < slots.length; i++) {
    for (let j = i + 1; j < slots.length; j++) {
      const a = slots[i];
      const b = slots[j];
      if (!a || !b) continue;
      const sa = { slot: a, part: 'stem' as const };
      const sb = { slot: b, part: 'stem' as const };
      const ba = { slot: a, part: 'branch' as const };
      const bb = { slot: b, part: 'branch' as const };
      const pairHas = (x: number, y: number, u: number, v: number): boolean =>
        (u === x && v === y) || (u === y && v === x);
      for (const [x, y, el] of STEM_COMBINE) {
        if (pairHas(x, y, a.stem, b.stem)) push('stem-combine', [sa, sb], el);
      }
      for (const [x, y] of STEM_CLASH) {
        if (pairHas(x, y, a.stem, b.stem)) push('stem-clash', [sa, sb], null);
      }
      for (const [x, y, el] of SIX_COMBINE) {
        if (pairHas(x, y, a.branch, b.branch)) push('six-combine', [ba, bb], el);
      }
      for (const [x, y] of SIX_CLASH) {
        if (pairHas(x, y, a.branch, b.branch)) push('six-clash', [ba, bb], null);
      }
      for (const [x, y] of HARM)
        if (pairHas(x, y, a.branch, b.branch)) push('harm', [ba, bb], null);
      for (const [x, y] of BREAK) {
        if (pairHas(x, y, a.branch, b.branch)) push('break', [ba, bb], null);
      }
      for (const [x, y] of PUNISH_PAIRS) {
        if (pairHas(x, y, a.branch, b.branch)) push('punish', [ba, bb], null);
      }
      PUNISH_GROUPS.forEach(([x, y, z], g) => {
        // the triple stands for the pairs among its members; a repeated branch outside it keeps its own
        if (completeGroup[g] && firstWith(a.branch) === a && firstWith(b.branch) === b) return;
        for (const [u, v] of [
          [x, y],
          [y, z],
          [x, z],
        ] as const) {
          if (pairHas(u, v, a.branch, b.branch)) push('punish', [ba, bb], null);
        }
      });
      if (a.branch === b.branch && SELF_PUNISH.includes(a.branch)) {
        push('self-punish', [ba, bb], null);
      }
    }
  }
  for (const [x, y, z] of PUNISH_GROUPS) {
    const found = [firstWith(x), firstWith(y), firstWith(z)];
    if (found.every((slot) => slot !== undefined)) {
      push(
        'punish',
        (found as Slot[]).map((slot) => ({ slot, part: 'branch' as const })),
        null,
      );
    }
  }
  for (const [first, strong, last, el] of TRI_COMBINE) {
    const f = firstWith(first);
    const s = firstWith(strong);
    const l = firstWith(last);
    if (f && s && l) {
      push(
        'tri-combine',
        [f, s, l].map((slot) => ({ slot, part: 'branch' as const })),
        el,
      );
    } else if (p.half && s && (f || l)) {
      const other = f ?? l;
      if (other) {
        const ordered = other.branch === first ? [other, s] : [s, other];
        push(
          'half-combine',
          ordered.map((slot) => ({ slot, part: 'branch' as const })),
          el,
        );
      }
    }
  }
  for (const [x, y, z, el] of MEETING) {
    const found = [firstWith(x), firstWith(y), firstWith(z)];
    if (found.every((s) => s !== undefined)) {
      push(
        'meeting',
        (found as Slot[]).map((slot) => ({ slot, part: 'branch' as const })),
        el,
      );
    }
  }
  return out;
}

/** 合冲刑害破 among the pillars. 合化 (transformation) is shown as an element but never applied. */
export const relationsModule = defineModule<RelationsParams, Relation[]>({
  id: 'relations',
  deps: [],
  params: {
    half: { type: 'boolean', default: true },
    adjacentOnly: { type: 'boolean', default: false },
  },
  run(ctx, p) {
    const list: Pillar[] = ctx.hourKnown
      ? [ctx.pillars.year, ctx.pillars.month, ctx.pillars.day, ctx.pillars.hour]
      : [ctx.pillars.year, ctx.pillars.month, ctx.pillars.day];
    const out: Relation[] = detectRelations(
      list.map((pillar, position) => ({
        key: KEYS[position] ?? 'year',
        stem: pillar.stem,
        branch: pillar.branch,
      })),
      p,
    );
    return {
      value: out,
      trace: [
        {
          id: 'relations',
          rule: 'relations-tables',
          in: { half: p.half, adjacentOnly: p.adjacentOnly, pillars: list.length },
          out: { count: out.length, kinds: [...new Set(out.map((r) => r.kind))] },
        },
      ],
    };
  },
});
