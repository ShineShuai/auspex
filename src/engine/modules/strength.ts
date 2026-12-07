import { stemElement } from '../ganzhi';
import { defineModule, type NoParams } from './registry';
import type { TallyValue } from './tally';

/** Band edges (score 0-100) and the borderline window. Conventions v1; provisional until calibrated. */
export const STRENGTH_BANDS = [25, 42, 58, 75] as const;
export const BORDERLINE = 3;

export interface StrengthValue {
  /** 100 * support / (support + drain). */
  score: number;
  /** 0 very weak, 1 weak, 2 balanced, 3 strong, 4 very strong. */
  band: number;
  borderline: boolean;
  support: number;
  drain: number;
  dmElement: number;
}

export const strengthModule = defineModule<NoParams, StrengthValue>({
  id: 'strength',
  kind: 'analysis',
  deps: ['tally'],
  params: {},
  run(ctx) {
    const tally = ctx.get<TallyValue>('tally');
    if (!tally || tally.total <= 0) return null;
    const dm = stemElement(ctx.pillars.day.stem);
    const resource = (dm + 4) % 5; // the element that produces the day master's element
    const support = (tally.weighted[dm] ?? 0) + (tally.weighted[resource] ?? 0);
    const drain = tally.total - support;
    const score = (100 * support) / tally.total;
    const band = STRENGTH_BANDS.filter((edge) => score > edge).length;
    const borderline = STRENGTH_BANDS.some((edge) => Math.abs(score - edge) <= BORDERLINE);
    return {
      value: { score, band, borderline, support, drain, dmElement: dm },
      trace: [
        {
          id: 'strength',
          rule: 'support-share',
          in: { dmElement: dm, support, drain },
          out: { score, band, borderline },
        },
      ],
    };
  },
});
