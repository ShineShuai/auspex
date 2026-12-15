import type { Pillar } from '../../engine/ganzhi';
import type { Interaction } from '../../engine/modules';
import { interactionsOf } from '../../engine/modules/luck';
import type { PillarKey } from '../../engine/sensitivity';
import { tenGodIndex } from '../../engine/stems';

/**
 * Pure logic of the partner view (合婚): two charts side by side. Facts only: relations between the two
 * charts' pillars, the day masters as ten gods of each other, the element shares and what each is
 * missing. No score and no verdict. Owner: Dev A.
 */

/** A chart as the view needs it: four pillars and whether the hour is known. */
export interface PartnerChart {
  pillars: Record<PillarKey, Pillar>;
  hourKnown: boolean;
}

const KEYS: readonly PillarKey[] = ['year', 'month', 'day', 'hour'];

/** The pillars that count, in the order year, month, day, hour (the hour only when known). */
export const natalOf = (c: PartnerChart): Pillar[] =>
  (c.hourKnown ? KEYS : KEYS.slice(0, 3)).map((k) => c.pillars[k]);

export interface CrossRelation {
  /** The partner's pillar; the relations list the pillars of the chart it meets (`Interaction.with`). */
  slot: PillarKey;
  interactions: Interaction[];
}

/**
 * Every pillar of `other` against the pillars of `self`: 五合 and 相冲 of stems, 六合 六冲 六害 六破 刑 of
 * branches, and the triads that the pillar completes with two of `self`'s branches: the rules of the luck
 * and annual pillars (`interactionsOf`), with `self` as the chart. A pair relation is symmetric, so it is
 * listed once, under the pillar of `other`. Pillars without a relation are left out.
 */
export function crossRelations(
  self: PartnerChart,
  other: PartnerChart,
  half = true,
): CrossRelation[] {
  const natal = natalOf(self);
  const out: CrossRelation[] = [];
  for (const slot of other.hourKnown ? KEYS : KEYS.slice(0, 3)) {
    const interactions = interactionsOf(other.pillars[slot], natal, half);
    if (interactions.length > 0) out.push({ slot, interactions });
  }
  return out;
}

/** The relations between the two day branches (the spouse palace, 夫妻宫) among the cross relations. */
export function spousePalace(rels: readonly CrossRelation[]): Interaction[] {
  const day = rels.find((r) => r.slot === 'day');
  const pairKinds = ['six-combine', 'six-clash', 'harm', 'break', 'punish', 'self-punish'];
  return (day?.interactions ?? []).filter(
    (i) =>
      pairKinds.includes(i.kind) &&
      i.with.length === 1 &&
      i.with[0]?.pillar === 'day' &&
      i.with[0].part === 'branch',
  );
}

/** Ten-god indices (into `TEN_GODS`): the other's day master seen from this one, and the reverse. */
export function dayMasterGods(
  self: PartnerChart,
  other: PartnerChart,
): { otherSeenBySelf: number; selfSeenByOther: number } {
  const a = self.pillars.day.stem;
  const b = other.pillars.day.stem;
  return { otherSeenBySelf: tenGodIndex(a, b), selfSeenByOther: tenGodIndex(b, a) };
}

/** Elements (0 wood .. 4 water) with no weight at all in a chart. */
export const missingElements = (shares: readonly number[]): number[] =>
  shares.flatMap((s, e) => (s === 0 ? [e] : []));
