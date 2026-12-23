import type { Step } from '../receipt';
import type { CharRecord, CharTable } from './chars';
import type { NameChart } from './chart';
import { surnameChars } from './surname';

export interface NameInput {
  surname: string;
  given: string;
}

export interface NameChar {
  ch: string;
  role: 'surname' | 'given';
  /** Null when the character is not in the table. */
  record: CharRecord | null;
}

/** Readings the user picked for characters that have several, by `readingKey`. */
export type ReadingChoices = Readonly<Record<string, string>>;
export const readingKey = (index: number, ch: string): string => `${index}:${ch}`;

/** The characters with the picked readings; a reading the character does not have is ignored. */
export function applyReadings(chars: NameChar[], choices: ReadingChoices): NameChar[] {
  return chars.map((c, i) => {
    const pick = choices[readingKey(i, c.ch)];
    if (!pick || !c.record?.readings?.includes(pick)) return c;
    return { ...c, record: { ...c.record, pinyin: pick } };
  });
}

export interface NameContext {
  name: NameInput;
  /** Surname characters first, then the given name. */
  chars: NameChar[];
  table: CharTable;
  /** Null when no chart is available (modules that need it are skipped). */
  chart: NameChart | null;
  /** Characters and sounds (./terms.ts) to avoid: an elder's name, a taboo in the family. */
  avoid: string[];
  /** Preferred characters and sounds: they win over less specific avoided ones (`avoidedBy`). */
  keep?: readonly string[];
}

export interface Flag {
  id: string;
  /** `veto` flags cap the total when the selection asks for it. */
  severity: 'info' | 'warn' | 'veto';
  /** Indexes into NameContext.chars. */
  chars?: number[];
  data?: Record<string, number | string>;
}

export interface ScoreResult {
  /** 0-100. */
  score: number;
  parts: { id: string; score: number }[];
  flags: Flag[];
  trace: Step[];
}

export type NameInputIssue = 'surname-length' | 'given-length' | 'not-han';

/** Surname and given name of one or two Han characters each. */
export function buildNameContext(
  name: NameInput,
  table: CharTable,
  chart: NameChart | null,
  avoid: readonly string[] = [],
  readings: ReadingChoices = {},
): { ok: true; ctx: NameContext } | { ok: false; issue: NameInputIssue } {
  // NFC folds compatibility ideographs (pasted 樂 U+F914) to the character they stand for.
  const surname = Array.from(name.surname.normalize('NFC'));
  const given = Array.from(name.given.normalize('NFC'));
  if (surname.length < 1 || surname.length > 2) return { ok: false, issue: 'surname-length' };
  if (given.length < 1 || given.length > 2) return { ok: false, issue: 'given-length' };
  if (![...surname, ...given].every((c) => /^\p{Script=Han}$/u.test(c))) {
    return { ok: false, issue: 'not-han' };
  }
  const chars = applyReadings(
    [
      ...surnameChars(surname.join(''), table),
      ...given.map((ch) => ({ ch, role: 'given' as const, record: table.get(ch) })),
    ],
    readings,
  );
  return {
    ok: true,
    ctx: { name, chars, table, chart, avoid: avoid.map((c) => c.normalize('NFC')) },
  };
}
