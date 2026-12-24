// Element schools in the engine: lookup, fallback, element fit and suggestion ranking.
import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import core from '../../data/chars-elements.json';
import ext from '../../data/chars-elements-ext.json';
import names from '../../data/chars-names.json';
import {
  buildNameContext,
  buildPool,
  type CharDoc,
  createCharLoader,
  createCharTable,
  DEFAULT_NAME_SELECTION,
  DEFAULT_SUGGEST,
  type ElementDoc,
  type NameChart,
  scoreName,
  suggestNames,
  support,
} from '../../src/engine/name';

const WOOD = 0;
const FIRE = 1;
const EARTH = 2;
const METAL = 3;
const WATER = 4;

const doc = chars as unknown as CharDoc;
const table = createCharTable(doc, [core as ElementDoc]);
const chart: NameChart = {
  useful: [METAL, WATER, WOOD],
  needs: [FIRE],
  avoid: [2, FIRE],
  weighted: [1, 1, 1, 1, 1],
};

describe('element schools', () => {
  it('answers per school', () => {
    expect(table.element('子', 'strokesKangxi').element).toBe(FIRE); // 3 strokes
    expect(table.element('子', 'sound').element).toBe(METAL); // z
    expect(table.element('子', 'meaningZidian')).toEqual({
      element: WATER,
      source: 'meaningZidian',
      contested: false,
    });
    expect(table.element('子', 'radicalFull').element).toBeNull();
  });

  it('lists every element of a character with several readings, the primary one first', () => {
    const info = table.element('单', 'soundAll');
    expect(info.element).toBe(FIRE); // dān
    expect(info.elements).toEqual([FIRE, METAL]); // and chán, shàn
  });

  // The order is in `AUTO_ORDER`; the first school with a value decides.
  it.each([
    ['明', FIRE, 'radicalFull'], // 日; the meaning (Baidu) and sound lists say water
    ['李', WOOD, 'radicalFull'], // 木; the Baidu list says fire
    ['子', WATER, 'meaningZidian'], // no radical element
    ['癌', EARTH, 'meaningBaidu'], // only the Baidu list has it
    ['磺', WOOD, 'sound'], // only the sound
  ])('auto gives %s its element from %s', (ch, element, source) => {
    expect(table.element(ch, 'auto')).toMatchObject({ element, source });
  });

  it('flags 熙 (radical fire, Zidian water) but no longer 李 (radical wood, Baidu fire)', () => {
    expect(table.element('熙', 'auto')).toMatchObject({ element: FIRE, contested: true });
    expect(table.element('李', 'auto').contested).toBe(false);
    expect(table.element('熙', 'meaningZidian').contested).toBe(false); // a school chosen on purpose
  });

  it('lets a manual override win over a school', () => {
    const manual = createCharTable({ ...doc, em: { 子: WOOD } }, [core as ElementDoc]);
    expect(manual.element('子', 'sound')).toMatchObject({ element: WOOD, source: 'manual' });
  });

  it('knows a rare character once the extension is loaded', () => {
    const rare = '\u{200EB}'; // 𠃫
    expect(table.get(rare)).toBeNull();
    const all = createCharTable(doc, [core, ext] as ElementDoc[]);
    expect(all.get(rare)).toMatchObject({ kangxi: 7, modern: 7, pinyin: 'shēn' });
    expect(all.element(rare, 'auto')).toMatchObject({ element: 2, source: 'radicalFull' });
  });

  it('averages the points of a character with several elements', () => {
    // 单: fire (dān, avoided here) and metal (useful) average to neutral.
    const mixed: NameChart = { ...chart, useful: [METAL], needs: [], avoid: [FIRE] };
    const built = buildNameContext({ surname: '李', given: '单' }, table, mixed, []);
    if (!built.ok) throw new Error('bad name');
    const report = scoreName(built.ctx, {
      ...DEFAULT_NAME_SELECTION,
      params: { 'element-fit': { scheme: 'soundAll' } },
    });
    expect(report.modules.find((m) => m.id === 'element-fit')?.score).toBe(50);
  });

  it('loads the element data together with the characters', async () => {
    const loader = createCharLoader(
      async () => doc,
      async () => core as ElementDoc,
    );
    const loaded = await loader.load();
    expect(loaded.elements).toHaveLength(1);
    expect(loaded.table.school('子', 'sound')).toEqual([METAL]);
  });
});

describe('suggestions', () => {
  const request = {
    surname: '李',
    chart,
    avoid: [],
    selection: DEFAULT_NAME_SELECTION,
    options: DEFAULT_SUGGEST,
  };
  const favorable = new Set([...chart.useful, ...chart.needs]);
  const result = suggestNames(table, request);
  const given = result.candidates.flatMap((c) => Array.from(c.given));

  it('offers only characters that given names use, unless widened', () => {
    const used = new Set(Array.from(names.c).slice(0, names.meta.common));
    // Ask the pool: ranking alone already puts name characters first in the list.
    expect(buildPool(table, request).filter((ch) => !used.has(ch))).toEqual([]);
    expect(given.filter((ch) => !used.has(ch))).toEqual([]);
    const any = buildPool(table, {
      ...request,
      options: { ...DEFAULT_SUGGEST, candidates: 'common' },
    });
    expect(any.some((ch) => !used.has(ch))).toBe(true);
  });

  it('does not repeat a character across the list', () => {
    expect(result.candidates).toHaveLength(10);
    expect(new Set(given).size).toBe(given.length);
  });

  // The tie-break (patch 12): characters that more people carry in their names first, then the backing.
  const useOf = (name: string): number =>
    Array.from(name).reduce(
      (a, ch) => a + (names.c.indexOf(ch) < 0 ? names.c.length : names.c.indexOf(ch)),
      0,
    );
  const backingOf = (name: string): number =>
    Array.from(name).reduce((a, ch) => a + support(table, ch, favorable), 0);
  const ordered = (list: { given: string }[]): void => {
    for (let i = 1; i < list.length; i++) {
      const a = list[i - 1]?.given ?? '';
      const b = list[i]?.given ?? '';
      expect(useOf(a), `${a} before ${b}`).toBeLessThanOrEqual(useOf(b));
      if (useOf(a) === useOf(b)) expect(backingOf(a)).toBeGreaterThanOrEqual(backingOf(b));
    }
  };

  it('orders equal scores by how much names use the characters, then by backing', () => {
    // Every name here scores 100, so only the tie-break orders them.
    expect(new Set(result.candidates.map((c) => c.total))).toEqual(new Set([100]));
    ordered(result.candidates);
    expect(result.candidates.every((c) => backingOf(c.given) >= 2)).toBe(true); // each character is backed
  });

  it('orders a tie by use even where the backing differs (a list ordered by backing first would not be)', () => {
    // Wood only: among the common characters a school backs it with one, two or three traditions.
    const wood: NameChart = { useful: [0], avoid: [], needs: [], weighted: [1, 1, 1, 1, 1] };
    const all = suggestNames(table, {
      ...request,
      chart: wood,
      options: { ...DEFAULT_SUGGEST, givenLength: 1, poolSize: 400, count: 1000 },
    });
    const top = all.candidates.filter((c) => c.total === all.top).map((c) => c.given);
    expect(top.length).toBeGreaterThan(30);
    expect(new Set(top.map((ch) => support(table, ch, new Set([0])))).size).toBeGreaterThan(1);
    const uses = top.map((name) => useOf(name));
    expect(uses).toEqual([...uses].sort((a, b) => a - b));
  });

  it('keeps that order when the pool is as wide as it can be', () => {
    const wide = suggestNames(table, {
      ...request,
      options: { ...DEFAULT_SUGGEST, givenLength: 1, poolSize: 2000 },
    });
    ordered(wide.candidates);
  });

  it('still fills the list when the pool is too small to avoid repeats', () => {
    const small = suggestNames(table, {
      ...request,
      options: { ...DEFAULT_SUGGEST, poolSize: 6, count: 10 },
    });
    expect(small.candidates).toHaveLength(10);
  });
});
