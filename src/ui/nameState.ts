/** State of the name page: the name, the scoring selection, the character table and the suggest search. */
import { computed, effect, signal } from '@preact/signals';
import { canonicalJson } from '../engine/hash';
import {
  type AltQuery,
  type AltResult,
  addChar,
  buildNameContext,
  type CharDoc,
  type CharTable,
  createCharTable,
  DEFAULT_NAME_SELECTION,
  DEFAULT_SUGGEST,
  dropChar,
  type ElementDoc,
  FIT_PRESETS,
  type FitPresetId,
  type Gender,
  isOtherSexsName,
  isSound,
  loadChars,
  loadElementsExt,
  loadWholeNamesDoc,
  type MoreQuery,
  type MoreResult,
  type NameChart,
  type NameContext,
  type NameInputIssue,
  type NameSelection,
  type NameUse,
  nameChartFrom,
  parseTerms,
  parseWholeNames,
  preferredTerms,
  type ReadingChoices,
  readingKey,
  type ScoreReport,
  type SuggestOptions,
  type SuggestRequest,
  type SuggestResult,
  scoreName,
  suggestAlternatives,
  suggestMore as suggestMoreFor,
  suggestNames,
  termMet,
  type WholeNames,
  type WholeNamesDoc,
} from '../engine/name';
import type { WorkerRequest, WorkerResponse } from '../worker/protocol';
import { analysis, birth, moduleEval, spread } from './chartState';
import { nameInput } from './components/NameShare';
import { activeId, persist } from './profilesState';

// The name itself and its share hook are eager (components/NameShare.ts); this file loads with the page.
export { nameInput };
/** Characters and pinyin to avoid, as typed (see `parseTerms`). */
export const avoidText = signal('');
export const nameSelection = signal<NameSelection>(DEFAULT_NAME_SELECTION);

export const suggestOptions = signal<SuggestOptions>(DEFAULT_SUGGEST);

export const avoidTerms = computed(() => parseTerms(avoidText.value));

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
    avoidTerms.value,
    readingChoices.value,
  );
  if (!built.ok) return { kind: 'invalid', issue: built.issue };
  const ctx = { ...built.ctx, keep: preferredTerms(suggestOptions.value) };
  return { kind: 'ok', ctx, report: scoreName(ctx, nameSelection.value) };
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

export function setNameCombine(combine: 'mean' | 'penalty'): void {
  nameSelection.value = { ...nameSelection.value, combine };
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

type Job = Extract<WorkerRequest, { id: number }>;
type Answer<J extends Job> = J extends { type: 'suggest' }
  ? SuggestResult
  : J extends { type: 'more' }
    ? MoreResult
    : AltResult;

function inWorker<J extends Job>(
  loaded: Loaded,
  req: J,
  names: WholeNamesDoc | null,
): Promise<{ result: Answer<J>; ms: number }> {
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
          if (m.type === 'error') reject(new Error(m.message));
          else resolve({ result: m.result as Answer<J>, ms: m.ms });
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

/** The picked readings of the surname's characters: the only ones a search uses. */
function surnameReadings(): ReadingChoices {
  const family = Array.from(nameInput.value.surname).length;
  return Object.fromEntries(
    Object.entries(readingChoices.value).filter(([key]) => Number.parseInt(key, 10) < family),
  );
}

/** The question the inputs ask now. */
function currentRequest(): SuggestRequest {
  return {
    surname: nameInput.value.surname,
    readings: surnameReadings(),
    chart: nameChart.value,
    avoid: avoidTerms.value,
    selection: nameSelection.value,
    options: { ...suggestOptions.value, gender: resolvedGender() },
  };
}

const requestKey = computed(() => canonicalJson(currentRequest()));
const searchedKey = signal<string | null>(null);
/** The listed names answer inputs that have changed since. */
export const suggestStale = computed(
  () => searchedKey.value !== null && searchedKey.value !== requestKey.value,
);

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
  if (tableState.value.status !== 'ready') return;
  suggestView.value = { status: 'running' };
  moreView.value = null;
  search = null;
  searchedKey.value = null;
  // Extra characters on their way may hold one just typed. If they fail to load, search without
  // them.
  await ext?.catch(() => undefined);
  const s = tableState.value;
  if (s.status !== 'ready') return;
  const req = currentRequest();
  try {
    const page = await computePage(s, req);
    search = { req, pages: [page], index: 0 };
    searchedKey.value = canonicalJson(req);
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
    moreView.value = null;
    publish();
    return;
  }
  const last = cur.pages[cur.index];
  if (!last || last.result.left <= 0) return;
  publish(true);
  try {
    const skip = cur.pages.flatMap((p) => p.result.candidates.map((c) => c.given));
    // Each name once: what folds under "+n same score" on the pages so far does not come back
    const skipLevels = cur.req.options.uniqueNames
      ? cur.pages.flatMap((p) => p.result.candidates.filter((c) => c.same).map((c) => c.total))
      : undefined;
    const page = await computePage(s, { ...cur.req, skip, ...(skipLevels && { skipLevels }) });
    if (search !== cur) return; // a new search started meanwhile
    cur.pages.push(page);
    cur.index = cur.pages.length - 1;
    moreView.value = null;
    publish();
  } catch (err) {
    if (search === cur) suggestView.value = failure(err);
  }
}

export function suggestPrev(): void {
  if (!search || search.index === 0) return;
  search.index--;
  moreView.value = null;
  publish();
}

export type CharWish = 'prefer' | 'avoid';

/**
 * Prefers or avoids a character of a listed name: writes it into that input and, if there is a
 * list, searches again. Preferring wins, so a character to avoid also leaves the preferred input.
 */
export async function wishChar(ch: string, wish: CharWish): Promise<void> {
  const options = suggestOptions.value;
  const prefer = wish === 'prefer' ? addChar(options.prefer, ch) : dropChar(options.prefer, ch);
  suggestOptions.value = { ...options, prefer };
  if (wish === 'avoid') avoidText.value = addChar(avoidText.value, ch);
  if (suggestView.value.status === 'done') await runSuggest();
}

// --- more names of the same search: with a character, with a score, or another character in a name -------

export type MoreKind =
  | { kind: 'char'; ch: string }
  | { kind: 'score'; total: number }
  | { kind: 'replace'; given: string; index: number };

export interface MoreItem {
  given: string;
  total: number;
  /** `replace`: the character that takes the place, the change against the name as it is, the score of each module. */
  ch?: string;
  delta?: number | null;
  modules?: Record<string, number | null>;
  use?: NameUse;
}

export interface MoreView {
  /** Where it opens: a listed given name, or `form` for the name in the form. */
  row: string;
  query: MoreKind;
  items: MoreItem[];
  /** `replace`: the score of the name as it is. */
  current: number | null;
  /** Matching names that are not on screen yet. */
  left: number;
  busy: boolean;
  error: string | null;
}

export const moreView = signal<MoreView | null>(null);
const MORE_COUNT = 10;
let moreSeq = 0; // an answer for a view that was closed or replaced is dropped

const sameKind = (a: MoreKind, b: MoreKind): boolean =>
  a.kind === b.kind &&
  (a.kind === 'char'
    ? a.ch === (b as typeof a).ch
    : a.kind === 'score'
      ? a.total === (b as typeof a).total
      : a.given === (b as typeof a).given && a.index === (b as typeof a).index);

const pageNames = (): string[] =>
  search?.pages[search.index]?.result.candidates.map((c) => c.given) ?? [];

/** The names on the pages up to the one on show: what a page's "+n same score" leaves out when it counts. */
const namesThroughPage = (): string[] =>
  search?.pages
    .slice(0, search.index + 1)
    .flatMap((p) => p.result.candidates.map((c) => c.given)) ?? [];

async function loadMore(view: MoreView, seq: number, base: SuggestRequest): Promise<void> {
  const s = tableState.value;
  if (s.status !== 'ready') return;
  try {
    const evidence = await ensureWholeNames();
    const inline = typeof Worker === 'undefined';
    if (inline) await new Promise((r) => setTimeout(r, 0));
    const q = view.query;
    const shown = view.items.map((i) => i.given);
    let items: MoreItem[];
    let left: number;
    let current = view.current;
    if (q.kind === 'replace') {
      const query: AltQuery = { given: q.given, index: q.index, skip: shown, count: MORE_COUNT };
      const answer = inline
        ? { result: suggestAlternatives(s.table, base, query, evidence?.names) }
        : await inWorker(
            s,
            { type: 'alternatives', id: nextId++, req: base, query },
            evidence?.doc ?? null,
          );
      items = answer.result.candidates;
      left = answer.result.left;
      current = answer.result.current;
    } else {
      const query: MoreQuery = {
        ...(q.kind === 'char' ? { contains: q.ch } : { total: q.total }),
        // the badge counts the names not on this page nor on an earlier one, so the score view lists those
        skip: [...(q.kind === 'score' ? namesThroughPage() : pageNames()), ...shown],
        count: MORE_COUNT,
      };
      const answer = inline
        ? { result: suggestMoreFor(s.table, base, query, evidence?.names) }
        : await inWorker(
            s,
            { type: 'more', id: nextId++, req: base, query },
            evidence?.doc ?? null,
          );
      items = answer.result.candidates;
      left = answer.result.left;
    }
    if (seq !== moreSeq) return;
    moreView.value = {
      ...view,
      items: [...view.items, ...items],
      left,
      current,
      busy: false,
      error: null,
    };
  } catch (err) {
    if (seq === moreSeq) {
      moreView.value = {
        ...view,
        busy: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
  }
}

/**
 * Opens a view under a listed name (`row`), or under the name in the form (`form`); the same button again closes
 * it. A listed name's views ask the search that listed it; the form's asks the inputs as they are now.
 */
export async function openMore(row: string, query: MoreKind): Promise<void> {
  const cur = moreView.value;
  if (cur && cur.row === row && sameKind(cur.query, query)) {
    closeMore();
    return;
  }
  const base = row === 'form' ? currentRequest() : search?.req;
  if (!base || tableState.value.status !== 'ready') return;
  const view: MoreView = {
    row,
    query,
    items: [],
    current: null,
    left: 0,
    busy: true,
    error: null,
  };
  moreView.value = view;
  await loadMore(view, ++moreSeq, base);
}

/** The next names of the open view. */
export async function showMore(): Promise<void> {
  const cur = moreView.value;
  if (!cur || cur.busy || cur.left <= 0) return;
  const base = cur.row === 'form' ? currentRequest() : search?.req;
  if (!base) return;
  const view = { ...cur, busy: true, error: null };
  moreView.value = view;
  await loadMore(view, ++moreSeq, base);
}

export function closeMore(): void {
  moreSeq++;
  moreView.value = null;
}

/** Use a suggested given name. */
export function adoptGiven(given: string): void {
  // A suggestion was scored with the default readings of its characters: keep only the surname's.
  readingChoices.value = surnameReadings();
  setGiven(given);
}

// The form's alternatives are for the name and inputs they were opened with.
effect(() => {
  void [requestKey.value, nameInput.value.given];
  if (moreView.peek()?.row === 'form') closeMore();
});

// Saved per profile.
const isObject = (x: unknown) => typeof x === 'object' && x !== null;
persist('avoid', avoidText, (x) => typeof x === 'string');
persist('nameSelection', nameSelection, (x) => isObject(x) && 'enabled' in (x as object));
persist('suggestOptions', suggestOptions, (x) => isObject(x) && 'givenLength' in (x as object));
persist(
  'suggestGender',
  suggestGender,
  (x) => x === 'auto' || x === 'boy' || x === 'girl' || x === 'any',
);
persist('readings', readingChoices, isObject);

// Results belong to the profile they were computed for.
effect(() => {
  void activeId.value;
  suggestView.value = { status: 'idle' };
  moreView.value = null;
});
