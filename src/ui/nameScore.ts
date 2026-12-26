import type { MessageKey } from '../i18n';

/**
 * The total as the headline of the result shows it: a whole number, because a tenth of a point is a tie-break
 * (the suggestions are ranked to a tenth), not a measure. A name that is not exactly 100 is never shown as 100;
 * "100" means what the suggestions list as 100.0.
 */
export function headlineScore(total: number): number {
  if (total.toFixed(1) === '100.0') return 100;
  return Math.min(99, Math.round(total));
}

export type ScoreBand = 'veryGood' | 'good' | 'fair' | 'weak';

/** How well the name fits the chart and the settings, in words; the edges are on the unrounded total. */
export function scoreBand(total: number): ScoreBand {
  if (total >= 90) return 'veryGood';
  if (total >= 75) return 'good';
  if (total >= 60) return 'fair';
  return 'weak';
}

export const BAND_KEYS: Record<ScoreBand, MessageKey> = {
  veryGood: 'nameBandVeryGood',
  good: 'nameBandGood',
  fair: 'nameBandFair',
  weak: 'nameBandWeak',
};
