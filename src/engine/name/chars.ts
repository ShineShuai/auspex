/** The character table (data/chars.json): strokes, radical, pinyin and element per character. */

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
  /** Element by the radical rule, the third-party table, or a manual override (0 wood .. 4 water). */
  elementRadical: number | null;
  elementTable: number | null;
  elementManual: number | null;
}

/**
 * auto: manual override, else the radical rule, else the table. radical: only the radical rule (and
 * overrides). table: the third-party table (and overrides).
 */
export type ElementScheme = 'auto' | 'radical' | 'table';

export interface ElementInfo {
  element: number | null;
  source: 'manual' | 'radical' | 'table' | null;
  /** The radical rule and the table both give an element and disagree. */
  contested: boolean;
}

export interface CharTable {
  size: number;
  get(ch: string): CharRecord | null;
  element(ch: string, scheme: ElementScheme): ElementInfo;
}

const known = (n: number | undefined): number | null => (n !== undefined && n >= 0 ? n : null);

export function createCharTable(doc: CharDoc): CharTable {
  const chars = Array.from(doc.c);
  for (const col of [doc.k, doc.m, doc.r, doc.p, doc.er, doc.et]) {
    if (col.length !== chars.length)
      throw new Error('chars: column length does not match the characters');
  }
  const index = new Map<string, number>();
  chars.forEach((ch, i) => {
    index.set(ch, i);
  });
  const get = (ch: string): CharRecord | null => {
    const i = index.get(ch);
    if (i === undefined) return null;
    return {
      ch,
      kangxi: doc.k[i] ?? 0,
      modern: doc.m[i] ?? 0,
      radical: doc.r[i] ?? 0,
      pinyin: doc.p[i] ?? '',
      elementRadical: known(doc.er[i]),
      elementTable: known(doc.et[i]),
      elementManual: known(doc.em?.[ch]),
    };
  };
  return {
    size: chars.length,
    get,
    element(ch, scheme) {
      const r = get(ch);
      if (!r) return { element: null, source: null, contested: false };
      const contested =
        r.elementRadical !== null &&
        r.elementTable !== null &&
        r.elementRadical !== r.elementTable;
      if (r.elementManual !== null)
        return { element: r.elementManual, source: 'manual', contested };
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

/** Loads data/chars.json on demand (a separate chunk in the app). */
export async function loadCharTable(): Promise<CharTable> {
  const { default: doc } = await import('../../../data/chars.json');
  return createCharTable(doc as CharDoc);
}
