import data from '../../../data/tiaohou.json';
import { defineModule, type NoParams } from './registry';

export interface TiaohouValue {
  /** -3 coldest .. +3 hottest. */
  temperature: number;
  /** Element indices that restore the balance: 火 (1) in the cold, 水 (4) in the heat. */
  needs: number[];
}

/** Simplified 调候: the season's temperature decides whether warmth or cooling helps. */
export const tiaohouModule = defineModule<NoParams, TiaohouValue>({
  id: 'tiaohou',
  kind: 'analysis',
  deps: [],
  params: {},
  run(ctx) {
    const temperature = data.temperature[ctx.pillars.month.branch] ?? 0;
    const needs =
      temperature <= data.coldAtOrBelow ? [1] : temperature >= data.hotAtOrAbove ? [4] : [];
    return {
      value: { temperature, needs },
      trace: [
        {
          id: 'tiaohou',
          rule: 'tiaohou-seasonal',
          in: { monthBranch: ctx.pillars.month.branch },
          out: { temperature, needs },
        },
      ],
    };
  },
});
