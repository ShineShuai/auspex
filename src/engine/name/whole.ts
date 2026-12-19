/**
 * Whole given names: which ones people really have, how many, and the share of men (data/chars-names-whole.json,
 * the CHGAT dataset of Pan et al., AAAI 2023: names of company registrants, counts from a Guangdong government
 * service, so mostly adults in one province). Characters carry a sex tendency, but a name can differ from its
 * characters (胜男 is a girl's name) and 浩宇 is not 宇浩: this is the evidence for the name as a whole.
 */

/** A whole name's record: `n` people or more, `g` the share of men on a scale of -100 (all women) to 100 (all men). */
export interface NameUse {
  n: number;
  g: number;
}

export interface WholeNamesDoc {
  chars: string;
  /** Base64 of `chars.length` squared bytes; see `tools/gen_chars_names_whole.py`. */
  m: string;
  one: Record<string, number>;
  meta: { minPeople: number };
}

export interface WholeNames {
  /** The record of a one- or two-character given name, or undefined where the data has none (fewer than 50 people). */
  get(given: string): NameUse | undefined;
  /** How many names the table holds. */
  readonly size: number;
}

const SHARES = 16;

function decode(byte: number, minPeople: number): NameUse | undefined {
  if (byte === 0) return undefined;
  const code = byte - 1;
  const sizeClass = Math.floor(code / SHARES);
  const share = code % SHARES;
  return {
    n: minPeople * 2 ** sizeClass,
    g: Math.round((share * 200) / (SHARES - 1) - 100),
  };
}

/** Reads the document once: the table is a plain byte array, a lookup is two rank lookups and an index. */
export function parseWholeNames(doc: WholeNamesDoc): WholeNames {
  const text = atob(doc.m);
  const bytes = Uint8Array.from(text, (c) => c.charCodeAt(0));
  const rank = new Map(Array.from(doc.chars).map((ch, i) => [ch, i]));
  const side = rank.size;
  if (bytes.length !== side * side)
    throw new Error('chars-names-whole: the table does not fit its characters');
  const { minPeople } = doc.meta;
  let size = Object.keys(doc.one).length;
  for (const b of bytes) if (b !== 0) size++;
  return {
    size,
    get(given) {
      const chars = Array.from(given);
      if (chars.length === 1) {
        const byte = doc.one[given];
        return byte === undefined ? undefined : decode(byte, minPeople);
      }
      const [a, b] = chars;
      if (chars.length !== 2 || a === undefined || b === undefined) return undefined;
      const i = rank.get(a);
      const j = rank.get(b);
      if (i === undefined || j === undefined) return undefined;
      return decode(bytes[i * side + j] ?? 0, minPeople);
    },
  };
}

/** The data as its own lazy chunk: it is fetched when the first suggestion is asked for. */
export async function loadWholeNamesDoc(): Promise<WholeNamesDoc> {
  const { default: doc } = await import('../../../data/chars-names-whole.json');
  return doc as unknown as WholeNamesDoc;
}
