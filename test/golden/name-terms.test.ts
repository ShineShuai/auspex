// Characters and pinyin in the avoid and prefer inputs.
import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import elements from '../../data/chars-elements.json';
import names from '../../data/chars-names.json';
import {
  addChar,
  avoidedBy,
  buildNameContext,
  buildPool,
  type CharDoc,
  createCharTable,
  DEFAULT_NAME_SELECTION,
  DEFAULT_SUGGEST,
  dropChar,
  type ElementDoc,
  parsePinyin,
  parseTerms,
  type SuggestRequest,
  scoreName,
  suggestMore,
  suggestNames,
  unknownTerms,
} from '../../src/engine/name';
import { tinyTable } from '../fixtures/chars-helpers';

const table = createCharTable(chars as unknown as CharDoc, [elements as unknown as ElementDoc]);

const request = (
  options: Partial<SuggestRequest['options']> = {},
  avoid: string[] = [],
): SuggestRequest => ({
  surname: '段',
  chart: null,
  avoid,
  selection: DEFAULT_NAME_SELECTION,
  options: { ...DEFAULT_SUGGEST, ...options },
});

describe('parseTerms', () => {
  it('reads characters, syllables and tones, once each', () => {
    expect(parseTerms("宇 Míng,ming2、LÜ3 nv xi'an\u3000ｄｅ５ lue4!宇")).toEqual([
      '宇',
      'ming2',
      'lv3',
      'nv',
      'xi',
      'an',
      'de5',
      'lve4',
    ]);
  });

  it('names what can never match', () => {
    expect(unknownTerms(table, parseTerms('宇 ming zzz mingzhi 𠀀'))).toEqual([
      'zzz',
      'mingzhi',
      '𠀀',
    ]);
  });
});

describe('an avoided sound', () => {
  const pool = (...avoid: string[]) => buildPool(table, request({ nameCharsOnly: false }, avoid));

  it('leaves out every character that can be read that way, in that tone if one is given', () => {
    expect(pool()).toEqual(expect.arrayContaining(['月', '乐', '约']));
    const fourth = pool('yue4');
    expect(fourth).not.toContain('月');
    expect(fourth).not.toContain('乐'); // usually lè, also yuè
    expect(fourth).toContain('约'); // yuē
    expect(pool('yue')).not.toContain('约');
  });

  it('flags a typed name, saying whether the character or a sound was met', () => {
    const flags = (avoid: string) => {
      const built = buildNameContext({ surname: '段', given: '宇乐' }, table, null, [avoid]);
      if (!built.ok) throw new Error(built.issue);
      return scoreName(built.ctx, DEFAULT_NAME_SELECTION).flags;
    };
    expect(flags('yue')).toContainEqual(
      expect.objectContaining({ id: 'avoid-sound', data: { ch: '乐', sound: 'yue' } }),
    );
    expect(flags('乐')).toContainEqual(
      expect.objectContaining({ id: 'avoid-char', data: { ch: '乐' } }),
    );
  });
});

describe('a preferred sound', () => {
  const avoid = Array.from(names.c).slice(130); // a small search
  const list = (options: Partial<SuggestRequest['options']>) =>
    suggestMore(table, request(options, avoid), { skip: [], count: 1e6 }).candidates.map(
      ({ given, total }) => ({ given, total }),
    );
  const meets = (term: string, ch: string): boolean => {
    const s = parsePinyin(table.get(ch)?.pinyin ?? '');
    return term === ch || term === s?.base || term === `${s?.base}${s?.tone}`;
  };

  it.each([
    ['ming zhi', false],
    ['yu zhi', true],
    ['宇 ming2', false],
  ])('lists exactly the names that meet %s (all: %s), in order', (prefer, preferAll) => {
    const wanted = parseTerms(prefer);
    const wants = (given: string): boolean => {
      const met = (term: string) => Array.from(given).some((ch) => meets(term, ch));
      return preferAll ? wanted.every(met) : wanted.some(met);
    };
    const expected = list({}).filter((n) => wants(n.given));
    expect(expected.length).toBeGreaterThan(0);
    expect(list({ prefer, preferAll })).toEqual(expected);
  });

  it('says which wishes no searched character meets', () => {
    expect(suggestNames(table, request({ prefer: 'zzz ming' })).unmet).toEqual(['zzz']);
    // the surname's own character is never part of a given name
    expect(suggestNames(table, request({ prefer: '段' }))).toMatchObject({
      candidates: [],
      unmet: ['段'],
    });
  });
});

describe('an entry both preferred and avoided', () => {
  const tiny = tinyTable([
    { ch: '李', k: 7, p: 'lǐ' },
    { ch: '明', k: 8, p: 'míng' },
    { ch: '轩', k: 10, p: 'xuān' },
    { ch: '鸣', k: 14, p: 'míng' },
    { ch: '命', k: 8, p: 'mìng' },
  ]);
  const options = { givenLength: 1, commonOnly: false, nameCharsOnly: false } as const;
  const listed = (prefer: string, ...avoid: string[]) =>
    suggestNames(tiny, { ...request({ ...options, prefer }, avoid), surname: '李' }).candidates;

  it('is preferred: searched and scored as if it were not avoided', () => {
    expect(listed('', '明').map((c) => c.given)).not.toContain('明');
    expect(listed('明', '明')).toEqual(listed('明'));
    expect(listed('ming', 'ming')).toEqual(listed('ming'));
  });

  it('lets the more specific entry win: a character over a sound, `ming2` over `ming`', () => {
    const pool = (prefer: string, ...avoid: string[]) =>
      buildPool(tiny, { ...request({ ...options, prefer }, avoid), surname: '李' }).sort();
    expect(pool('明', 'ming')).toEqual(['明', '轩']);
    expect(pool('ming2', 'ming')).toEqual(['明', '轩', '鸣']); // 命 is ming4
    expect(pool('ming', 'ming2')).toEqual(['命', '轩']);
    expect(pool('ming2', '明')).toEqual(['命', '轩', '鸣']);
    // scored without a veto, too
    expect(listed('明', 'ming')).toEqual(listed('明'));
    expect(listed('ming2', 'ming')).toEqual(listed('ming2'));
  });

  it('goes by the usual reading for the sound, and keeps an avoided tone in force', () => {
    const rain = (keep: string, avoid: string) =>
      avoidedBy({ avoid: [avoid], keep: [keep] }, '雨', ['yǔ', 'yù']);
    expect(rain('yu3', 'yu')).toBeUndefined();
    expect(rain('yu3', 'yu4')).toBe('yu4');
    expect(rain('yu4', 'yu')).toBe('yu'); // not its usual reading
  });

  it('is added to and dropped from the typed text', () => {
    expect(addChar('涵 ', '明')).toBe('涵 明');
    expect(addChar('涵明', '明')).toBe('涵明');
    expect(dropChar('明 míng 明轩', '明')).toBe('míng 轩');
    expect(dropChar('míng，轩', '明')).toBe('míng，轩');
  });
});
