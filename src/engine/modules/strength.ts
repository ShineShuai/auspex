import { stemElement } from '../ganzhi';
import { defineModule } from './registry';
import type { TallyValue } from './tally';

/**
 * The default band edges (score 0-100) and borderline window. Conventions v1; provisional until calibrated.
 * They are the defaults of the module's parameters: the values in use are in `StrengthValue`.
 */
export const STRENGTH_BANDS = [25, 42, 58, 75] as const;
export const BORDERLINE = 3;

/**
 * The user's band edges. Each has a range of its own and the ranges do not overlap, so the edges are always in
 * order, whatever a link says: veryWeakBelow <= 35 < weakBelow <= 50 <= strongAbove < 65 <= veryStrongAbove.
 * A score of exactly 50 is therefore always in the balanced band (or on its edge).
 */
export interface StrengthParams {
  /** Up to this score: very weak. */
  veryWeakBelow: number;
  /** Up to this score: weak. */
  weakBelow: number;
  /** Above this score: strong. */
  strongAbove: number;
  /** Above this score: very strong. */
  veryStrongAbove: number;
  /** A score this close to an edge is called borderline. */
  borderline: number;
}

export interface StrengthValue {
  /** 100 * support / (support + drain). */
  score: number;
  /** 0 very weak, 1 weak, 2 balanced, 3 strong, 4 very strong. */
  band: number;
  borderline: boolean;
  support: number;
  drain: number;
  dmElement: number;
  /** The four edges between the five bands that were used (the parameters, in order). */
  edges: [number, number, number, number];
  /** The borderline window that was used. */
  window: number;
}

export const strengthModule = defineModule<StrengthParams, StrengthValue>({
  id: 'strength',
  deps: ['tally'],
  params: {
    veryWeakBelow: { type: 'number', min: 5, max: 35, step: 1, default: STRENGTH_BANDS[0] },
    weakBelow: { type: 'number', min: 36, max: 50, step: 1, default: STRENGTH_BANDS[1] },
    strongAbove: { type: 'number', min: 50, max: 64, step: 1, default: STRENGTH_BANDS[2] },
    veryStrongAbove: { type: 'number', min: 65, max: 95, step: 1, default: STRENGTH_BANDS[3] },
    borderline: { type: 'number', min: 0, max: 10, step: 1, default: BORDERLINE },
  },
  run(ctx, p) {
    const tally = ctx.get<TallyValue>('tally');
    if (!tally || tally.total <= 0) return null;
    const dm = stemElement(ctx.pillars.day.stem);
    const resource = (dm + 4) % 5; // the element that produces the day master's element
    const support = (tally.weighted[dm] ?? 0) + (tally.weighted[resource] ?? 0);
    const drain = tally.total - support;
    // Rounded: a share of exactly 50 must not become 50.00000000000001 and flip the lean.
    const score = Math.round((100 * support * 1e9) / tally.total) / 1e9;
    const edges: StrengthValue['edges'] = [
      p.veryWeakBelow,
      p.weakBelow,
      p.strongAbove,
      p.veryStrongAbove,
    ];
    const band = edges.filter((edge) => score > edge).length;
    const borderline = edges.some((edge) => Math.abs(score - edge) <= p.borderline);
    return {
      value: {
        score,
        band,
        borderline,
        support,
        drain,
        dmElement: dm,
        edges,
        window: p.borderline,
      },
      trace: [
        {
          id: 'strength',
          rule: 'support-share',
          in: { dmElement: dm, support, drain, edges, window: p.borderline },
          out: { score, band, borderline },
        },
      ],
    };
  },
});
