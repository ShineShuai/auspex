// Surname readings: the data against the table's reading lists, and their effect in the engine.
import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import core from '../../data/chars-elements.json';
import surnames from '../../data/chars-surnames.json';
import {
  buildNameContext,
  type CharDoc,
  createCharTable,
  DEFAULT_NAME_SELECTION,
  DEFAULT_SUGGEST,
  type ElementDoc,
  scoreName,
  suggestNames,
} from '../../src/engine/name';

const FIRE = 1;
const METAL = 3;
const table = createCharTable(chars as unknown as CharDoc, [core as ElementDoc]);
const build = (surname: string, given: string) => {
  const built = buildNameContext({ surname, given }, table, null, []);
  if (!built.ok) throw new Error('bad name');
  return built.ctx;
};
const readings = (surname: string, given = '安'): string[] =>
  build(surname, given).chars.map((c) => c.record?.pinyin ?? '');

describe('data/chars-surnames.json', () => {
  it('only has entries that change a reading', () => {
    const dead = Object.entries(surnames.readings).filter(([surname, reading]) => {
      const usual = Array.from(surname, (ch) => table.get(ch)?.pinyin).join(' ');
      return usual === reading;
    });
    expect(dead).toEqual([]);
  });

  it('gives one syllable per character', () => {
    for (const [surname, reading] of Object.entries(surnames.readings)) {
      expect(reading.split(' '), surname).toHaveLength(Array.from(surname).length);
    }
  });
});

describe('surname readings', () => {
  it.each([
    ['单', ['shàn']],
    ['仇', ['qiú']],
    ['解', ['xiè']],
    ['种', ['chóng']],
    ['单于', ['chán', 'yú']],
    ['尉迟', ['yù', 'chí']],
    ['欧阳', ['ōu', 'yáng']],
    ['王', ['wáng']],
    // Reported by Dev A (A-R12): the surname reading changes the initial or the tone.
    ['覃', ['qín']],
    ['洗', ['xiǎn']],
    ['乜', ['niè']],
    ['隗', ['wěi']],
    ['重', ['chóng']],
    ['折', ['shé']],
    ['干', ['gān']],
    ['占', ['zhān']],
    ['澹台', ['tán', 'tái']],
    ['子车', ['zǐ', 'jū']],
    ['乐正', ['yuè', 'zhèng']],
    ['夹谷', ['jiá', 'gǔ']],
    ['宰父', ['zǎi', 'fǔ']],
    ['段干', ['duàn', 'gān']],
    ['长孙', ['zhǎng', 'sūn']],
  ])('reads the surname %s as %s', (surname, expected) => {
    expect(readings(surname).slice(0, -1)).toEqual(expected);
  });

  it('leaves the same character alone in a given name', () => {
    expect(readings('王', '单')).toEqual(['wáng', 'dān']);
    expect(readings('王', '覃')).toEqual(['wáng', 'tán']);
    // 长 is cháng by default (names), zhǎng only in 长孙; as a surname it stays cháng.
    expect(readings('王', '长')).toEqual(['wáng', 'cháng']);
    expect(readings('长', '安')).toEqual(['cháng', 'ān']);
  });

  it('moves the sound school with the surname reading (覃 tán is fire, qín is metal)', () => {
    expect(table.school('覃', 'sound')).toEqual([FIRE]);
    expect(table.school('覃', 'sound', readings('覃')[0])).toEqual([METAL]);
  });

  it('gives the sound schools the element of the surname reading', () => {
    const [surname] = build('单', '安').chars;
    expect(table.school('单', 'sound')).toEqual([FIRE]); // dān
    expect(table.school('单', 'sound', surname?.record?.pinyin)).toEqual([METAL]); // shàn
    expect(table.element('单', 'soundAll', surname?.record?.pinyin)).toMatchObject({
      element: METAL,
      elements: [METAL, FIRE],
    });
  });

  it('scores a suggested name like the same name typed in', () => {
    const request = {
      surname: '单',
      chart: null,
      avoid: [],
      selection: DEFAULT_NAME_SELECTION,
      options: DEFAULT_SUGGEST,
    };
    const [first] = suggestNames(table, request).candidates;
    const typed = scoreName(build('单', first?.given ?? ''), DEFAULT_NAME_SELECTION).total;
    expect(first?.total).toBe(typed);
  });
});

describe('chosen readings', () => {
  const pick = (surname: string, given: string, choices: Record<string, string>) => {
    const built = buildNameContext({ surname, given }, table, null, [], choices);
    if (!built.ok) throw new Error('bad name');
    return built.ctx;
  };
  const spoken = (ctx: ReturnType<typeof pick>) => ctx.chars.map((c) => c.record?.pinyin);

  it('uses the picked reading for that position and character only', () => {
    expect(spoken(pick('王', '兴', {}))).toEqual(['wáng', 'xīng']);
    expect(spoken(pick('王', '兴', { '1:兴': 'xìng' }))).toEqual(['wáng', 'xìng']);
    expect(spoken(pick('王', '兴', { '2:兴': 'xìng' }))).toEqual(['wáng', 'xīng']);
    expect(spoken(pick('王', '兴', { '1:兴': 'nope' }))).toEqual(['wáng', 'xīng']);
  });

  it('offers the surname reading first and the usual one too', () => {
    expect(pick('单', '安', {}).chars[0]?.record?.readings?.slice(0, 2)).toEqual(['shàn', 'dān']);
    expect(spoken(pick('单', '安', { '0:单': 'dān' }))[0]).toBe('dān');
    // Listed only as néng by the element table: both must still be offered.
    expect(pick('能', '安', {}).chars[0]?.record?.readings).toEqual(['nài', 'néng']);
  });

  it('changes the sound school and the tone score with the reading', () => {
    const soundOf = (reading?: string) => table.school('单', 'sound', reading);
    expect([soundOf('dān'), soundOf('shàn')]).toEqual([[FIRE], [METAL]]);
    const score = (choices: Record<string, string>) =>
      scoreName(pick('王', '兴', choices), DEFAULT_NAME_SELECTION).total;
    expect(score({ '1:兴': 'xìng' })).not.toBe(score({}));
  });

  it('applies the picked surname reading to suggestions too', () => {
    const request = {
      surname: '单',
      chart: null,
      avoid: [],
      selection: DEFAULT_NAME_SELECTION,
      options: DEFAULT_SUGGEST,
    };
    const readings = { '0:单': 'dān' };
    const [first] = suggestNames(table, { ...request, readings }).candidates;
    const typed = scoreName(pick('单', first?.given ?? '', readings), DEFAULT_NAME_SELECTION);
    expect(first?.total).toBe(typed.total);
    expect(suggestNames(table, { ...request, readings })).not.toEqual(
      suggestNames(table, request),
    );
  });
});
