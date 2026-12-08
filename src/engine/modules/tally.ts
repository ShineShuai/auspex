import { BRANCH_ELEMENT, stemElement } from '../ganzhi';
import { HIDDEN_STEMS, HIDDEN_WEIGHTS } from '../stems';
import { defineModule } from './registry';

export interface TallyParams {
  hidden: boolean;
  monthK: number;
  seasonal: boolean;
}

export interface TallyValue {
  /** The eight (or six) characters counted once each by their main element. */
  raw: number[];
  /** With the selected layers. */
  weighted: number[];
  total: number;
  /** Number of pillars counted (3 when the hour is unknown). */
  pillars: number;
}

/**
 * 旺相休囚死 multipliers by an element's relation to the season element (the month branch's main
 * element): same (旺), produced by it (相), controlled by it (死), controlling it (囚), producing it
 * (休). Provisional values; the layer is off by default.
 */
export const SEASONAL_MULTIPLIER = [1.2, 1.2, 0.5, 0.7, 0.8] as const;

/** Index of the month pillar in the list [year, month, day, hour]. */
const MONTH_POSITION = 1;

export const tallyModule = defineModule<TallyParams, TallyValue>({
  id: 'tally',
  kind: 'analysis',
  deps: [],
  params: {
    hidden: { type: 'boolean', default: true },
    monthK: { type: 'number', min: 1, max: 2, step: 0.1, default: 1.5 },
    seasonal: { type: 'boolean', default: false },
  },
  run(ctx, p) {
    const { year, month, day, hour } = ctx.pillars;
    const list = ctx.hourKnown ? [year, month, day, hour] : [year, month, day];
    const raw = [0, 0, 0, 0, 0];
    const weighted = [0, 0, 0, 0, 0];
    list.forEach((pillar, position) => {
      raw[stemElement(pillar.stem)] = (raw[stemElement(pillar.stem)] ?? 0) + 1;
      raw[BRANCH_ELEMENT[pillar.branch] ?? 0] = (raw[BRANCH_ELEMENT[pillar.branch] ?? 0] ?? 0) + 1;
      const add = (element: number, amount: number): void => {
        weighted[element] = (weighted[element] ?? 0) + amount;
      };
      add(stemElement(pillar.stem), 1);
      const k = position === MONTH_POSITION ? p.monthK : 1; // by position: never by object identity
      if (p.hidden) {
        const stems = HIDDEN_STEMS[pillar.branch] ?? [];
        const weights = HIDDEN_WEIGHTS[stems.length - 1] ?? [];
        stems.forEach((s, i) => {
          add(stemElement(s), (weights[i] ?? 0) * k);
        });
      } else {
        add(BRANCH_ELEMENT[pillar.branch] ?? 0, k);
      }
    });
    if (p.seasonal) {
      const season = BRANCH_ELEMENT[month.branch] ?? 0;
      weighted.forEach((w, e) => {
        weighted[e] = w * (SEASONAL_MULTIPLIER[(e - season + 5) % 5] ?? 1);
      });
    }
    const total = weighted.reduce((a, b) => a + b, 0);
    return {
      value: { raw, weighted, total, pillars: list.length },
      trace: [
        {
          id: 'tally',
          rule: 'element-tally',
          in: { hidden: p.hidden, monthK: p.monthK, seasonal: p.seasonal, pillars: list.length },
          out: { raw, weighted },
        },
      ],
    };
  },
});
