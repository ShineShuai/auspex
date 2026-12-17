/**
 * Five-element schools: what each tradition says about a character (data/chars-elements*.json,
 * written by tools/gen_chars_elements.py).
 */

export const SCHOOLS = [
  'strokesKangxi',
  'strokesModern',
  'radicalFull',
  'sound',
  'soundAll',
  'soundHEarth',
  'soundJqxWood',
  'soundRFire',
  'meaningBaidu',
  'meaningZidian',
] as const;
export type School = (typeof SCHOOLS)[number];

/**
 * The order `auto` asks the schools in; the first with a value decides. The radical comes first, as in the
 * apps that tell how they decide; the first meaning list is the one that follows the radical where the two
 * lists differ; the sound covers every character.
 */
export const AUTO_ORDER: readonly School[] = [
  'radicalFull',
  'meaningZidian',
  'meaningBaidu',
  'sound',
];

export const isSchool = (s: string): s is School => (SCHOOLS as readonly string[]).includes(s);

export type SoundSchool = Extract<School, `sound${string}`>;
export const isSoundSchool = (s: School): s is SoundSchool => s.startsWith('sound');

const WOOD = 0;
const FIRE = 1;
const EARTH = 2;
const METAL = 3;
const WATER = 4;

/** The two schools whose disagreement marks a character as contested: the first two of `AUTO_ORDER`. */
export const DISPUTE_SCHOOLS = ['radicalFull', 'meaningZidian'] as const;

/** Element of a stroke count by its last digit: 12 wood, 34 fire, 56 earth, 78 metal, 90 water. */
export const strokeElement = (strokes: number): number => Math.floor(((strokes + 9) % 10) / 2);

/** Element of a reading's initial (唇水 舌火 牙木 齿金 喉土), with each variant's one change. */
export function soundElement(reading: string, school: SoundSchool): number {
  const plain = reading.normalize('NFD').replace(/[^a-z]/g, '');
  if (school === 'soundHEarth' && plain.startsWith('h')) return EARTH;
  if (school === 'soundJqxWood' && /^[jqx]/.test(plain)) return WOOD;
  if (school === 'soundRFire' && plain.startsWith('r')) return FIRE;
  if (/^[bpmf]/.test(plain)) return WATER;
  if (/^[dtnl]/.test(plain)) return FIRE;
  if (/^[gkh]/.test(plain)) return WOOD;
  if (/^[jqxrzcs]/.test(plain)) return METAL;
  return EARTH;
}

/** Columnar document: see the generator for the encoding. */
export interface ElementDoc {
  schools: string[];
  c: string;
  /** The distinct school tuples, one character (an element bit mask) per school. */
  t: string;
  /** Two characters per entry of `c`: which tuple it has. */
  i: string;
  /** Strokes and a reading for characters data/chars.json lacks (`c` absent = all of them). */
  x: { c?: string; k: string; m: string; p: string };
}

export interface ExtraRecord {
  kangxi: number;
  modern: number;
  pinyin: string;
}

export interface ElementData {
  /** The elements (0 wood .. 4 water) a school gives; empty = no entry. */
  elements(ch: string, school: School): number[];
  extra(ch: string): ExtraRecord | null;
}

const ALPHABET = Array.from({ length: 94 }, (_, n) => String.fromCharCode(33 + n))
  .filter((c) => c !== '"' && c !== '\\')
  .join('');
const decode = (c: string | undefined): number => Math.max(0, ALPHABET.indexOf(c ?? '!'));

export function createElementData(docs: readonly ElementDoc[]): ElementData {
  const tuples = new Map<string, string>();
  const extras = new Map<string, ExtraRecord>();
  for (const doc of docs) {
    if (doc.schools.join() !== SCHOOLS.join()) throw new Error('elements: unexpected schools');
    const chars = Array.from(doc.c);
    if (doc.i.length !== chars.length * 2) throw new Error('elements: index length mismatch');
    chars.forEach((ch, n) => {
      const at = decode(doc.i[2 * n]) * ALPHABET.length + decode(doc.i[2 * n + 1]);
      tuples.set(ch, doc.t.slice(at * SCHOOLS.length, (at + 1) * SCHOOLS.length));
    });
    const readings = doc.x.p.split('|');
    Array.from(doc.x.c ?? doc.c).forEach((ch, n) => {
      extras.set(ch, {
        kangxi: decode(doc.x.k[n]),
        modern: decode(doc.x.m[n]),
        pinyin: readings[n] ?? '',
      });
    });
  }
  return {
    elements(ch, school) {
      const tuple = tuples.get(ch);
      if (!tuple) return [];
      const mask = decode(tuple[SCHOOLS.indexOf(school)]);
      return [0, 1, 2, 3, 4].filter((e) => mask & (1 << e));
    },
    extra: (ch) => extras.get(ch) ?? null,
  };
}
