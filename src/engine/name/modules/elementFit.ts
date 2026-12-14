import type { ElementScheme } from '../chars';
import { defineScoreModule } from '../registry';
import { SCHOOLS } from '../schools';
import { step } from '../step';
import type { Flag, NameContext } from '../types';

export interface ElementFitParams {
  /** `useful`: how many characters carry a useful element. `balance`: how balanced the chart plus name is. */
  mode: 'useful' | 'balance';
  /** Where a character's element comes from: see ElementScheme. */
  scheme: ElementScheme;
  /** Score the surname too (it is fixed, so the default is the given name only). */
  includeSurname: boolean;
  /** `useful` mode: the season's 调候 elements also count as useful. */
  useTiaohou: boolean;
  /** `balance` mode: how many tally units one character adds. */
  charWeight: number;
}

const FAVORABLE = 100;
const NEUTRAL = 50;
const AVOIDED = 0;

/** Distance from a perfectly even spread, 0 (even) .. 1 (one element only). */
function imbalance(counts: readonly number[]): number {
  const total = counts.reduce((a, b) => a + b, 0);
  if (total <= 0) return 1;
  return counts.reduce((a, c) => a + Math.abs(c / total - 0.2), 0) / 1.6;
}

/**
 * Element fit: do the name's characters carry the elements the chart wants (扶抑, optionally 调候), or
 * does the name balance the chart? Characters without an element are left out and reported.
 */
export const elementFitModule = defineScoreModule<ElementFitParams>({
  id: 'element-fit',
  needs: ['chart'],
  defaultWeight: 40,
  params: {
    mode: { type: 'enum', options: ['useful', 'balance'], default: 'useful' },
    scheme: {
      type: 'enum',
      options: ['auto', 'radical', 'table', ...SCHOOLS],
      default: 'auto',
    },
    includeSurname: { type: 'boolean', default: false },
    useTiaohou: { type: 'boolean', default: true },
    charWeight: { type: 'number', min: 0.5, max: 3, step: 0.5, default: 1 },
  },
  score(ctx: NameContext, p) {
    const chart = ctx.chart;
    if (!chart) return null;
    const flags: Flag[] = [];
    const known: { index: number; ch: string; element: number; elements: number[] }[] = [];
    ctx.chars.forEach((c, index) => {
      if (c.role === 'surname' && !p.includeSurname) return;
      const info = ctx.table.element(c.ch, p.scheme, c.record?.pinyin);
      if (info.element === null) {
        flags.push({
          id: 'element-unknown',
          severity: 'info',
          chars: [index],
          data: { ch: c.ch },
        });
        return;
      }
      if (info.contested) {
        flags.push({
          id: 'element-contested',
          severity: 'info',
          chars: [index],
          data: { ch: c.ch },
        });
      }
      const elements = info.elements ?? [info.element];
      known.push({ index, ch: c.ch, element: info.element, elements });
    });
    if (known.length === 0) return null;

    if (p.mode === 'balance') {
      const w = chart.weighted;
      if (w?.length !== 5) return null;
      const after = [...w];
      // A character with several elements splits its weight between them.
      for (const k of known) {
        for (const e of k.elements) after[e] = (after[e] ?? 0) + p.charWeight / k.elements.length;
      }
      const before = 100 * (1 - imbalance(w));
      const score = 100 * (1 - imbalance(after));
      return {
        score,
        parts: [
          { id: 'balance-before', score: before },
          { id: 'balance-after', score },
        ],
        flags,
        trace: [
          step(
            'name.element-fit',
            'element-fit-balance',
            {
              chars: known.map((k) => k.ch),
              elements: known.map((k) => k.element),
              tally: w,
              charWeight: p.charWeight,
            },
            { before, after: score },
          ),
        ],
      };
    }

    const favorable = new Set([...chart.useful, ...(p.useTiaohou ? chart.needs : [])]);
    const avoided = new Set(chart.avoid);
    const points = (e: number): number =>
      favorable.has(e) ? FAVORABLE : avoided.has(e) ? AVOIDED : NEUTRAL;
    // Several elements: the average, since the data does not say which one the family will use.
    const parts = known.map((k) => ({
      id: `char:${k.ch}`,
      score: k.elements.reduce((a, e) => a + points(e), 0) / k.elements.length,
    }));
    const score = parts.reduce((a, x) => a + x.score, 0) / parts.length;
    return {
      score,
      parts,
      flags,
      trace: [
        step(
          'name.element-fit',
          'element-fit-useful',
          {
            chars: known.map((k) => k.ch),
            elements: known.map((k) => k.element),
            useful: chart.useful,
            needs: p.useTiaohou ? chart.needs : [],
            avoid: chart.avoid,
          },
          { points: parts.map((x) => x.score), score },
        ),
      ],
    };
  },
});
