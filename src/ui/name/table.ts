import { computed, effect, signal } from '@preact/signals';
import {
  type CharDoc,
  type CharTable,
  createCharTable,
  type ElementDoc,
  isSound,
  loadChars,
  loadElementsExt,
  preferredTerms,
  termMet,
} from '../../engine/name';
import { nameInput } from '../share';
import { avoidTerms, suggestOptions } from './inputs';

// --- the character table (lazy chunk) ---
export type TableState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; table: CharTable; doc: CharDoc; elements: ElementDoc[] }
  | { status: 'error'; message: string };

export const tableState = signal<TableState>({ status: 'idle' });

/** Starts loading the table unless it is loaded or loading; a failed load can be retried. */
export function ensureTable(): void {
  const s = tableState.value.status;
  if (s === 'loading' || s === 'ready') return;
  tableState.value = { status: 'loading' };
  loadChars().then(
    ({ doc, elements, table }) => {
      tableState.value = { status: 'ready', table, doc, elements };
    },
    (err: unknown) => {
      tableState.value = {
        status: 'error',
        message: err instanceof Error ? err.message : String(err),
      };
    },
  );
}

/** Preferred entries that the avoid input would otherwise catch: preferring wins. */
export const sparedTerms = computed(() => {
  const state = tableState.value;
  const avoid = avoidTerms.value;
  return preferredTerms(suggestOptions.value).filter((term) => {
    // `ming2` is caught by itself and by `ming`; `ming` only by itself
    if (isSound(term)) return [term, term.replace(/[1-5]$/, '')].some((t) => avoid.includes(t));
    const record = state.status === 'ready' ? state.table.get(term) : null;
    const readings = record ? (record.readings ?? [record.pinyin]) : [];
    return termMet(avoid, term, readings) !== undefined;
  });
});

// --- rare characters ---
let ext: Promise<ElementDoc> | null = null;

function addExtension(): void {
  if (ext) return;
  ext = loadElementsExt();
  ext.then(
    (more) => {
      const s = tableState.value;
      if (s.status !== 'ready') return;
      const elements = [...s.elements, more];
      tableState.value = { ...s, elements, table: createCharTable(s.doc, elements) };
    },
    () => {
      ext = null; // the next edit of an input tries again
    },
  );
}

// A typed Han character the loaded data lacks is most likely in the extension.
effect(() => {
  const s = tableState.value;
  if (s.status !== 'ready') return;
  const typed = [
    nameInput.value.surname,
    nameInput.value.given,
    ...avoidTerms.value,
    ...preferredTerms(suggestOptions.value),
  ]
    .join('')
    .normalize('NFC');
  const rare = Array.from(typed).some((c) => /\p{Script=Han}/u.test(c) && !s.table.get(c));
  if (rare) addExtension();
});

/** Settles when rare characters on their way have loaded, or failed to. */
export const extensionSettled = () => ext?.catch(() => undefined);

export type Loaded = Extract<TableState, { status: 'ready' }>;
