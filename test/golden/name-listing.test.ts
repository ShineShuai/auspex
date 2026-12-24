// The hint on a typed name agrees with what the search does with it; 五格 counts numerals by value.
import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import elements from '../../data/chars-elements.json';
import names from '../../data/chars-names.json';
import whole from '../../data/chars-names-whole.json';
import standard from '../../data/chars-standard.json';
import {
  buildNameContext,
  type CharDoc,
  createCharTable,
  DEFAULT_NAME_SELECTION,
  DEFAULT_SUGGEST,
  type ElementDoc,
  listingOf,
  nameRegistry,
  parseWholeNames,
  type SuggestRequest,
  scoreName,
  suggestMore,
  totalOf,
} from '../../src/engine/name';

const table = createCharTable(chars as unknown as CharDoc, [elements as unknown as ElementDoc]);
const evidence = parseWholeNames(whole as never);
const rest = Array.from(names.c).slice(130); // avoided, to keep the search small

const request = (
  options: Partial<SuggestRequest['options']> = {},
  avoid: string[] = [],
): SuggestRequest => ({
  surname: '段',
  chart: null,
  avoid,
  selection: DEFAULT_NAME_SELECTION,
  options: { ...DEFAULT_SUGGEST, gender: 'boy', ...options },
});

describe('what the search makes of a typed name', () => {
  // searched, avoided, barred by a filter, outside the set, and the surname's own
  const sample = [...Array.from(names.c).slice(100, 160), '宇', '明', '死', '骋', '段', '九'];

  it.each([
    { prefer: '', preferAll: false },
    { prefer: '宇 ming', preferAll: false },
    { prefer: '宇 ming', preferAll: true },
  ])('lists exactly the unbarred pairs, at their score (%o)', (wish) => {
    const req = request({ ...wish, luck: 'notXiong' }, ['zhi', ...rest]);
    const found = suggestMore(table, req, { skip: [], count: 1e6 }, evidence).candidates;
    const listed = new Map(found.map((c) => [c.given, c.total]));
    expect(listed.size).toBeGreaterThan(0);
    for (const a of sample) {
      for (const b of sample) {
        const listing = listingOf(table, req, a + b, evidence);
        expect(listing?.bars.length === 0, a + b).toBe(listed.has(a + b));
        expect(listing?.total ?? undefined, a + b).toBe(listed.get(a + b));
      }
    }
  });

  it('names every reason', () => {
    const bars = (given: string, req = request()) => listingOf(table, req, given)?.bars;
    expect(bars('宇')).toEqual([{ why: 'length' }]);
    expect(bars('宇宇')).toEqual([{ why: 'repeat' }]);
    expect(bars('段骋')).toEqual([
      { why: 'surname', ch: '段' },
      { why: 'set', ch: '骋' },
    ]);
    expect(bars('宇明', request({ prefer: 'zhi' }, ['yu']))).toEqual([
      { why: 'avoid', ch: '宇', term: 'yu' },
      { why: 'wish' },
    ]);
  });
});

describe('五格 and numerals', () => {
  // A search of a few characters only. 十 (2 strokes written, 10 by value) sounds like 时 (10 strokes),
  // so a search that counts it the wrong way takes the two for alike.
  const few = ['九', '八', '十', '时', '思', '明', '文', '宇'];
  const others = Array.from(standard.c).filter((ch) => !few.includes(ch));

  it.each(['value', 'written'])('the search scores each name as it counts %s', (numerals) => {
    const req: SuggestRequest = {
      ...request({ nameCharsOnly: false, commonOnly: false }, others),
      selection: {
        ...DEFAULT_NAME_SELECTION,
        enabled: ['yinlv', 'wuge'],
        params: { wuge: { numerals } },
      },
    };
    const found = suggestMore(table, req, { skip: [], count: 1e6 }).candidates;
    expect(found.length).toBeGreaterThan(30);
    for (const { given, total } of found) {
      expect(total, given).toBe(totalOf(table, req, given));
    }
  });

  it('counts 九 as nine strokes, not as the two it is written with', () => {
    expect(table.get('九')?.kangxi).toBe(2);
    const built = buildNameContext({ surname: '段', given: '九思' }, table, null);
    if (!built.ok) throw new Error(built.issue);
    const report = scoreName(built.ctx, { ...DEFAULT_NAME_SELECTION, enabled: ['wuge'] });
    expect(report.flags).toContainEqual(
      expect.objectContaining({ id: 'numeral-value', data: { ch: '九', n: 9 } }),
    );
    // 地格 is the sum of the two given characters: 9 + 9
    const wuge = nameRegistry.modules.find((m) => m.id === 'wuge');
    expect(wuge?.run(built.ctx, undefined)?.trace[0]?.out).toMatchObject({ di: 18 });
  });
});
