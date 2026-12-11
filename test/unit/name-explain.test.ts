import { describe, expect, it } from 'vitest';
import type { Step } from '../../src/engine/receipt';
import { explainNameStep } from '../../src/ui/components/NameExplain';

const step = (
  rule: string,
  input: Record<string, unknown>,
  out: Record<string, unknown>,
): Step => ({
  id: `name.${rule}`,
  rule,
  in: input,
  out,
});

// Worked by hand: element indices 0 wood, 1 fire, 2 earth, 3 metal, 4 water.
const CASES: { name: string; step: Step; en: string; zh: string }[] = [
  {
    name: 'element fit (useful)',
    step: step(
      'element-fit-useful',
      { chars: ['沐', '宸'], elements: [4, 3], useful: [3, 2], needs: [4], avoid: [4, 0, 1] },
      { points: [100, 100], score: 100 },
    ),
    en: '沐宸 carry the elements Water, Metal. Useful Metal, Earth, season Water, avoid Water, Wood, Fire: points 100/100, score 100.0.',
    zh: '沐宸 的五行为 水、金。喜用 金、土，调候 水，忌 水、木、火：各字得分 100/100，总计 100.0。',
  },
  {
    name: 'element fit (balance)',
    step: step(
      'element-fit-balance',
      { chars: ['炎'], elements: [1], tally: [3, 1, 2, 2, 2], charWeight: 1 },
      { before: 75, after: 77.08333 },
    ),
    en: 'The chart tally 3.0/1.0/2.0/2.0/2.0 plus 炎 (Fire) is 77.1 even (the chart alone: 75.0).',
    zh: '命盘五行统计 3.0/1.0/2.0/2.0/2.0 加上 炎（火）后均衡度为 77.1（仅命盘：75.0）。',
  },
  {
    name: 'sound',
    step: step(
      'yinlv-rules',
      { syllables: ['li3', 'mu4', 'chen2'] },
      { variety: 0, alternation: 10, homophone: 0, score: 90 },
    ),
    en: 'Syllables li3 mu4 chen2: penalties variety 0, alternation 10, repeated syllables 0; score 90.0.',
    zh: '音节 li3 mu4 chen2：声调单一扣 0，同调类相邻扣 10，重复音节扣 0；得分 90.0。',
  },
  {
    name: 'avoid-list',
    step: step('taboo-list', { given: ['死', '宸'] }, { warnings: 1, vetoes: 0, score: 75 }),
    en: 'Given name 死宸: 1 warnings, 0 vetoes; score 75.0.',
    zh: '名 死宸：1 个提示，0 个避讳；得分 75.0。',
  },
  {
    name: 'five grids',
    step: step(
      'wuge-kumasaki',
      { surname: [7], given: [8, 10] },
      {
        tian: 8,
        ren: 15,
        di: 18,
        wai: 11,
        zong: 25,
        grades: { ren: '吉', di: '吉', zong: '半吉', wai: '凶' },
        sancai: '金土金',
        score: 61.2,
      },
    ),
    en: 'Strokes 7 + 8+10: grids 8/15/18/11/25; grades 吉/吉/半吉/凶; 三才 金土金; score 61.2.',
    zh: '笔画 7 + 8+10：五格 8/15/18/11/25；吉凶 吉/吉/半吉/凶；三才 金土金；得分 61.2。',
  },
];

describe('explainNameStep', () => {
  it.each(CASES)('$name, in both languages', ({ step: s, en, zh }) => {
    expect(explainNameStep('en', s)).toBe(en);
    expect(explainNameStep('zh', s)).toBe(zh);
  });
  it('lists "none" for an empty element list, and the step id for an unknown rule', () => {
    const s = step(
      'element-fit-useful',
      { chars: ['宸'], elements: [3], useful: [], needs: [], avoid: [] },
      { points: [50], score: 50 },
    );
    expect(explainNameStep('en', s)).toContain('Useful none, season none, avoid none');
    expect(explainNameStep('zh', s)).toContain('喜用 无，调候 无，忌 无');
    expect(explainNameStep('en', { id: 'name.other', rule: 'other', in: {}, out: {} })).toBe(
      'name.other',
    );
  });
});
