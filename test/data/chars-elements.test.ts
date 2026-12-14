// The element files against their source table and the schools' written rules, not the generator.
import { describe, expect, it } from 'vitest';
import chars from '../../data/chars.json';
import source from '../../data/chars-elements.csv.gz?url&inline';
import core from '../../data/chars-elements.json';
import ext from '../../data/chars-elements-ext.json';
import standard from '../../data/chars-readings-8105.txt?raw';
import {
  createElementData,
  type ElementDoc,
  isSoundSchool,
  SCHOOLS,
  type School,
  soundElement,
} from '../../src/engine/name';

const packed = Uint8Array.from(atob(source.slice(source.indexOf(',') + 1)), (c) =>
  c.charCodeAt(0),
);
const unpacked = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'));
const raw = new Uint8Array(await new Response(unpacked).arrayBuffer());
const [head = [], ...rows] = new TextDecoder()
  .decode(raw) // drops the byte order mark
  .trim()
  .split(/\r?\n/)
  .map((line) => line.split(','));
const column = (name: string): number => {
  const at = head.indexOf(name);
  if (at < 0) throw new Error(`no column ${name}`);
  return at;
};
const CH = column('字');
const COLUMNS: Record<School, number> = {
  strokesKangxi: column('康熙笔画数理'),
  strokesModern: column('现代笔画数理'),
  radicalFull: column('部首五行'),
  sound: column('字音声母'),
  soundAll: column('字音声母_多读音'),
  soundHEarth: column('字音声母_h归土'),
  soundJqxWood: column('字音声母_jqx归木'),
  soundRFire: column('字音声母_r归火'),
  meaningBaidu: column('字义五行_百度汉语'),
  meaningZidian: column('字义五行_字典网'),
};
const WOOD = 0;
const FIRE = 1;
const EARTH = 2;
const METAL = 3;
const WATER = 4;
const elements = (cell: string): number[] =>
  cell
    .split('/')
    .filter(Boolean)
    .map((e) => '木火土金水'.indexOf(e))
    .sort();

const data = createElementData([core, ext] as ElementDoc[]);
const cell = (row: string[], at: number): string => row[at] ?? '';

/** Element of a reading's initial: 唇水 舌火 牙木 齿金 喉土. */
function initialElement(reading: string): number {
  const plain = reading.normalize('NFD').replace(/[^a-z]/g, '');
  if (/^[bpmf]/.test(plain)) return WATER;
  if (/^[dtnl]/.test(plain)) return FIRE;
  if (/^[gkh]/.test(plain)) return WOOD;
  if (/^[jqxrzcs]/.test(plain)) return METAL;
  return EARTH;
}
/** Element of a stroke count by its last digit: 12 wood, 34 fire, 56 earth, 78 metal, 90 water. */
const strokeElement = (n: number): number => Math.floor(((n + 9) % 10) / 2);

describe('data/chars-elements*.json', () => {
  it('covers every character of the source exactly once', () => {
    const all = [...Array.from(core.c), ...Array.from(ext.c)];
    expect(all.length).toBe(rows.length);
    expect(new Set(all).size).toBe(rows.length);
  });

  it('was built from the committed source', async () => {
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', raw));
    const sha = Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
    expect([core.meta.sha256, ext.meta.sha256]).toEqual([sha, sha]);
  });

  it('holds what the source says, for every character and school', () => {
    const wrong: string[] = [];
    for (const row of rows) {
      const ch = cell(row, CH);
      for (const school of SCHOOLS) {
        const want = elements(cell(row, COLUMNS[school])).join();
        if (data.elements(ch, school).join() !== want) wrong.push(`${ch} ${school}`);
      }
    }
    expect(wrong.slice(0, 5)).toEqual([]);
  });

  it('gives characters outside chars.json their strokes and first reading', () => {
    const known = new Set(Array.from(chars.c));
    const wrong: string[] = [];
    for (const row of rows) {
      const ch = cell(row, CH);
      if (known.has(ch)) continue;
      const x = data.extra(ch);
      const same =
        x?.kangxi === Number(cell(row, column('康熙笔画'))) &&
        x.modern === Number(cell(row, column('现代笔画'))) &&
        x.pinyin === (cell(row, column('读音')).split(' ')[0] ?? '');
      if (!same) wrong.push(ch);
    }
    expect(wrong.slice(0, 5)).toEqual([]);
  });

  it('follows the sound and stroke rules in the source', () => {
    const wrong: string[] = [];
    for (const row of rows) {
      const ch = cell(row, CH);
      const reading = cell(row, column('读音')).split(' ')[0] ?? '';
      const sound = cell(row, COLUMNS.sound);
      if (reading && sound && elements(sound)[0] !== initialElement(reading)) wrong.push(ch);
      const strokes = Number(cell(row, column('康熙笔画')));
      const numerology = cell(row, COLUMNS.strokesKangxi);
      if (numerology && elements(numerology)[0] !== strokeElement(strokes)) wrong.push(ch);
    }
    expect(wrong.slice(0, 5)).toEqual([]);
  });

  it('lists the reading chars.json gives every GB 2312 character, radical forms aside', () => {
    const readings = new Map(
      rows.map((row) => [cell(row, CH), cell(row, column('读音')).split(' ')]),
    );
    const reading = new Map(Array.from(chars.c).map((ch, i) => [ch, chars.p[i] ?? '']));
    const unlisted = Array.from(chars.g1 + chars.g2).filter(
      (ch) => !readings.get(ch)?.includes(reading.get(ch) ?? ''),
    );
    expect(unlisted.sort()).toEqual(['忄', '扌', '氵', '艹'].sort());
  });

  it('has every reading the table lists on offer in chars.json', () => {
    const others: Record<string, string> = chars.a;
    const offered = new Map(
      Array.from(chars.c).map((ch, i) => [ch, [chars.p[i], ...(others[ch]?.split(' ') ?? [])]]),
    );
    const missing = rows.flatMap((row) => {
      const have = offered.get(cell(row, CH));
      const listed = cell(row, column('读音')).split(' ').filter(Boolean);
      return have && !listed.every((r) => have.includes(r)) ? [cell(row, CH)] : [];
    });
    expect(missing.slice(0, 5)).toEqual([]);
  });

  it('departs from the 8105 list only where it is unsure (->) or stands alone', () => {
    const listed = new Map(
      rows.map((row) => [cell(row, CH), cell(row, column('读音')).split(' ')]),
    );
    const reading = new Map(Array.from(chars.c).map((ch, i) => [ch, chars.p[i] ?? '']));
    const entries = [...standard.matchAll(/^U\+([0-9A-F]+):\s*([^\s#,]+)[^#\n]*#(.*)$/gm)];
    expect(entries.length).toBeGreaterThan(8000);
    const departures = entries.flatMap(([, hex = '', wanted = '', note = '']) => {
      const ch = String.fromCodePoint(Number.parseInt(hex, 16));
      const usual = reading.get(ch);
      const toned = /[\u0304\u0301\u030c\u0300]/.test(wanted.normalize('NFD'));
      if (!usual || !toned || usual === wanted) return [];
      return [{ ch, excused: note.includes('->') || !listed.get(ch)?.includes(wanted) }];
    });
    expect(departures.filter((d) => !d.excused)).toEqual([]);
    expect(departures.length).toBeLessThan(90);
  });

  it('has the sound rule the engine applies to surname readings', () => {
    const wrong: string[] = [];
    const sound = SCHOOLS.filter(isSoundSchool).filter((s) => s !== 'soundAll');
    for (const row of rows) {
      const reading = cell(row, column('读音')).split(' ')[0] ?? '';
      for (const school of sound) {
        const listed = elements(cell(row, COLUMNS[school]))[0];
        if (reading && listed !== undefined && soundElement(reading, school) !== listed) {
          wrong.push(`${cell(row, CH)} ${school}`);
        }
      }
    }
    expect(wrong.slice(0, 5)).toEqual([]);
  });

  it('agrees with the radical rule of chars.json where both speak', () => {
    let both = 0;
    let same = 0;
    Array.from(chars.c).forEach((ch, i) => {
      const rule = chars.er[i] ?? -1;
      const full = data.elements(ch, 'radicalFull')[0];
      if (rule < 0 || full === undefined) return;
      both++;
      if (rule === full) same++;
    });
    expect(both).toBeGreaterThan(3000);
    expect(same / both).toBeGreaterThan(0.99);
  });
});
