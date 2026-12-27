import { computed, signal } from '@preact/signals';
import {
  DEFAULT_SUGGEST,
  FIT_PRESETS,
  type FitPresetId,
  type Gender,
  type NameSelection,
  parseTerms,
  type ReadingChoices,
  readingKey,
  type SuggestOptions,
} from '../../engine/name';
import { birth } from '../chartState';
import { nameInput, nameSelection } from '../share';

/** Characters and pinyin to avoid, as typed (see `parseTerms`). */
export { nameSelection };
export const avoidText = signal('');

export const suggestOptions = signal<SuggestOptions>(DEFAULT_SUGGEST);

export const avoidTerms = computed(() => parseTerms(avoidText.value));

/** Readings the user picked for characters that have several. */
export const readingChoices = signal<ReadingChoices>({});

export function chooseReading(index: number, ch: string, reading: string): void {
  readingChoices.value = { ...readingChoices.value, [readingKey(index, ch)]: reading };
}

export const setSurname = (surname: string): void => {
  nameInput.value = { ...nameInput.value, surname };
};
export const setGiven = (given: string): void => {
  nameInput.value = { ...nameInput.value, given };
};

export function setNameEnabled(id: string, on: boolean): void {
  const cur = nameSelection.value;
  const rest = cur.enabled.filter((e) => e !== id);
  nameSelection.value = { ...cur, enabled: on ? [...rest, id] : rest };
}
export function setNameWeight(id: string, weight: number): void {
  const cur = nameSelection.value;
  nameSelection.value = {
    ...cur,
    weights: { ...cur.weights, [id]: Math.min(100, Math.max(0, weight)) },
  };
}
export function setNameParam(id: string, key: string, value: unknown): void {
  const cur = nameSelection.value;
  nameSelection.value = {
    ...cur,
    params: { ...cur.params, [id]: { ...cur.params[id], [key]: value } },
  };
}
export function setNameVeto(veto: NameSelection['veto']): void {
  nameSelection.value = { ...nameSelection.value, veto };
}

/** Preset choices of the element-fit module: the two older modes, and the combined reading and its sources alone. */
export type FitChoice = FitPresetId | 'useful' | 'balance' | 'custom';

const FIT = 'element-fit';

/**
 * Applies a preset: the parameters it names are set, every other coverage parameter returns to its
 * default (a preset is a whole reading, not a patch on the last one), the scheme and the surname choices stay.
 */
export function applyFitChoice(choice: Exclude<FitChoice, 'custom'>): void {
  const cur = nameSelection.value;
  const keep: Record<string, unknown> = {};
  for (const key of ['scheme', 'includeSurname', 'useTiaohou', 'charWeight', 'scope']) {
    const v = cur.params[FIT]?.[key];
    if (v !== undefined) keep[key] = v;
  }
  const preset = FIT_PRESETS.find((p) => p.id === choice);
  const next = preset ? preset.params : { mode: choice };
  nameSelection.value = { ...cur, params: { ...cur.params, [FIT]: { ...keep, ...next } } };
}

/** `auto` follows the gender of the chart (none set: any). */
export type GenderChoice = 'auto' | Gender;
export const suggestGender = signal<GenderChoice>('auto');

/** The sex the suggestions are for: the choice, or the chart's gender for `auto`. */
export function resolvedGender(choice: GenderChoice = suggestGender.value): Gender {
  if (choice !== 'auto') return choice;
  const { gender } = birth.value;
  return gender === 'm' ? 'boy' : gender === 'f' ? 'girl' : 'any';
}
/** On: an edit of the preferred or avoided entries updates what is listed by itself. */
export const suggestLive = signal(true);
/** An input method (pinyin) is composing: what the inputs hold is not typed yet. */
export const composing = signal(false);
