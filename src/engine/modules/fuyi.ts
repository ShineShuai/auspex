import { defineModule, type NoParams } from './registry';
import type { StrengthValue } from './strength';

export interface FuyiValue {
  lean: 'weak' | 'strong';
  /** The strength band is "balanced": the supplement is mild either way. */
  balanced: boolean;
  /**
   * The edges of the balanced band that were used: the user's `weakBelow` and `strongAbove` of the strength
   * module (42 and 58 by default). Anything that says "balanced" reads them here, not from the defaults.
   */
  band: [number, number];
  /** Element indices (0 wood .. 4 water). */
  useful: number[];
  avoid: number[];
  /** The strength score (0-100); the lean flips at exactly 50, the \"balanced\" band is wider. */
  score: number;
  /** The lists for the other lean: in the balanced band both readings are fair. */
  other: { useful: number[]; avoid: number[] };
}

/**
 * 扶抑: a weak day master is supported (same element, resource); a strong one is drained or restrained.
 * The lean flips at a score of exactly 50, but the \"balanced\" band (42 to 58 by default, the user's edges
 * otherwise) is wider: there the other reading is as fair, so it is part of the value (`other`) and the chart
 * card shows both.
 */
export const fuyiModule = defineModule<NoParams, FuyiValue>({
  id: 'fuyi',
  kind: 'analysis',
  deps: ['strength'],
  params: {},
  run(ctx) {
    const s = ctx.get<StrengthValue>('strength');
    if (!s) return null;
    const dm = s.dmElement;
    const lean = s.score > 50 ? 'strong' : 'weak';
    const supporting = [dm, (dm + 4) % 5]; // same element, resource
    const draining = [(dm + 1) % 5, (dm + 2) % 5, (dm + 3) % 5]; // output, wealth, officer
    const useful = lean === 'weak' ? supporting : draining;
    const avoid = lean === 'weak' ? draining : supporting;
    const other = { useful: avoid, avoid: useful };
    return {
      value: {
        lean,
        balanced: s.band === 2,
        band: [s.edges[1], s.edges[2]],
        useful,
        avoid,
        score: s.score,
        other,
      },
      trace: [
        {
          id: 'fuyi',
          rule: `fuyi-${lean}`,
          in: { score: s.score, band: s.band, edges: [s.edges[1], s.edges[2]] },
          out: { useful, avoid, balanced: s.band === 2 },
        },
      ],
    };
  },
});
