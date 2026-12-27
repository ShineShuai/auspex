/**
 * Which name modules run, and how. Kept outside `engine/name/`: a share link carries it, so the
 * start-up code needs it without loading the name engine.
 */
export interface NameSelection {
  enabled: string[];
  /** Weight per module id (0-100); missing = the module's default. */
  weights: Record<string, number>;
  params: Record<string, Record<string, unknown>>;
  /** `cap`: a veto flag limits the total to VETO_CAP. `flag`: vetoes are only reported. */
  veto: 'flag' | 'cap';
}

/** 三才五格 is opt-in: not in the default selection. */
export const DEFAULT_NAME_SELECTION: NameSelection = {
  enabled: ['element-fit', 'yinlv', 'taboo'],
  weights: {},
  params: {},
  veto: 'flag',
};
