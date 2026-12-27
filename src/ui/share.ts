/**
 * The share link as the app sees it: what to put into a link and what to read back from one.
 *
 * Eager (the start-up code applies links on every route), so it stays free of imports from
 * `engine/name` and `nameState` (`test/unit/name-lazy.test.tsx`); the signals of the name and of its
 * scoring selection live here for that reason.
 */
import { signal } from '@preact/signals';
import type { NameInput } from '../engine/name/types';
import { DEFAULT_NAME_SELECTION, type NameSelection } from '../engine/nameSelection';
import { decodeShared, parseName, type SharedState } from '../engine/share';
import { applyChartShare, collectChartShare } from './chartState';

export const nameInput = signal<NameInput>({ surname: '李', given: '沐宸' });
export const nameSelection = signal<NameSelection>(DEFAULT_NAME_SELECTION);

/** The state of a link. Read signals here: it runs inside an effect, so the link re-encodes when they change. */
export function collectShared({ includeBirth }: { includeBirth: boolean }): SharedState {
  const { surname, given } = nameInput.value;
  return {
    v: 1,
    ...collectChartShare(includeBirth),
    // settings, not personal data: they travel like the chart modules do
    nameSelection: nameSelection.value,
    // The name travels only when the user opts into personal data.
    // a name the parser refuses is left out, or the whole link could not be opened
    ...(includeBirth && parseName({ surname, given }) ? { name: { surname, given } } : {}),
  };
}

export function applyShared(state: SharedState): void {
  applyChartShare(state);
  if (state.nameSelection) nameSelection.value = state.nameSelection;
  if (state.name) nameInput.value = { surname: state.name.surname, given: state.name.given };
}

/** Apply a share link found in `#/<route>?s=<token>`; invalid tokens are ignored. */
export async function loadFromHash(hash: string): Promise<boolean> {
  const token = new URLSearchParams(hash.split('?')[1] ?? '').get('s');
  if (!token) return false;
  const state = await decodeShared(token);
  if (!state) return false;
  applyShared(state);
  return true;
}
