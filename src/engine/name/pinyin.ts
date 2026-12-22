const TONE_MARK: Record<string, number> = { '\u0304': 1, '\u0301': 2, '\u030c': 3, '\u0300': 4 };

export interface Syllable {
  /** Lowercase ASCII without tone; ü is written v (lv, nv). */
  base: string;
  /** 1-4, or 5 for the neutral tone. */
  tone: number;
}

/** A search parses the same few readings millions of times. */
const parsed = new Map<string, Syllable | null>();

/** First reading of a pinyin string with tone marks ("zhōng", "lǜ"); null when it is not pinyin. */
export function parsePinyin(py: string): Syllable | null {
  let syllable = parsed.get(py);
  if (syllable === undefined) {
    syllable = parse(py);
    parsed.set(py, syllable);
  }
  return syllable;
}

function parse(py: string): Syllable | null {
  const first = py.trim().split(/[\s,]+/)[0] ?? '';
  let tone = 5;
  let base = '';
  for (const ch of first.replaceAll('ɑ', 'a').replaceAll('ɡ', 'g').normalize('NFD')) {
    const t = TONE_MARK[ch];
    if (t !== undefined) tone = t;
    else if (ch === '\u0308')
      base = `${base.slice(0, -1)}v`; // u + diaeresis = ü
    else if (/^[a-zA-Z]$/.test(ch)) base += ch.toLowerCase();
    else return null;
  }
  return base ? { base, tone } : null;
}
