import { computed } from '@preact/signals';
import {
  hasNumeral,
  listingOf,
  type NameSelection,
  type NumeralCount,
  nameRegistry,
  scoreName,
  totalOf,
} from '../../engine/name';
import { nameInput } from '../share';
import { nameSelection } from './inputs';
import { currentRequest } from './request';
import { nameView } from './score';
import { tableState } from './table';
import { wholeState } from './wholeNames';

/** What a search as the inputs stand would make of the typed name; null until that can be told. */
export const typedListing = computed(() => {
  const s = tableState.value;
  if (s.status !== 'ready' || nameView.value.kind !== 'ok') return null;
  const whole = wholeState.value;
  const names = whole.status === 'ready' ? whole.names : undefined;
  return listingOf(s.table, currentRequest(), nameInput.value.given, names);
});

/** `selection` with the 五格 numerals counted one way. */
const countedBy = (selection: NameSelection, numerals: NumeralCount): NameSelection => ({
  ...selection,
  params: { ...selection.params, wuge: { ...selection.params.wuge, numerals } },
});

/** The way of counting that scores and ranks. */
const usedCount = (selection: NameSelection): NumeralCount =>
  selection.params.wuge?.numerals === 'written' ? 'written' : 'value';

/** The typed name under both ways of counting its numerals; null when they cannot differ. */
export const typedNumerals = computed(() => {
  const view = nameView.value;
  const selection = nameSelection.value;
  if (view.kind !== 'ok' || !selection.enabled.includes('wuge')) return null;
  const { ctx } = view;
  const wuge = nameRegistry.modules.find((m) => m.id === 'wuge');
  if (!wuge || !hasNumeral(ctx.name.surname + ctx.name.given)) return null;
  const counts = (['value', 'written'] as const).map((numerals) => {
    const counted = countedBy(selection, numerals);
    const grids = wuge.run(ctx, counted.params.wuge)?.trace[0]?.out;
    return { numerals, grids, total: scoreName(ctx, counted).total };
  });
  return { used: usedCount(selection), counts };
});

/** A listed name's total with its numerals counted the other way; null when nothing differs. */
export function otherCount(given: string): { numerals: NumeralCount; total: number } | null {
  const s = tableState.value;
  const selection = nameSelection.value;
  if (s.status !== 'ready' || !selection.enabled.includes('wuge')) return null;
  const request = currentRequest();
  if (!hasNumeral(request.surname + given)) return null;
  const numerals = usedCount(selection) === 'value' ? 'written' : 'value';
  const other = { ...request, selection: countedBy(request.selection, numerals) };
  const total = totalOf(s.table, other, given);
  return total === null ? null : { numerals, total };
}
