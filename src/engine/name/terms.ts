/**
 * What the avoid and prefer inputs hold: characters, and sounds written in pinyin. `ming` is that
 * syllable in any tone, `ming2` or `míng` in the second tone only; ü is written ü or v (`lue` is
 * read as `lüe`). Everything else separates.
 */
import { parsePinyin } from './pinyin';

const HAN = /^\p{Script=Han}$/u;
/** One character, or one syllable with its optional tone digit. */
const TOKEN = /\p{Script=Han}|[\p{Script=Latin}\p{M}]+[1-5]?/gu;

export const isSound = (term: string): boolean => !HAN.test(term);

/** A sound as `ming` or `ming2`; a word that is not pinyin stays as typed and matches nothing. */
function soundTerm(word: string): string {
  const digit = /[1-5]$/.exec(word)?.[0];
  const syllable = parsePinyin(digit ? word.slice(0, -1) : word);
  if (!syllable) return word;
  const marked = syllable.tone === 5 ? '' : String(syllable.tone);
  // lüe and nüe are often typed without the dots
  const base = syllable.base.replace(/^([ln])ue$/, '$1ve');
  return `${base}${digit ?? marked}`;
}

/** The terms of a typed text, once each, in the order typed. */
export function parseTerms(text: string): string[] {
  // NFKC: full-width letters and digits from a Chinese input method, and compatibility ideographs.
  const words = text.normalize('NFKC').match(TOKEN) ?? [];
  return [...new Set(words.map((w) => (isSound(w) ? soundTerm(w) : w)))];
}

/** The typed text with the character at its end, unless it already holds it. */
export const addChar = (text: string, ch: string): string =>
  parseTerms(text).includes(ch) ? text : `${text.trim()} ${ch}`.trim();

/** The typed text without the character, however often it was typed. */
export function dropChar(text: string, ch: string): string {
  if (!parseTerms(text).includes(ch)) return text; // leave what the user typed as it is
  return text.normalize('NFKC').replaceAll(ch, '').replace(/\s+/g, ' ').trim();
}

/** The term that a character with these readings meets, or undefined. */
export function termMet(
  terms: readonly string[],
  ch: string,
  readings: readonly string[],
): string | undefined {
  if (terms.includes(ch)) return ch;
  for (const pinyin of readings) {
    const s = parsePinyin(pinyin);
    const met = s && [`${s.base}${s.tone}`, s.base].find((t) => terms.includes(t));
    if (met) return met;
  }
  return undefined;
}

/**
 * The avoid-list entry a character meets, or undefined. Where the preferred entries (`keep`) clash
 * with the list, the more specific one wins, and between equals the preferred one: a preferred
 * character is never avoided, and a character usually read `ming2` is not caught by `ming` when
 * `ming2` is preferred. `readings` has the usual reading first.
 */
export function avoidedBy(
  { avoid, keep = [] }: { avoid: readonly string[]; keep?: readonly string[] },
  ch: string,
  readings: readonly string[],
): string | undefined {
  if (avoid.length === 0 || keep.includes(ch)) return undefined;
  const usual = parsePinyin(readings[0] ?? '');
  const lifted = usual && keep.includes(`${usual.base}${usual.tone}`) ? usual.base : undefined;
  const applies = avoid.filter((term) => term !== lifted && !keep.includes(term));
  return termMet(applies, ch, readings);
}
