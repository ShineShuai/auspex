import { type CharDoc, createCharTable } from '../../src/engine/name';

export interface TinyChar {
  ch: string;
  /** Kangxi strokes. */
  k: number;
  /** Pinyin with tone mark. */
  p: string;
  er?: number;
  et?: number;
}

/** A hand-written character table, so expectations can be worked out by hand. */
export function tinyTable(chars: TinyChar[], em: Record<string, number> = {}) {
  const doc: CharDoc = {
    c: chars.map((x) => x.ch).join(''),
    k: chars.map((x) => x.k),
    m: chars.map((x) => x.k),
    r: chars.map(() => 0),
    p: chars.map((x) => x.p),
    er: chars.map((x) => x.er ?? -1),
    et: chars.map((x) => x.et ?? -1),
    ...(Object.keys(em).length > 0 ? { em } : {}),
  };
  return createCharTable(doc);
}
