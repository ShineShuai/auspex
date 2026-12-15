// The readings in chars.json against the official dictionaries (pinyin-data fields of Unihan).
import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import standard from '../../data/chars-readings-8105.txt?raw';
import all from '../../data/chars-readings-all.txt?raw';
import tghz from '../../data/chars-readings-tghz2013.txt?raw';
import xhc from '../../data/chars-readings-xhc1983.txt?raw';
import surnames from '../../data/chars-surnames.json';

/** `U+XXXX: a,b  # note` lines as character -> [readings, note]. */
const parse = (text: string): Map<string, [string[], string]> =>
  new Map(
    [...text.matchAll(/^U\+([0-9A-F]+):\s*([^#\n]+)#(.*)$/gm)].map(
      ([, hex = '', list = '', note = '']) => [
        String.fromCodePoint(Number.parseInt(hex, 16)),
        [list.trim().split(','), note],
      ],
    ),
  );
const [official2013, official1983, record, list8105] = [tghz, xhc, all, standard].map(parse);
const official = (ch: string): string[] => [
  ...(official2013?.get(ch)?.[0] ?? []),
  ...(official1983?.get(ch)?.[0] ?? []),
];
const others: Record<string, string> = chars.a;
const defaults = new Map(Array.from(chars.c).map((ch, i) => [ch, chars.p[i] ?? '']));
const offered = (ch: string): string[] => [
  defaults.get(ch) ?? '',
  ...(others[ch]?.split(' ') ?? []),
];

describe('readings in data/chars.json', () => {
  it('has for every character a default that really is one of its readings', () => {
    const wrong = [...defaults].filter(([ch, reading]) => {
      const listed = official(ch);
      const known = listed.length > 0 ? listed : record?.get(ch)?.[0];
      return known !== undefined && !known.includes(reading);
    });
    expect(wrong).toEqual([]);
  });

  it('follows the 8105 list unless the dictionaries disagree or the list is unsure', () => {
    expect(list8105?.size).toBeGreaterThan(8000);
    const unexplained = [...(list8105 ?? [])].filter(([ch, [[wanted = ''], note]]) => {
      const reading = defaults.get(ch);
      const toned = /[\u0304\u0301\u030c\u0300]/.test(wanted.normalize('NFD'));
      if (!reading || !toned || reading === wanted) return false;
      return official(ch).includes(wanted) && !note.includes('->');
    });
    expect(unexplained.map(([ch]) => ch)).toEqual([]);
  });

  it('offers every dictionary reading', () => {
    const missing = [...defaults.keys()].filter((ch) => {
      const have = offered(ch);
      return !official(ch).every((r) => have.includes(r));
    });
    expect(missing).toEqual([]);
  });

  // Valid readings the data had first and had lost (reported or found through Dev A's review).
  it.each([
    ['埡', 'yà'],
    ['灠', 'làn'],
    ['璡', 'jīn'],
    ['鐋', 'tàng'],
    ['隑', 'gāi'],
    ['頻', 'bīn'],
    ['墶', 'dā'],
    ['厄', 'ě'],
    ['丌', 'qí'],
    ['晟', 'shèng'],
  ])('still offers %s as %s', (ch, reading) => {
    expect(offered(ch)).toContain(reading);
  });

  it('gives surnames only readings on record', () => {
    const unknown = Object.entries(surnames.readings).filter(([surname, reading]) =>
      Array.from(surname).some((ch, i) => {
        const syllable = reading.split(' ')[i] ?? '';
        return !official(ch).includes(syllable) && !record?.get(ch)?.[0].includes(syllable);
      }),
    );
    expect(unknown).toEqual([]);
  });
});
