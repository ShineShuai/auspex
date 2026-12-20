/** State of the name page: the name, the scoring selection, the character table and the suggest search. */
import { computed, effect, signal } from '@preact/signals';
import {
  buildNameContext,
  type CharDoc,
  type CharTable,
  createCharTable,
  DEFAULT_NAME_SELECTION,
  DEFAULT_SUGGEST,
  type ElementDoc,
  FIT_PRESETS,
  type FitPresetId,
  type Gender,
  isOtherSexsName,
  loadChars,
  loadElementsExt,
  loadWholeNamesDoc,
  type NameChart,
  type NameContext,
  type NameInputIssue,
  type NameSelection,
  type NameUse,
  nameChartFrom,
  parseWholeNames,
  type ReadingChoices,
  readingKey,
  type ScoreReport,
  type SuggestOptions,
  type SuggestRequest,
  type SuggestResult,
  scoreName,
  suggestNames,
  type WholeNames,
  type WholeNamesDoc,
} from '../engine/name';
import type { WorkerRequest, WorkerResponse } from '../worker/protocol';
import { analysis, birth, moduleEval, spread } from './chartState';
import { nameInput } from './components/NameShare';

// The name itself and its share hook are eager (components/NameShare.ts); this file loads with the page.
export { nameInput };
/** Characters to avoid, as typed (anything that is not a Han character is ignored). */
export const avoidText = signal('');
export const nameSelection = signal<NameSelection>(DEFAULT_NAME_SELECTION);

export const avoidChars = computed(() =>
  Array.from(
    new Set(
      Array.from(avoidText.value.normalize('NFC')).filter((c) => /^\p{Script=Han}$/u.test(c)),
    ),
  ),
);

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
      ext = null; // the next edit of the name tries again
    },
  );
}

// A typed Han character the loaded data lacks is most likely in the extension.
effect(() => {
  const s = tableState.value;
  if (s.status !== 'ready') return;
  const typed = [nameInput.value.surname, nameInput.value.given, ...avoidChars.value]
    .join('')
    .normalize('NFC');
  const rare = Array.from(typed).some((c) => /\p{Script=Han}/u.test(c) && !s.table.get(c));
  if (rare) addExtension();
});

// --- the chart the name is scored against ---
export const nameChart = computed<NameChart | null>(() => {
  const a = analysis.value;
  const ev = moduleEval.value;
  if (a.status !== 'ok' || !ev) return null;
  // How many of the tally settings give the chart's lean: the confidence of 扶抑 may follow it.
  const sp = spread.value;
  const agree =
    sp && sp.variants.length > 0
      ? sp.variants.filter((v) => v.lean === sp.current.lean).length / sp.variants.length
      : undefined;
  return nameChartFrom(
    <R>(id: string): R | null => (ev.results[id]?.value as R | undefined) ?? null,
    { agree },
  );
});

// --- the score ---
export type NameView =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'invalid'; issue: NameInputIssue }
  | { kind: 'ok'; ctx: NameContext; report: ScoreReport };

export const nameView = computed<NameView>(() => {
  const s = tableState.value;
  if (s.status === 'idle' || s.status === 'loading') return { kind: 'loading' };
  if (s.status === 'error') return { kind: 'error', message: s.message };
  const built = buildNameContext(
    nameInput.value,
    s.table,
    nameChart.value,
    avoidChars.value,
    readingChoices.value,
  );
  if (!built.ok) return { kind: 'invalid', issue: built.issue };
  return { kind: 'ok', ctx: built.ctx, report: scoreName(built.ctx, nameSelection.value) };
});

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

// --- suggestions ---
export type SuggestView =
  | { status: 'idle' }
  | { status: 'running' }
  | {
      status: 'done';
      /** The page on show. */
      result: SuggestResult;
      ms: number;
      /** 1-based number of the page on show, and how many pages exist so far. */
      page: number;
      pages: number;
      /** Names on the earlier pages: the numbering of this page continues after them. */
      offset: number;
      /** A next page exists, or can be computed. */
      hasNext: boolean;
      /** The next page is being computed: the list stays on screen. */
      busy: boolean;
    }
  | { status: 'error'; message: string };

export const suggestOptions = signal<SuggestOptions>(DEFAULT_SUGGEST);

/** `auto` follows the gender of the chart (none set: any). */
export type GenderChoice = 'auto' | Gender;
export const suggestGender = signal<GenderChoice>('auto');

/** The sex the suggestions are for: the choice, or the chart's gender for `auto`. */
export function resolvedGender(choice: GenderChoice = suggestGender.value): Gender {
  if (choice !== 'auto') return choice;
  const { gender } = birth.value;
  return gender === 'm' ? 'boy' : gender === 'f' ? 'girl' : 'any';
}
export const suggestView = signal<SuggestView>({ status: 'idle' });

let worker: Worker | null = null;
let workerReady: Promise<void> | null = null;
let workerTable: CharTable | null = null;
let workerNames: WholeNamesDoc | null = null;
let nextId = 1;

// The whole-name table is its own lazy chunk. It is fetched when the first name is scored or the first
// suggestion is asked for. Without it (a failed load) both still work, only without the evidence of real names.
export type WholeState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; doc: WholeNamesDoc; names: WholeNames }
  | { status: 'unavailable' };

export const wholeState = signal<WholeState>({ status: 'idle' });

let wholeLoad: Promise<{ doc: WholeNamesDoc; names: WholeNames } | null> | null = null;

function ensureWholeNames(): Promise<{ doc: WholeNamesDoc; names: WholeNames } | null> {
  if (wholeLoad) return wholeLoad;
  wholeState.value = { status: 'loading' };
  wholeLoad = loadWholeNamesDoc().then(
    (doc) => {
      const names = parseWholeNames(doc);
      wholeState.value = { status: 'ready', doc, names };
      return { doc, names };
    },
    () => {
      wholeLoad = null; // the next edit or search tries again
      wholeState.value = { status: 'unavailable' };
      return null;
    },
  );
  return wholeLoad;
}

// A valid name in the table: look it up among real names, in the background.
effect(() => {
  if (nameView.value.kind === 'ok') void ensureWholeNames();
});

/** What the whole-name data says about the typed given name. */
export type NameEvidence =
  | { kind: 'loading' }
  | { kind: 'none'; given: string }
  | { kind: 'seen'; given: string; use: NameUse; against: Gender | null };

/**
 * Null while there is nothing to say (no valid name, or the data could not be loaded). `against` is the
 * chosen sex when the name's own record says it is mostly the other sex's: the rule the suggestions use.
 */
export const nameEvidence = computed<NameEvidence | null>(() => {
  const view = nameView.value;
  const whole = wholeState.value;
  if (view.kind !== 'ok' || whole.status === 'unavailable' || whole.status === 'idle') return null;
  if (whole.status === 'loading') return { kind: 'loading' };
  const given = view.ctx.name.given.normalize('NFC');
  const use = whole.names.get(given);
  if (!use) return { kind: 'none', given };
  const gender = resolvedGender();
  return { kind: 'seen', given, use, against: isOtherSexsName(use, gender) ? gender : null };
});

type Loaded = Extract<TableState, { status: 'ready' }>;

/** Forget the worker (it failed or died): the next search starts a new one and sends the data again. */
function dropWorker(): void {
  worker?.terminate();
  worker = null;
  workerReady = null;
  workerTable = null;
}

function getWorker({ doc, elements, table }: Loaded): { worker: Worker; ready: Promise<void> } {
  if (!worker || !workerReady) {
    const w = new Worker(new URL('../worker/suggest.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker = w;
    workerReady = new Promise<void>((resolve, reject) => {
      const fail = (message: string): void => {
        w.removeEventListener('message', onMessage);
        w.removeEventListener('error', onError);
        if (worker === w) dropWorker(); // a failed start must not stay cached: Retry has to work
        reject(new Error(message));
      };
      const onMessage = (e: MessageEvent<WorkerResponse>) => {
        if (e.data.type === 'ready') {
          w.removeEventListener('message', onMessage);
          w.removeEventListener('error', onError);
          resolve();
        } else if (e.data.type === 'error' && e.data.id === 0) fail(e.data.message);
      };
      const onError = (e: ErrorEvent) => fail(e.message || 'the suggest worker did not start');
      w.addEventListener('message', onMessage);
      w.addEventListener('error', onError);
    });
    workerReady.catch(() => undefined); // the search that waits on it reports the failure
    workerTable = null;
    workerNames = null;
  }
  // The data grows when a rare character is typed. Messages are handled in order, so a new `init`
  // reaches the worker before the next request, and a search already running is not disturbed.
  if (workerTable !== table) {
    workerTable = table;
    worker.postMessage({ type: 'init', doc, elements } satisfies WorkerRequest);
  }
  return { worker, ready: workerReady };
}

function inWorker(
  loaded: Loaded,
  req: WorkerRequest & { type: 'suggest' },
  names: WholeNamesDoc | null,
): Promise<{ result: SuggestResult; ms: number }> {
  const { worker: w, ready } = getWorker(loaded);
  if (names && workerNames !== names) {
    workerNames = names;
    w.postMessage({ type: 'names', doc: names } satisfies WorkerRequest); // handled before the request
  }
  return ready.then(
    () =>
      new Promise((resolve, reject) => {
        const done = (): void => {
          w.removeEventListener('message', onMessage);
          w.removeEventListener('error', onError);
        };
        const onMessage = (e: MessageEvent<WorkerResponse>) => {
          const m = e.data;
          if (m.type === 'ready' || m.id !== req.id) return;
          done();
          if (m.type === 'result') resolve({ result: m.result, ms: m.ms });
          else reject(new Error(m.message));
        };
        // A worker that dies mid-search would leave the page "searching" for ever.
        const onError = (e: ErrorEvent) => {
          done();
          if (worker === w) dropWorker();
          reject(new Error(e.message || 'the suggest worker stopped'));
        };
        w.addEventListener('message', onMessage);
        w.addEventListener('error', onError);
        w.postMessage(req);
      }),
  );
}

/** Runs the search in a worker (inline where there is no Worker, as in tests). */
/** One search and the pages computed so far; a new search drops them. The request is kept, so that a next page answers the same question. */
interface Search {
  req: SuggestRequest;
  pages: { result: SuggestResult; ms: number }[];
  index: number;
}
let search: Search | null = null;

async function computePage(
  s: Loaded,
  req: SuggestRequest,
): Promise<{ result: SuggestResult; ms: number }> {
  const evidence = await ensureWholeNames();
  if (typeof Worker === 'undefined') {
    await new Promise((r) => setTimeout(r, 0)); // let the "searching" state render first
    const t0 = performance.now();
    const result = suggestNames(s.table, req, evidence?.names);
    return { result, ms: performance.now() - t0 };
  }
  return inWorker(s, { type: 'suggest', id: nextId++, req }, evidence?.doc ?? null);
}

function publish(busy = false): void {
  const cur = search;
  const page = cur?.pages[cur.index];
  if (!cur || !page) return;
  suggestView.value = {
    status: 'done',
    result: page.result,
    ms: page.ms,
    page: cur.index + 1,
    pages: cur.pages.length,
    offset: cur.pages.slice(0, cur.index).reduce((n, p) => n + p.result.candidates.length, 0),
    hasNext: cur.index + 1 < cur.pages.length || page.result.left > 0,
    busy,
  };
}

const failure = (err: unknown): SuggestView => ({
  status: 'error',
  message: err instanceof Error ? err.message : String(err),
});

export async function runSuggest(): Promise<void> {
  const s = tableState.value;
  if (s.status !== 'ready') return;
  suggestView.value = { status: 'running' };
  const req: SuggestRequest = {
    surname: nameInput.value.surname,
    readings: readingChoices.value,
    chart: nameChart.value,
    avoid: avoidChars.value,
    selection: nameSelection.value,
    options: { ...suggestOptions.value, gender: resolvedGender() },
  };
  search = null;
  try {
    const page = await computePage(s, req);
    search = { req, pages: [page], index: 0 };
    publish();
  } catch (err) {
    suggestView.value = failure(err);
  }
}

/** The next page: the names the earlier pages showed are left out. Pages already computed come back at once. */
export async function suggestNext(): Promise<void> {
  const cur = search;
  const s = tableState.value;
  if (!cur || s.status !== 'ready') return;
  if (cur.index + 1 < cur.pages.length) {
    cur.index++;
    publish();
    return;
  }
  const last = cur.pages[cur.index];
  if (!last || last.result.left <= 0) return;
  publish(true);
  try {
    const skip = cur.pages.flatMap((p) => p.result.candidates.map((c) => c.given));
    const page = await computePage(s, { ...cur.req, skip });
    if (search !== cur) return; // a new search started meanwhile
    cur.pages.push(page);
    cur.index = cur.pages.length - 1;
    publish();
  } catch (err) {
    if (search === cur) suggestView.value = failure(err);
  }
}

export function suggestPrev(): void {
  if (!search || search.index === 0) return;
  search.index--;
  publish();
}

/** Use a suggested given name. */
export function adoptGiven(given: string): void {
  // A suggestion was scored with the default readings of its characters: keep only the surname's.
  const family = Array.from(nameInput.value.surname).length;
  readingChoices.value = Object.fromEntries(
    Object.entries(readingChoices.value).filter(([key]) => Number.parseInt(key, 10) < family),
  );
  setGiven(given);
}
