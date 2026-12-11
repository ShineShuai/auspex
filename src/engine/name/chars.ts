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
  /** 1 or 2: the GB 2312 level of a character (1 = most common); 0 = not in GB 2312. */
  commonLevel(ch: string): 0 | 1 | 2;
  /** The characters of a GB 2312 level that are in the table. */
  common(level: 1 | 2): readonly string[];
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
  const level = new Map<string, 1 | 2>();
  const g1 = Array.from(doc.g1 ?? '');
  const g2 = Array.from(doc.g2 ?? '');
  for (const ch of g1) level.set(ch, 1);
  for (const ch of g2) level.set(ch, 2);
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
    commonLevel: (ch) => level.get(ch) ?? 0,
    common: (lv) => (lv === 1 ? g1 : g2),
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

export interface LoadedChars {
  /** The raw document (kept so a worker can be handed a copy instead of fetching its own). */
  doc: CharDoc;
  table: CharTable;
}

/**
 * A loader with a cache: the document is parsed once, a failed load is forgotten so that a retry
 * can succeed (a lazy chunk can fail after a redeploy or on a bad network).
 */
export function createCharLoader(importDoc: () => Promise<CharDoc>) {
  let cached: Promise<LoadedChars> | null = null;
  return {
    load(): Promise<LoadedChars> {
      if (!cached) {
        cached = importDoc().then((doc) => ({ doc, table: createCharTable(doc) }));
        cached.catch(() => {
          cached = null;
        });
      }
      return cached;
    },
  };
}

/** The app's loader: data/chars.json as a separate chunk, loaded on first use. */
export const charLoader = createCharLoader(async () => {
  const { default: doc } = await import('../../../data/chars.json');
  return doc as unknown as CharDoc;
});

export const loadChars = (): Promise<LoadedChars> => charLoader.load();
export const loadCharTable = async (): Promise<CharTable> => (await loadChars()).table;
