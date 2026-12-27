import { describe, expect, it } from 'vitest';
import { FIT_DEFAULTS, fitWeights } from '../../src/engine/name';

describe('the later stems of the 调候 cell', () => {
  it('are asked for at a lower rank, and only when switched on', () => {
    const chart = { useful: [], avoid: [], needs: [1], classic: [1, 4, 1], weighted: null };
    const season = (otherStems: boolean) =>
      fitWeights({ ...chart, temperature: -2 }, { ...FIT_DEFAULTS, otherStems }).season;
    expect(season(false)).toEqual([0, 1, 0, 0, 0]);
    expect(season(true)).toEqual([0, 1, 0, 0, 0.5]);
  });
});
