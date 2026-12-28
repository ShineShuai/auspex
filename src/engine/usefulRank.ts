/**
 * Which 扶抑 element to use first. The common 子平 rule: the ten-god group that weighs most against
 * the balance decides, and a group the chart lacks passes the turn to the next. It orders what the
 * fuyi module already names and changes no score.
 */
import { stemElement } from './ganzhi';

/** By how an element stands to the day master's: index = (element - day master + 5) % 5. */
export const GOD_GROUPS = ['peer', 'output', 'wealth', 'officer', 'resource'] as const;
export type GodGroup = (typeof GOD_GROUPS)[number];

export interface UsefulRank {
  /** The group that weighs most against the balance. */
  cause: GodGroup;
  /** The useful groups and their elements, in order of use; `present`: the chart has it. */
  order: { group: GodGroup; element: number; present: boolean }[];
}

const CAUSES: Record<'weak' | 'strong', GodGroup[]> = {
  weak: ['officer', 'output', 'wealth'], // ties: the earlier one
  strong: ['resource', 'peer'],
};

const ORDER: Record<GodGroup, GodGroup[]> = {
  officer: ['resource', 'peer'], // 印 turns 官杀 into support
  output: ['resource', 'peer'], // 印 restrains 食伤
  wealth: ['peer', 'resource'], // 比劫 takes on 财
  resource: ['wealth', 'output', 'officer'], // 财 breaks 印
  peer: ['officer', 'output', 'wealth'], // 官杀 restrains 比劫
};

export function rankUseful(
  dayStem: number,
  lean: 'weak' | 'strong',
  weighted: readonly number[],
): UsefulRank {
  const elementOf = (g: GodGroup) => (stemElement(dayStem) + GOD_GROUPS.indexOf(g)) % 5;
  // the day master's own unit is not something that weighs on it
  const weigh = (g: GodGroup) => (weighted[elementOf(g)] ?? 0) - (g === 'peer' ? 1 : 0);
  const cause = CAUSES[lean].reduce((a, b) => (weigh(b) > weigh(a) ? b : a));
  // the rule reads "if the chart has none, take the next", so say which it has
  const order = ORDER[cause].map((group) => ({
    group,
    element: elementOf(group),
    present: weigh(group) > 1e-9,
  }));
  return { cause, order };
}
