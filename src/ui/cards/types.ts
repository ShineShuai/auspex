import type { ComponentChild } from 'preact';
import type { Analysis } from '../../engine/analysis';
import type { EvalResult } from '../../engine/modules';

export type AnalysisOk = Extract<Analysis, { status: 'ok' }>;

/** What a result card gets. Frozen contract: additive changes only, announced in docs/PROTOCOL.md (section 3). */
export interface CardContext {
  a: AnalysisOk;
  /** Module evaluation under the current selection. */
  ev: EvalResult | null;
  /** A module's value, or null when it is off or unavailable. */
  val: <R>(id: string) => R | null;
}

/**
 * A card on the chart page. Add one file `cards/<name>.tsx` that exports `card`; it is discovered
 * automatically (no shared file to edit).
 */
export interface CardDef {
  /** Unique id. */
  id: string;
  /** Position on the page, lower first. Existing cards use 10, 20, ...: pick a number in a gap. */
  order: number;
  /** Return null to show nothing. */
  render: (c: CardContext) => ComponentChild;
}
