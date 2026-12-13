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
  /** Set when a surname is read differently from the character's usual reading. */
  reading?: string;
}

export interface NameContext {
  name: NameInput;
  /** Surname characters first, then the given name. */
  chars: NameChar[];
  table: CharTable;
  /** Null when no chart is available (modules that need it are skipped). */
  chart: NameChart | null;
  /** Characters the user wants to avoid (an elder's name, a taboo in the family). */
  avoid: string[];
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
): { ok: true; ctx: NameContext } | { ok: false; issue: NameInputIssue } {
  const surname = Array.from(name.surname);
  const given = Array.from(name.given);
  if (surname.length < 1 || surname.length > 2) return { ok: false, issue: 'surname-length' };
  if (given.length < 1 || given.length > 2) return { ok: false, issue: 'given-length' };
  if (![...surname, ...given].every((c) => /^\p{Script=Han}$/u.test(c))) {
    return { ok: false, issue: 'not-han' };
  }
  const chars: NameChar[] = [
    ...surnameChars(name.surname, table),
    ...given.map((ch) => ({ ch, role: 'given' as const, record: table.get(ch) })),
  ];
  return { ok: true, ctx: { name, chars, table, chart, avoid: [...avoid] } };
}
