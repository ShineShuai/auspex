import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import numerology from '../../data/numerology81.json';
import {
  buildNameContext,
  type CharDoc,
  createCharTable,
  DEFAULT_NAME_SELECTION,
  type NameChart,
  type NameContext,
  type NameSelection,
  scoreName,
  VETO_CAP,
} from '../../src/engine/name';
import { elementFitModule } from '../../src/engine/name/modules/elementFit';
import { tabooModule } from '../../src/engine/name/modules/taboo';
import { wugeModule } from '../../src/engine/name/modules/wuge';
import { yinlvModule } from '../../src/engine/name/modules/yinlv';
import { tinyTable } from '../fixtures/chars-helpers';
import oracle from '../fixtures/chars-oracle.json';

// Elements: 0 wood, 1 fire, 2 earth, 3 metal, 4 water.
const table = tinyTable([
  { ch: '李', k: 7, p: 'lǐ', er: 0 },
  { ch: '王', k: 4, p: 'wáng' },
  { ch: '沐', k: 8, p: 'mù', er: 4, et: 4 },
  { ch: '宸', k: 10, p: 'chén', et: 2 },
  { ch: '炎', k: 8, p: 'yán', er: 1 },
  { ch: '金', k: 8, p: 'jīn', er: 3 },
  { ch: '无', k: 4, p: 'wú' }, // no element
  { ch: '丁', k: 2, p: 'dīng', er: 4, et: 1 }, // radical and table disagree
  { ch: '轩', k: 10, p: 'xuān' },
  { ch: '林', k: 8, p: 'lín' },
  { ch: '琳', k: 12, p: 'lín' },
  { ch: '旺', k: 8, p: 'wàng' },
  { ch: '马', k: 10, p: 'mǎ' },
  { ch: '美', k: 9, p: 'měi' },
  { ch: '好', k: 6, p: 'hǎo' },
  { ch: '的', k: 8, p: 'de' },
  { ch: '死', k: 6, p: 'sǐ' },
  { ch: '亡', k: 3, p: 'wáng' },
]);

const chart = (c: Partial<NameChart> = {}): NameChart => ({
  useful: [1, 2],
  avoid: [4],
  needs: [],
  weighted: [2, 2, 2, 2, 2],
  ...c,
});
function ctx(
  surname: string,
  given: string,
  c: NameChart | null = chart(),
  avoid: string[] = [],
): NameContext {
  const r = buildNameContext({ surname, given }, table, c, avoid);
  if (!r.ok) throw new Error(r.issue);
  return r.ctx;
}
const run = <P extends Record<string, unknown>>(
  m: { run: (c: NameContext, p: P) => ReturnType<typeof elementFitModule.run> },
  c: NameContext,
  p: Partial<P> = {},
) => m.run(c, p as P);

describe('element-fit: useful mode', () => {
  it('scores the given name: favorable 100, neutral 50, avoided 0', () => {
    const r = elementFitModule.run(ctx('李', '沐宸'), {}); // 沐 water (avoided), 宸 earth (useful)
    expect(r?.parts).toEqual([
      { id: 'char:1:沐', score: 0 },
      { id: 'char:2:宸', score: 100 },
    ]);
    expect(r?.score).toBe(50);
  });

  it('can include the surname', () => {
    const r = elementFitModule.run(ctx('李', '炎宸'), { includeSurname: true }); // 李 wood neutral
    expect(r?.parts.map((p) => p.score)).toEqual([50, 100, 100]);
    expect(r?.score).toBeCloseTo(250 / 3, 9);
  });

  it('counts the season elements as useful only when asked', () => {
    const c = ctx('李', '炎', chart({ useful: [2], needs: [1] }));
    expect(elementFitModule.run(c, { useTiaohou: true })?.score).toBe(100);
    expect(elementFitModule.run(c, { useTiaohou: false })?.score).toBe(50);
  });

  it('leaves characters without an element out and reports them; null when none is known', () => {
    const r = elementFitModule.run(ctx('李', '无宸'), {});
    expect(r?.score).toBe(100);
    expect(r?.flags).toEqual([
      { id: 'element-unknown', severity: 'info', chars: [1], data: { ch: '无' } },
    ]);
    expect(elementFitModule.run(ctx('李', '无'), {})).toBeNull();
  });

  it('follows the element scheme and flags contested characters', () => {
    const c = ctx('李', '丁', chart({ useful: [1], avoid: [4] }));
    expect(elementFitModule.run(c, { scheme: 'radical' })?.score).toBe(0); // water: avoided
    expect(elementFitModule.run(c, { scheme: 'table' })?.score).toBe(100); // fire: useful
    expect(elementFitModule.run(c, {})?.flags).toEqual([
      { id: 'element-contested', severity: 'info', chars: [1], data: { ch: '丁' } },
    ]);
  });

  it('declines without a chart', () => {
    expect(elementFitModule.run(ctx('李', '宸', null), {})).toBeNull();
  });
});

describe('element-fit: balance mode', () => {
  it('rates how even the combined element spread is (0 = one element, 100 = even)', () => {
    // chart [4,0,2,2,2] is 75 even; adding fire and earth gives [4,1,3,2,2]: 100 * (1 - 11/48)
    const c = ctx('李', '炎宸', chart({ weighted: [4, 0, 2, 2, 2] }));
    const r = elementFitModule.run(c, { mode: 'balance' });
    expect(r?.parts[0]?.score).toBeCloseTo(75, 9);
    expect(r?.score).toBeCloseTo(100 * (1 - 11 / 48), 9);
    expect(elementFitModule.run(c, { mode: 'balance', charWeight: 2 })?.score).toBeCloseTo(
      100 * (1 - 3 / 14),
      9,
    );
  });
  it('declines without a tally', () => {
    expect(
      elementFitModule.run(ctx('李', '宸', chart({ weighted: null })), { mode: 'balance' }),
    ).toBeNull();
  });
});

describe('yinlv', () => {
  const score = (surname: string, given: string, p = {}) =>
    run(yinlvModule, ctx(surname, given), p)?.score;
  it('no penalty for a varied, alternating name (2-4-2)', () => {
    expect(score('王', '沐宸')).toBe(100);
  });
  it('one same-class neighbour pair costs 10 (3-4-2: oblique, oblique, level)', () => {
    expect(score('李', '沐宸')).toBe(90);
  });
  it('three third tones: same tone 30 + third-tone run 20 + two same-class pairs 20', () => {
    expect(score('马', '美好')).toBe(30);
    expect(score('马', '美好', { variety: false })).toBe(80);
    expect(score('马', '美好', { alternation: false })).toBe(50);
    expect(score('马', '美好', { variety: false, alternation: false })).toBe(100);
  });
  it('identical syllables next to each other: 30; same base with another tone: 20', () => {
    expect(score('轩', '林琳')).toBe(50); // level run 20 + lín/lín 30
    expect(score('王', '旺')).toBe(80); // wáng/wàng
    expect(score('轩', '林琳', { homophone: false })).toBe(80);
  });
  it('a neutral tone does not form a same-class pair', () => {
    expect(score('李', '的')).toBe(100);
  });
  it('reports each rule as a part and traces the syllables', () => {
    const r = run(yinlvModule, ctx('马', '美好'));
    expect(r?.parts).toEqual([
      { id: 'variety', score: 50 },
      { id: 'alternation', score: 80 },
      { id: 'homophone', score: 100 },
    ]);
    expect(r?.trace[0]?.in).toEqual({ syllables: ['ma3', 'mei3', 'hao3'] });
  });
});

describe('taboo', () => {
  it('a built-in avoid-list character costs 25 and is a warning', () => {
    const r = run(tabooModule, ctx('李', '死宸'));
    expect(r?.score).toBe(75);
    expect(r?.flags).toEqual([
      { id: 'taboo-char', severity: 'warn', chars: [1], data: { ch: '死', category: 'death' } },
    ]);
    expect(run(tabooModule, ctx('李', '死亡'))?.score).toBe(50);
  });
  it('the built-in list can be switched off', () => {
    expect(run(tabooModule, ctx('李', '死宸'), { builtin: false })?.score).toBe(100);
  });
  it("the user's avoid-list is a veto (60); it takes precedence over the built-in list", () => {
    const r = run(tabooModule, ctx('李', '宸', chart(), ['宸']));
    expect(r?.score).toBe(40);
    expect(r?.flags).toEqual([
      { id: 'avoid-char', severity: 'veto', chars: [1], data: { ch: '宸' } },
    ]);
    expect(run(tabooModule, ctx('李', '死', chart(), ['死']))?.flags.map((f) => f.id)).toEqual([
      'avoid-char',
    ]);
  });
  it('only the given name is checked, and the score never goes below 0', () => {
    expect(run(tabooModule, ctx('死', '宸'))?.score).toBe(100);
    expect(run(tabooModule, ctx('李', '死亡', chart(), ['死', '亡']))?.score).toBe(0);
  });
});

describe('wuge', () => {
  // 李 7, 沐 8, 宸 10: 天 8, 人 15, 地 18, 外 11, 总 25. 三才: 8 metal, 15 earth, 18 metal.
  const POINTS: Record<string, number> = { 大吉: 100, 吉: 85, 半吉: 60, 凶: 30, 大凶: 0 };
  const level = (n: number) => oracle.numbers.find((x) => x.n === n)?.level ?? '';
  const pts = (n: number) => POINTS[level(n)] ?? -1;
  const gridScore = 0.4 * pts(15) + 0.25 * pts(18) + 0.25 * pts(25) + 0.1 * pts(11);
  const sancaiLevel = numerology.sancai.金土金 ?? '';

  it('scores 人 .4, 地 .25, 总 .25, 外 .1 by the 81-number grade, and 三才 as 20% when enabled', () => {
    const plain = run(wugeModule, ctx('李', '沐宸'), { sancai: false });
    expect(plain?.score).toBeCloseTo(gridScore, 9);
    expect(plain?.parts.map((p) => p.id)).toEqual(['ren', 'di', 'zong', 'wai']);
    const withSancai = run(wugeModule, ctx('李', '沐宸'));
    expect(withSancai?.parts.at(-1)?.id).toBe('sancai');
    const trace = withSancai?.trace[0]?.out as { tian: number; ren: number; sancai: string };
    expect([trace.tian, trace.ren, trace.sancai]).toEqual([8, 15, '金土金']);
    expect(POINTS[sancaiLevel]).toBeDefined();
    expect(withSancai?.score).toBeCloseTo(0.8 * gridScore + 0.2 * (POINTS[sancaiLevel] ?? 0), 9);
  });

  it('handles a compound surname and a single given character', () => {
    const t = tinyTable([
      { ch: '欧', k: 15, p: 'ōu' },
      { ch: '阳', k: 17, p: 'yáng' },
      { ch: '宇', k: 6, p: 'yǔ' },
    ]);
    const r = buildNameContext({ surname: '欧阳', given: '宇' }, t, null);
    if (!r.ok) throw new Error(r.issue);
    // 天 32, 人 17+6 = 23, 地 7, 外 15+1 = 16, 总 38
    expect(wugeModule.run(r.ctx, { sancai: false })?.trace[0]?.out).toMatchObject({
      tian: 32, ren: 23, di: 7, wai: 16, zong: 38,
    }); // biome-ignore format: one line
  });
});

describe('scoreName: the aggregator', () => {
  const sel = (s: Partial<NameSelection> = {}): NameSelection => ({
    ...DEFAULT_NAME_SELECTION,
    ...s,
  });
  const c = ctx('李', '宸'); // element-fit 100 (earth), yinlv: 3,2 -> 100, taboo 100

  it('is the merit mean minus what the defect modules take off, with merit shares that sum to 1', () => {
    const r = scoreName(ctx('李', '沐宸'), sel()); // element 50 (w40), yinlv 90 (w15), taboo 100 (w10)
    // the one merit module is the whole mean; sound takes 15 * (100 - 90) / 100 off, taboo 0
    expect(r.total).toBeCloseTo(50 - (15 * (100 - 90)) / 100 - (10 * (100 - 100)) / 100, 9);
    expect(r.modules.map((m) => m.id)).toEqual(['element-fit', 'yinlv', 'taboo']);
    expect(r.modules.reduce((a, m) => a + m.share, 0)).toBeCloseTo(1, 12);
    expect(r.skipped).toEqual([]);
  });

  it('renormalizes when a module is skipped or unticked', () => {
    const noChart = scoreName(ctx('李', '沐宸', null), sel());
    expect(noChart.skipped).toEqual([{ id: 'element-fit', reason: 'needs-chart' }]);
    // no merit module computed: the start is 100, and the sound takes 1.5 off
    expect(noChart.total).toBeCloseTo(100 - (15 * (100 - 90)) / 100, 9);
    expect(scoreName(c, sel({ enabled: ['taboo'] })).total).toBe(100);
  });

  it('uses weights from the selection (clamped to 0-100); a zero weight skips the module', () => {
    const r = scoreName(
      ctx('李', '沐宸'),
      sel({ weights: { 'element-fit': 10, yinlv: 150, taboo: 0 } }),
    );
    expect(r.modules.find((m) => m.id === 'yinlv')?.weight).toBe(100);
    expect(r.skipped).toEqual([{ id: 'taboo', reason: 'zero-weight' }]);
    expect(r.total).toBeCloseTo(50 - (100 * (100 - 90)) / 100, 9); // the merit 50, the sound (weight 100) takes 10 off
  });

  it('skips unknown ids once, passes module parameters through, and is null when nothing computes', () => {
    const r = scoreName(
      c,
      sel({ enabled: ['nope', 'nope', 'yinlv'], params: { yinlv: { variety: false } } }),
    );
    expect(r.skipped).toEqual([{ id: 'nope', reason: 'unknown-module' }]);
    expect(r.modules.map((m) => m.id)).toEqual(['yinlv']);
    expect(scoreName(c, sel({ enabled: [] })).total).toBeNull();
  });

  it('a character missing from the table skips the modules that need every character, and warns', () => {
    const r = scoreName(ctx('李', '陌宸'), sel({ enabled: ['yinlv', 'taboo', 'wuge'] }));
    expect(r.skipped.map((s) => [s.id, s.reason])).toEqual([
      ['yinlv', 'unknown-char'],
      ['wuge', 'unknown-char'],
    ]);
    expect(r.flags).toContainEqual({
      id: 'unknown-char',
      severity: 'warn',
      chars: [1],
      data: { ch: '陌' },
    });
    expect(r.total).toBe(100); // taboo alone
  });

  it('三才五格 is opt-in: not in the default selection', () => {
    expect(DEFAULT_NAME_SELECTION.enabled).not.toContain('wuge');
    expect(scoreName(c, sel({ enabled: ['wuge'] })).modules.map((m) => m.id)).toEqual(['wuge']);
  });

  describe('veto flags', () => {
    const vetoed = ctx('李', '宸', chart(), ['宸']); // element 100, yinlv 100, taboo 40
    it('only report by default', () => {
      const r = scoreName(vetoed, sel());
      expect(r.capped).toBe(false);
      expect(r.flags.some((f) => f.severity === 'veto')).toBe(true);
      expect(r.total).toBeCloseTo(100 - (10 * (100 - 40)) / 100, 9); // merit 100, the taboo (score 40) takes 6 off
    });
    it('cap the total when asked', () => {
      const r = scoreName(vetoed, sel({ veto: 'cap' }));
      expect(r.capped).toBe(true);
      expect(r.total).toBe(VETO_CAP);
    });
    it('do not raise a total that is already below the cap', () => {
      // the taboo alone, weight 100: 100 - 100 * (100 - 40) / 100 = 40 = the cap
      const r = scoreName(
        vetoed,
        sel({ veto: 'cap', enabled: ['taboo'], weights: { taboo: 100 } }),
      );
      expect(r.capped).toBe(false);
      expect(r.total).toBe(40);
    });
  });

  it('is deterministic and JSON-serializable', () => {
    const r = scoreName(ctx('李', '沐宸'), sel());
    expect(scoreName(ctx('李', '沐宸'), sel())).toEqual(r);
    expect(JSON.parse(JSON.stringify(r))).toEqual(r);
  });
});

describe('with the real character table and a real chart', () => {
  const real = createCharTable(chars as unknown as CharDoc);
  const REAL_CHART: NameChart = {
    useful: [1, 2],
    avoid: [4],
    needs: [1],
    weighted: [3, 1, 2, 2, 2],
  };
  const build = (surname: string, given: string) => {
    const r = buildNameContext({ surname, given }, real, REAL_CHART);
    if (!r.ok) throw new Error(r.issue);
    return r.ctx;
  };

  it('李沐宸: strokes 7+8+10, pinyin 3-4-2, no taboo; 沐 is water by its radical', () => {
    const c = build('李', '沐宸');
    expect(c.chars.map((x) => x.record?.kangxi)).toEqual([7, 8, 10]);
    expect(wugeModule.run(c, { sancai: false })?.trace[0]?.out).toMatchObject({
      tian: 8,
      ren: 15,
      di: 18,
      wai: 11,
      zong: 25,
    });
    expect(yinlvModule.run(c, {})?.score).toBe(90);
    expect(tabooModule.run(c, {})?.score).toBe(100);
    expect(real.element('沐', 'auto')).toEqual({
      element: 4,
      source: 'radical',
      contested: false,
    });
    const report = scoreName(c, DEFAULT_NAME_SELECTION);
    expect(report.skipped).toEqual([]);
    expect(report.total).not.toBeNull();
    expect(JSON.parse(JSON.stringify(report))).toEqual(report);
  });

  it('a traditional-stroke character counts the traditional form (国 = 國 = 11)', () => {
    expect(wugeModule.run(build('李', '国'), { sancai: false })?.trace[0]?.out).toMatchObject({
      di: 12,
      zong: 18,
    });
  });

  it('scores a thousand names quickly (the suggest worker will do much more)', () => {
    const t0 = performance.now();
    for (let i = 0; i < 1000; i++) scoreName(build('李', '沐宸'), DEFAULT_NAME_SELECTION);
    expect(performance.now() - t0).toBeLessThan(2000);
  });
});
