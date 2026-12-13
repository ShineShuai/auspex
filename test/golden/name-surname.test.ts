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
  ])('reads the surname %s as %s', (surname, expected) => {
    expect(readings(surname).slice(0, -1)).toEqual(expected);
  });

  it('leaves the same character alone in a given name', () => {
    expect(readings('王', '单')).toEqual(['wáng', 'dān']);
    expect(build('王', '单').chars[1]?.reading).toBeUndefined();
  });

  it('gives the sound schools the element of the surname reading', () => {
    const [surname] = build('单', '安').chars;
    expect(table.school('单', 'sound')).toEqual([FIRE]); // dān
    expect(table.school('单', 'sound', surname?.reading)).toEqual([METAL]); // shàn
    expect(table.element('单', 'soundAll', surname?.reading)).toMatchObject({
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
