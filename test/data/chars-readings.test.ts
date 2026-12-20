// The readings in chars.json against the official dictionaries (pinyin-data fields of Unihan).
import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import standard from '../../data/chars-readings-8105.txt?raw';
import all from '../../data/chars-readings-all.txt?raw';
import fixes from '../../data/chars-readings-fixes.json';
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

// The rulings by hand (data/chars-readings-fixes.json): Dev A's report A-R13 (194 defaults the 8105 list
// itself marks to be verified; 87 of them GB 2312 level 1).
describe('readings ruled by hand', () => {
  const levelOne = Array.from(chars.g1 ?? '');
  const levelTwo = Array.from(chars.g2 ?? '');
  const ruled = new Set(Object.keys(fixes.readings));
  const kept = new Set(Array.from(fixes.kept));
  const keptTwo = new Set(Array.from(fixes.keptLevel2));
  /** The GB 2312 characters of a level that the list flags (`->` or `?->`) and whose default is still the listed value. */
  const flagged = (level: string[]) =>
    level.filter((ch) => {
      const [[listed = ''], note = ''] = list8105?.get(ch) ?? [[], ''];
      return note.includes('->') && defaults.get(ch) === listed;
    });

  it('makes every ruling the default and keeps the old default selectable', () => {
    for (const [ch, reading] of Object.entries(fixes.readings)) {
      expect(defaults.get(ch), ch).toBe(reading);
      if (list8105?.has(ch)) {
        const [[listed = '']] = list8105.get(ch) ?? [[]];
        expect(offered(ch), ch).toContain(listed);
      }
    }
  });

  it('has a ruling for every level 1 character the list flags and the default still follows', () => {
    // The list flags `x -> y`; the default is still x. Each such character is ruled (changed or kept).
    const open = levelOne.filter((ch) => {
      const [[listed = ''], note = ''] = list8105?.get(ch) ?? [[], ''];
      return note.includes('->') && defaults.get(ch) === listed && !ruled.has(ch) && !kept.has(ch);
    });
    expect(open).toEqual([]);
  });

  it('has a ruling for every level 2 character the list flags and the default still follows', () => {
    expect(flagged(levelTwo).filter((ch) => !ruled.has(ch) && !keptTwo.has(ch))).toEqual([]);
  });

  it('keeps the two lists apart and inside their level', () => {
    expect([...kept].filter((ch) => ruled.has(ch))).toEqual([]);
    expect([...kept].filter((ch) => !levelOne.includes(ch))).toEqual([]);
    expect(kept.size).toBe(84); // 76 flagged `->` and 8 disputed `?->`
    expect([...keptTwo].filter((ch) => ruled.has(ch) || kept.has(ch))).toEqual([]);
    expect([...keptTwo].filter((ch) => !levelTwo.includes(ch))).toEqual([]);
    expect(keptTwo.size).toBe(92); // 89 flagged `->` and 3 disputed `?->`
  });

  it('rules 佛 fó and 似 sì, and 19 level 2 characters (and 珩, ruled before), from the list flag, the standard table and usage', () => {
    const level2 = [...ruled].filter((ch) => levelTwo.includes(ch));
    expect(level2.sort().join('')).toBe(
      Array.from('伽剌呷嗄嘬坻孱珩珲窨綮纥菟虺遛酢酾铍铤隗').sort().join(''),
    );
    expect(ruled.has('佛') && ruled.has('似')).toBe(true);
  });

  // Where the standard table (TGHZ2013) lists one reading and it is the one the list flags, the ruling is that reading.
  it.each([
    ['隗', 'wěi'],
    ['窨', 'yìn'],
    ['遛', 'liù'],
    ['铍', 'pí'],
    ['铤', 'tǐng'],
    ['菟', 'tù'],
    ['虺', 'huǐ'],
    ['孱', 'chán'],
    ['珲', 'hún'],
    ['伽', 'jiā'],
    ['佛', 'fó'],
    ['似', 'sì'],
  ])('reads %s as %s by default, and keeps the listed reading selectable', (ch, reading) => {
    expect(defaults.get(ch)).toBe(reading);
    const [[listed = '']] = list8105?.get(ch) ?? [[]];
    expect(offered(ch)).toContain(listed);
  });

  it('leaves where the standard table agrees with the listed default (掴 guāi, 晟 chéng, 仡 gē)', () => {
    expect(defaults.get('掴')).toBe('guāi');
    expect(defaults.get('晟')).toBe('chéng');
    expect(defaults.get('仡')).toBe('gē');
    expect(['掴', '晟', '仡'].every((ch) => keptTwo.has(ch))).toBe(true);
  });

  it('gives every changed ruling a reason', () => {
    const why = fixes.why as Record<string, string>;
    expect(Object.keys(fixes.readings).filter((ch) => !why[ch])).toEqual([]);
  });

  // A neutral tone as the default breaks the tone checks: only these listed ones remain (a particle).
  it('leaves only particles with a neutral default among GB 2312 level 1', () => {
    const neutral = levelOne.filter(
      (ch) => !/[\u0304\u0301\u030c\u0300]/.test((defaults.get(ch) ?? '').normalize('NFD')),
    );
    expect([...neutral].sort().join('')).toBe([...'的嘛么们呢着'].sort().join(''));
  });
});
