/**
 * The shortlist: names the user keeps to compare. Saved with the profile (`persist`), so it follows a profile
 * through switching, copying, deleting, the passphrase and a profile file; only the names are stored, the scores are
 * computed from the chart and the settings that are current.
 */
import { computed, signal } from '@preact/signals';
import { buildNameContext, preferredTerms, type ScoreReport, scoreName } from '../engine/name';
import { isRecord } from '../engine/share';
import { when } from './codec';
import {
  avoidTerms,
  nameChart,
  nameSelection,
  readingChoices,
  suggestOptions,
  tableState,
} from './nameState';
import { persist } from './profilesState';
import { nameInput } from './share';

export const MAX_SHORTLIST = 12;

export interface ShortName {
  surname: string;
  given: string;
}

const isShortName = (x: unknown): x is ShortName =>
  isRecord(x) &&
  typeof x.surname === 'string' &&
  typeof x.given === 'string' &&
  x.surname.length > 0 &&
  x.given.length > 0 &&
  x.surname.length <= 8 &&
  x.given.length <= 8;

export const isShortlist = (x: unknown): x is ShortName[] =>
  Array.isArray(x) && x.length <= MAX_SHORTLIST && x.every(isShortName);

export const shortlist = signal<ShortName[]>([]);
persist('shortlist', shortlist, when(isShortlist));

const same = (a: ShortName, b: ShortName): boolean =>
  a.surname === b.surname && a.given === b.given;

export const isShortlisted = (n: ShortName): boolean => shortlist.value.some((m) => same(m, n));

/** Adds the name, or removes it when it is there. False when the list is full and the name is new. */
export function toggleShortlist(n: ShortName): boolean {
  const list = shortlist.peek();
  if (list.some((m) => same(m, n))) {
    shortlist.value = list.filter((m) => !same(m, n));
    return true;
  }
  if (list.length >= MAX_SHORTLIST) return false;
  shortlist.value = [...list, { surname: n.surname, given: n.given }];
  return true;
}

export function removeFromShortlist(n: ShortName): void {
  shortlist.value = shortlist.peek().filter((m) => !same(m, n));
}

/** Puts a shortlisted name in the form, with the default readings of its characters. */
export function useShortName(n: ShortName): void {
  readingChoices.value = {};
  nameInput.value = { surname: n.surname, given: n.given };
}

export interface ShortRow {
  name: ShortName;
  /** Null when the name cannot be scored with the current chart (or the data has not loaded yet). */
  report: ScoreReport | null;
}

/** The shortlist scored like the typed name, best first; equal totals keep the order they were added in. */
export const shortlistRows = computed<ShortRow[]>(() => {
  const s = tableState.value;
  const rows = shortlist.value.map((name): ShortRow => {
    if (s.status !== 'ready') return { name, report: null };
    const built = buildNameContext(
      name,
      s.table,
      nameChart.value,
      avoidTerms.value,
      readingChoices.value,
    );
    if (!built.ok) return { name, report: null };
    const ctx = { ...built.ctx, keep: preferredTerms(suggestOptions.value) };
    return { name, report: scoreName(ctx, nameSelection.value) };
  });
  return rows
    .map((row, i) => ({ row, i }))
    .sort((a, b) => (b.row.report?.total ?? -1) - (a.row.report?.total ?? -1) || a.i - b.i)
    .map(({ row }) => row);
});
