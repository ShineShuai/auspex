import data from '../../../data/tiaohou.json';
import { stemChar, stemElement } from '../ganzhi';
import { defineModule } from './registry';

export interface TiaohouValue {
  /** -3 coldest .. +3 hottest. */
  temperature: number;
  /** Element indices the chosen method asks for. */
  needs: number[];
  /** Which method set `needs`. */
  method: 'seasonal' | 'qiongtong';
  /** The 穷通宝鉴 table's stems for this day stem and month, the preferred one first. */
  classic: number[];
}

const STEMS = Array.from({ length: 10 }, (_, i) => stemChar(i));

/** The table's cell for a day stem and a month branch (its months start at 寅, branch 2). */
export function classicStems(dayStem: number, monthBranch: number): number[] {
  const months = (data.classic.stems as Record<string, string[]>)[stemChar(dayStem)];
  const cell = months?.[(monthBranch + 10) % 12] ?? '';
  return Array.from(cell, (s) => STEMS.indexOf(s));
}

/**
 * 调候. seasonal: the season's temperature decides whether warmth or cooling helps (simplified).
 * qiongtong: the element of the preferred stem in the 穷通宝鉴 table (unreviewed).
 */
export const tiaohouModule = defineModule<{ method: 'seasonal' | 'qiongtong' }, TiaohouValue>({
  id: 'tiaohou',
  kind: 'analysis',
  deps: [],
  params: {
    method: { type: 'enum', options: ['seasonal', 'qiongtong'], default: 'seasonal' },
  },
  run(ctx, { method }) {
    const { branch } = ctx.pillars.month;
    const temperature = data.temperature[branch] ?? 0;
    const classic = classicStems(ctx.pillars.day.stem, branch);
    const seasonal =
      temperature <= data.coldAtOrBelow ? [1] : temperature >= data.hotAtOrAbove ? [4] : [];
    const needs = method === 'qiongtong' ? classic.slice(0, 1).map(stemElement) : seasonal;
    return {
      value: { temperature, needs, method, classic },
      trace: [
        {
          id: 'tiaohou',
          rule: `tiaohou-${method}`,
          in: { monthBranch: branch, dayStem: ctx.pillars.day.stem },
          out: { temperature, needs, classic },
        },
      ],
    };
  },
});
