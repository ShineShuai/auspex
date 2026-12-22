/** The character table (data/chars.json): strokes, radical, pinyin and element per character. */
import strokeFixes from '../../../data/chars-strokes.json';
import {
  AUTO_ORDER,
  createElementData,
  DISPUTE_SCHOOLS,
  type ElementDoc,
  isSchool,
  isSoundSchool,
  type School,
  soundElement,
  strokeElement,
} from './schools';

/** Columnar document written by tools/gen_chars.mjs. */
export interface CharDoc {
  c: string;
  k: number[];
  m: number[];
  r: number[];
  p: string[];
  er: number[];
  et: number[];
  em?: Record<string, number>;
  /** Other readings of characters that have several, space separated. */
  a?: Record<string, string>;
  /** GB 2312 level 1 (3755 most common) and level 2 (3008) characters, as strings. */
  g1?: string;
  g2?: string;
}

export interface CharRecord {
  ch: string;
  /** Kangxi strokes (康熙笔画): the radical counts in its full form (氵 = 水 = 4). */
  kangxi: number;
  /** Modern total strokes (Unihan kTotalStrokes); 0 = unknown. */
  modern: number;
  /** Kangxi radical number 1-214; 0 = unknown. */
  radical: number;
  pinyin: string;
  /** Set when the character has several readings: the default first. */
  readings?: string[];
  /** Element by the radical rule, the third-party table, or a manual override (0 wood .. 4 water). */
  elementRadical: number | null;
  elementTable: number | null;
  elementManual: number | null;
}

/**
 * auto: manual override, else the schools in `AUTO_ORDER`, the first with a value (the radical rule and the
 * table below only when no element data is loaded). radical: only the radical rule (and overrides).
 * table: the third-party table (and overrides). A school name: what that school says (and overrides).
 */
export type ElementScheme = 'auto' | 'radical' | 'table' | School;

export interface ElementInfo {
  element: number | null;
  /** Every element, set only when the school gives more than one. */
  elements?: number[];
  source: 'manual' | 'radical' | 'table' | School | null;
  /** The radical rule and the table both give an element and disagree. */
  contested: boolean;
}

export interface CharTable {
  size: number;
  /** 1 or 2: the GB 2312 level of a character (1 = most common); 0 = not in GB 2312. */
  commonLevel(ch: string): 0 | 1 | 2;
  /** The characters of a GB 2312 level that are in the table. */
  common(level: 1 | 2): readonly string[];
  get(ch: string): CharRecord | null;
  /**
   * The elements one school gives; empty when it has no entry or the data is not loaded.
   * `reading` replaces the character's own for the sound schools (surname readings).
   */
  school(ch: string, school: School, reading?: string): number[];
  element(ch: string, scheme: ElementScheme, reading?: string): ElementInfo;
}

const known = (n: number | undefined): number | null => (n !== undefined && n >= 0 ? n : null);

export function createCharTable(doc: CharDoc, elementDocs: readonly ElementDoc[] = []): CharTable {
  const schools = createElementData(elementDocs);
  const chars = Array.from(doc.c);
  for (const col of [doc.k, doc.m, doc.r, doc.p, doc.er, doc.et]) {
    if (col.length !== chars.length)
      throw new Error('chars: column length does not match the characters');
  }
  const index = new Map<string, number>();
  chars.forEach((ch, i) => {
    index.set(ch, i);
  });
  const level = new Map<string, 1 | 2>();
  const g1 = Array.from(doc.g1 ?? '');
  const g2 = Array.from(doc.g2 ?? '');
  for (const ch of g1) level.set(ch, 1);
  for (const ch of g2) level.set(ch, 2);
  const read = (ch: string): CharRecord | null => {
    const i = index.get(ch);
    if (i === undefined) {
      // A character only the element data knows: no radical rule, table element or override.
      const extra = schools.extra(ch);
      return (
        extra && {
          ch,
          ...extra,
          radical: 0,
          elementRadical: null,
          elementTable: null,
          elementManual: null,
        }
      );
    }
    return {
      ch,
      kangxi: doc.k[i] ?? 0,
      modern: doc.m[i] ?? 0,
      radical: doc.r[i] ?? 0,
      pinyin: doc.p[i] ?? '',
      ...(doc.a?.[ch] && { readings: [doc.p[i] ?? '', ...doc.a[ch].split(' ')] }),
      elementRadical: known(doc.er[i]),
      elementTable: known(doc.et[i]),
      elementManual: known(doc.em?.[ch]),
    };
  };
  // A search asks for the same records millions of times; nobody changes one (a picked reading copies it).
  const records = new Map<string, CharRecord | null>();
  const get = (ch: string): CharRecord | null => {
    let record = records.get(ch);
    if (record === undefined) {
      record = read(ch);
      records.set(ch, record);
    }
    return record;
  };
  const elementsOf = (ch: string, school: School, reading?: string): number[] => {
    // Where the stroke count was corrected, the element table still has the old count or none.
    const fixed = (strokeFixes.kangxi as Record<string, number>)[ch];
    if (school === 'strokesKangxi' && fixed !== undefined) return [strokeElement(fixed)];
    const listed = schools.elements(ch, school);
    if (!reading || !isSoundSchool(school) || listed.length === 0) return listed;
    const own = soundElement(reading, school);
    // All readings: keep the others, with this one first.
    return school === 'soundAll' ? [own, ...listed.filter((e) => e !== own)] : [own];
  };
  /**
   * Do the two schools that come first in `auto` give different elements? Without element data (a
   * table built from chars.json alone) the radical rule and the third-party table stand in.
   */
  const isContested = (ch: string, r: CharRecord): boolean => {
    if (elementDocs.length === 0) {
      return (
        r.elementRadical !== null && r.elementTable !== null && r.elementRadical !== r.elementTable
      );
    }
    const [a, b] = DISPUTE_SCHOOLS.map((school) => schools.elements(ch, school)[0]);
    return a !== undefined && b !== undefined && a !== b;
  };
  const fromSchool = (ch: string, school: School, reading?: string): ElementInfo | null => {
    const all = elementsOf(ch, school, reading);
    // With several readings, the primary reading's element leads.
    const primary =
      school === 'soundAll' && !reading ? schools.elements(ch, 'sound')[0] : undefined;
    const element = primary ?? all[0];
    if (element === undefined) return null;
    const info: ElementInfo = { element, source: school, contested: false };
    return all.length > 1 ? { ...info, elements: all } : info;
  };
  return {
    size: chars.length,
    school: elementsOf,
    get,
    commonLevel: (ch) => level.get(ch) ?? 0,
    common: (lv) => (lv === 1 ? g1 : g2),
    element(ch, scheme, reading) {
      const r = get(ch);
      if (!r) return { element: null, source: null, contested: false };
      if (isSchool(scheme) && r.elementManual === null) {
        return (
          fromSchool(ch, scheme, reading) ?? { element: null, source: null, contested: false }
        );
      }
      const contested = isContested(ch, r);
      if (r.elementManual !== null)
        return { element: r.elementManual, source: 'manual', contested };
      if (scheme === 'auto') {
        for (const school of AUTO_ORDER) {
          const info = fromSchool(ch, school, reading);
          if (info) return { ...info, contested };
        }
      }
      // Here only when the element data is not loaded (or for the two older schemes).
      if (scheme !== 'table' && r.elementRadical !== null) {
        return { element: r.elementRadical, source: 'radical', contested };
      }
      if (scheme !== 'radical' && r.elementTable !== null) {
        return { element: r.elementTable, source: 'table', contested };
      }
      return { element: null, source: null, contested };
    },
  };
}

export interface LoadedChars {
  /** The raw documents (kept so a worker can be handed copies instead of fetching its own). */
  doc: CharDoc;
  elements: ElementDoc[];
  table: CharTable;
}

/**
 * A loader with a cache: the document is parsed once, a failed load is forgotten so that a retry
 * can succeed (a lazy chunk can fail after a redeploy or on a bad network).
 */
export function createCharLoader(
  importDoc: () => Promise<CharDoc>,
  importElements?: () => Promise<ElementDoc>,
) {
  let cached: Promise<LoadedChars> | null = null;
  return {
    load(): Promise<LoadedChars> {
      if (!cached) {
        cached = Promise.all([importDoc(), importElements?.()]).then(([doc, core]) => {
          const elements = core ? [core] : [];
          return { doc, elements, table: createCharTable(doc, elements) };
        });
        cached.catch(() => {
          cached = null;
        });
      }
      return cached;
    },
  };
}

/** The app's loader: the character data as separate chunks, loaded on first use. */
export const charLoader = createCharLoader(
  async () => {
    const { default: doc } = await import('../../../data/chars.json');
    return doc as unknown as CharDoc;
  },
  async () => {
    const { default: doc } = await import('../../../data/chars-elements.json');
    return doc as unknown as ElementDoc;
  },
);

/** Rare characters (CJK extensions): fetched only when one is typed. */
export const loadElementsExt = async (): Promise<ElementDoc> => {
  const { default: doc } = await import('../../../data/chars-elements-ext.json');
  return doc as unknown as ElementDoc;
};

export const loadChars = (): Promise<LoadedChars> => charLoader.load();
export const loadCharTable = async (): Promise<CharTable> => (await loadChars()).table;
