import { computed } from '@preact/signals';
import { canonicalJson } from '../../engine/hash';
import {
  preferredTerms,
  type ReadingChoices,
  type SuggestOptions,
  type SuggestRequest,
} from '../../engine/name';
import { nameInput } from '../share';
import {
  avoidTerms,
  nameSelection,
  readingChoices,
  resolvedGender,
  suggestOptions,
} from './inputs';
import { nameChart, nameView } from './score';

/** The picked readings of the surname's characters: the only ones a search uses. */
export function surnameReadings(): ReadingChoices {
  const family = Array.from(nameInput.value.surname).length;
  return Object.fromEntries(
    Object.entries(readingChoices.value).filter(([key]) => Number.parseInt(key, 10) < family),
  );
}

/** The question the inputs ask now. */
export function currentRequest(): SuggestRequest {
  return {
    surname: nameInput.value.surname,
    readings: surnameReadings(),
    chart: nameChart.value,
    avoid: avoidTerms.value,
    selection: nameSelection.value,
    options: { ...suggestOptions.value, gender: resolvedGender() },
  };
}

/** The inputs can be searched: a usable surname and a chart. */
export const canSuggest = computed(() => {
  const view = nameView.value;
  const usable = view.kind === 'ok' || (view.kind === 'invalid' && view.issue === 'given-length');
  return usable && nameChart.value !== null;
});

export const termsOf = (avoid: readonly string[], options: SuggestOptions): string =>
  canonicalJson([avoid, preferredTerms(options)]);

/** A request without its preferred and avoided entries: a search that differs only in those refines the list. */
export function baseOf({ avoid: _, options, ...rest }: SuggestRequest): string {
  const { prefer: _prefer, ...other } = options;
  return canonicalJson({ ...rest, options: other });
}

/** `next` differs from `prev` in the preferred or avoided entries and in nothing else. */
export const refines = (prev: SuggestRequest, next: SuggestRequest): boolean =>
  baseOf(prev) === baseOf(next) &&
  termsOf(prev.avoid, prev.options) !== termsOf(next.avoid, next.options);

export const requestKey = computed(() => canonicalJson(currentRequest()));
export const baseKey = computed(() => baseOf(currentRequest()));
export const termsKey = computed(() => termsOf(avoidTerms.value, suggestOptions.value));
