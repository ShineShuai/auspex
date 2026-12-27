import { computed, effect, signal } from '@preact/signals';
import {
  type Gender,
  isOtherSexsName,
  loadWholeNamesDoc,
  type NameUse,
  parseWholeNames,
  type WholeNames,
  type WholeNamesDoc,
} from '../../engine/name';
import { resolvedGender } from './inputs';
import { nameView } from './score';

// The whole-name table is its own lazy chunk. It is fetched when the first name is scored or the first
// suggestion is asked for. Without it (a failed load) both still work, only without the evidence of real names.
export type WholeState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; doc: WholeNamesDoc; names: WholeNames }
  | { status: 'unavailable' };

export const wholeState = signal<WholeState>({ status: 'idle' });

let wholeLoad: Promise<{ doc: WholeNamesDoc; names: WholeNames } | null> | null = null;

export function ensureWholeNames(): Promise<{ doc: WholeNamesDoc; names: WholeNames } | null> {
  if (wholeLoad) return wholeLoad;
  wholeState.value = { status: 'loading' };
  wholeLoad = loadWholeNamesDoc()
    .then((doc) => {
      const names = parseWholeNames(doc);
      wholeState.value = { status: 'ready', doc, names };
      return { doc, names };
    })
    .catch(() => {
      wholeLoad = null; // the next edit or search tries again
      wholeState.value = { status: 'unavailable' };
      return null;
    });
  return wholeLoad;
}

/**
 * The browser's data-saving signal: `Save-Data`, or a 2G connection (only some browsers have it).
 * Then the whole-name data (about 80 kB) waits for a click or the first search.
 */
export function savesData(): boolean {
  const c = (
    navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
  ).connection;
  return c?.saveData === true || c?.effectiveType === 'slow-2g' || c?.effectiveType === '2g';
}

/** The "Check against real names" button: loads the whole-name data when it was held back. */
export function checkWholeName(): void {
  void ensureWholeNames();
}

// A valid name in the table: look it up among real names, in the background (unless the user saves data).
effect(() => {
  if (nameView.value.kind === 'ok' && !savesData()) void ensureWholeNames();
});

/** What the whole-name data says about the typed given name. */
export type NameEvidence =
  | { kind: 'off' } // held back (data saving): a button loads it
  | { kind: 'loading' }
  | { kind: 'none'; given: string }
  | { kind: 'seen'; given: string; use: NameUse; against: Gender | null };

/**
 * Null while there is nothing to say (no valid name, the data could not be loaded, or it is about to load). `against` is the
 * chosen sex when the name's own record says it is mostly the other sex's: the rule the suggestions use.
 */
export const nameEvidence = computed<NameEvidence | null>(() => {
  const view = nameView.value;
  const whole = wholeState.value;
  if (view.kind !== 'ok' || whole.status === 'unavailable') return null;
  if (whole.status === 'idle') return savesData() ? { kind: 'off' } : null;
  if (whole.status === 'loading') return { kind: 'loading' };
  const given = view.ctx.name.given.normalize('NFC');
  const use = whole.names.get(given);
  if (!use) return { kind: 'none', given };
  const gender = resolvedGender();
  return { kind: 'seen', given, use, against: isOtherSexsName(use, gender) ? gender : null };
});
