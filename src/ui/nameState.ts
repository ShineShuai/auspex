/** State of the name page: the name, the scoring selection, the character table and the suggest search. */
import { batch, computed, effect, signal } from '@preact/signals';
import { canonicalJson } from '../engine/hash';
import {
  type AltQuery,
  addChar,
  avoidedBy,
  buildNameContext,
  type CharDoc,
  type CharTable,
  cell,
  createCharTable,
  DEFAULT_NAME_SELECTION,
  DEFAULT_SUGGEST,
  dropChar,
  type ElementDoc,
  FIT_PRESETS,
  type FitPresetId,
  type Gender,
  hasNumeral,
  isOtherSexsName,
  isSound,
  listingOf,
  loadChars,
  loadElementsExt,
  loadWholeNamesDoc,
  type MoreQuery,
  type NameChart,
  type NameContext,
  type NameInputIssue,
  type NameSelection,
  type NameUse,
  type NumeralCount,
  nameChartFrom,
  nameRegistry,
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
  termMet,
  totalOf,
  type WholeNames,
  type WholeNamesDoc,
} from '../engine/name';
import { isRecord } from '../engine/share';
import type { Answer, Job, WorkerRequest, WorkerResponse } from '../worker/protocol';
import { runJob } from '../worker/run';
import { analysis, birth, moduleEval, spread } from './chartState';
import { activeId, persist } from './profilesState';
import { nameInput } from './share';

// The name itself and its share state are eager (share.ts); this file loads with the page.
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

/** The names of one job: from the worker, or computed here where there is no `Worker` (tests, old browsers). */
async function run<J extends Job>(
  loaded: Loaded,
  job: J,
  evidence: { doc: WholeNamesDoc; names: WholeNames } | null,
): Promise<{ result: Answer<J>; ms: number }> {
  if (typeof Worker !== 'undefined') return inWorker(loaded, job, evidence?.doc ?? null);
  await new Promise((r) => setTimeout(r, 0)); // let the "searching" state render first
  const t0 = performance.now();
  return { result: runJob(loaded.table, evidence?.names, job), ms: performance.now() - t0 };
}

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

/** The names of one page and how long they took. */
interface Page {
  result: SuggestResult;
  ms: number;
}

/** One search and the pages computed so far; a new search replaces them. The request is kept, so that a next page answers the same question. */
interface Search {
  req: SuggestRequest;
  pages: Page[];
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

/** On: an edit of the preferred or avoided entries updates what is listed by itself. */
export const suggestLive = signal(true);
/** An input method (pinyin) is composing: what the inputs hold is not typed yet. */
export const composing = signal(false);

/** The inputs can be searched: a usable surname and a chart. */
export const canSuggest = computed(() => {
  const view = nameView.value;
  const usable = view.kind === 'ok' || (view.kind === 'invalid' && view.issue === 'given-length');
  return usable && nameChart.value !== null;
});

const termsOf = (avoid: readonly string[], options: SuggestOptions): string =>
  canonicalJson([avoid, preferredTerms(options)]);

/** A request without its preferred and avoided entries: a search that differs only in those refines the list. */
function baseOf({ avoid: _, options, ...rest }: SuggestRequest): string {
  const { prefer: _prefer, ...other } = options;
  return canonicalJson({ ...rest, options: other });
}

/** `next` differs from `prev` in the preferred or avoided entries and in nothing else. */
const refines = (prev: SuggestRequest, next: SuggestRequest): boolean =>
  baseOf(prev) === baseOf(next) &&
  termsOf(prev.avoid, prev.options) !== termsOf(next.avoid, next.options);

const requestKey = computed(() => canonicalJson(currentRequest()));
const baseKey = computed(() => baseOf(currentRequest()));
const termsKey = computed(() => termsOf(avoidTerms.value, suggestOptions.value));
const searched = signal<SuggestRequest | null>(null);
/** The listed names answer inputs that have changed since, and no auto update applies the change. */
export const suggestStale = computed(() => {
  const req = searched.value;
  if (!req) return false;
  return suggestLive.value
    ? baseOf(req) !== baseKey.value
    : canonicalJson(req) !== requestKey.value;
});

async function computePage(s: Loaded, req: SuggestRequest): Promise<Page> {
  const evidence = await ensureWholeNames();
  return run(s, { type: 'suggest', id: nextId++, req }, evidence);
}

/** The request for the page after these: what they showed is left out. */
function nextRequest(req: SuggestRequest, pages: readonly Page[]): SuggestRequest {
  const shown = pages.flatMap((p) => p.result.candidates);
  // Each name once: what folds under "+n same score" on the pages so far does not come back
  const skipLevels = req.options.uniqueNames
    ? shown.filter((c) => c.same).map((c) => c.total)
    : undefined;
  return { ...req, skip: shown.map((c) => c.given), ...(skipLevels && { skipLevels }) };
}

/** The first `count` pages of a search, fewer when it runs out of names. */
async function computePages(s: Loaded, req: SuggestRequest, count: number): Promise<Page[]> {
  const pages = [await computePage(s, req)];
  while (pages.length < count && (pages.at(-1)?.result.left ?? 0) > 0) {
    pages.push(await computePage(s, nextRequest(req, pages)));
  }
  return pages;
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

const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err));

let running: Promise<void> | null = null;
let again = false;
/** Counts the drops of the results (profile switch): answers for dropped results are ignored. */
let generation = 0;
let autoTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * Brings the suggestions up to date with the inputs. One search runs at a time: the calls made during
 * it are answered by one more search, with the inputs as they are then.
 */
export function runSuggest(): Promise<void> {
  clearTimeout(autoTimer);
  again = true;
  running ??= (async () => {
    try {
      while (again) {
        again = false;
        await searchOnce();
        // the search already read what the calls made during it were about
        if (search && canonicalJson(search.req) === requestKey.value) again = false;
      }
    } finally {
      running = null;
    }
  })();
  return running;
}

/** One search; what is on screen stays until the answer replaces it. */
async function searchOnce(): Promise<void> {
  if (tableState.value.status !== 'ready') return;
  const started = generation;
  const shown = suggestView.value;
  suggestView.value = shown.status === 'done' ? { ...shown, busy: true } : { status: 'running' };
  // Extra characters on their way may hold one just typed. If they fail to load, search without
  // them.
  await ext?.catch(() => undefined);
  const s = tableState.value;
  if (s.status !== 'ready' || started !== generation) return;
  const req = currentRequest();
  // A refinement keeps the page on show; anything else starts at the first page.
  const count =
    shown.status === 'done' && search && refines(search.req, req) ? search.index + 1 : 1;
  try {
    const pages = await computePages(s, req, count);
    const more = await relisted(req, pages);
    if (started !== generation) return;
    batch(() => {
      search = { req, pages, index: pages.length - 1 };
      searched.value = req;
      moreSeq++; // an answer still on its way was for the old list
      moreView.value = more;
      publish();
    });
  } catch (err) {
    if (started !== generation) return;
    search = null;
    searched.value = null;
    if (moreView.value?.row !== 'form') closeMore();
    suggestView.value = { status: 'error', message: errorText(err) };
  }
}

/**
 * After an edit of the preferred or avoided entries: the list (also one still being searched) and
 * the open view follow.
 */
async function applyTerms(): Promise<void> {
  clearTimeout(autoTimer);
  const behind =
    suggestView.peek().status === 'done' &&
    search &&
    termsOf(search.req.avoid, search.req.options) !== termsKey.peek();
  if ((running || behind) && canSuggest.peek()) await runSuggest();
  else await relistForm();
}

/** The next page: the names the earlier pages showed are left out. Pages already computed come back at once. */
export async function suggestNext(): Promise<void> {
  const cur = search;
  const s = tableState.value;
  if (!cur || s.status !== 'ready') return;
  if (cur.index + 1 < cur.pages.length) {
    cur.index++;
    closeMore();
    publish();
    return;
  }
  const last = cur.pages[cur.index];
  if (!last || last.result.left <= 0) return;
  publish(true);
  try {
    const page = await computePage(s, nextRequest(cur.req, cur.pages));
    if (search !== cur) return; // a new search started meanwhile
    cur.pages.push(page);
    cur.index = cur.pages.length - 1;
    closeMore();
    publish();
  } catch (err) {
    if (search === cur) suggestView.value = { status: 'error', message: errorText(err) };
  }
}

export function suggestPrev(): void {
  if (!search || search.index === 0) return;
  search.index--;
  closeMore();
  publish();
}

export type CharWish = 'prefer' | 'avoid';

/**
 * Prefers or avoids a character of a listed name: writes it into that input and, with auto update,
 * refines what is listed. Preferring wins, so a character to avoid also leaves the preferred input.
 */
export async function wishChar(ch: string, wish: CharWish): Promise<void> {
  batch(() => {
    const options = suggestOptions.value;
    const prefer = wish === 'prefer' ? addChar(options.prefer, ch) : dropChar(options.prefer, ch);
    suggestOptions.value = { ...options, prefer };
    if (wish === 'avoid') avoidText.value = addChar(avoidText.value, ch);
  });
  if (suggestLive.value) await applyTerms();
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
  /** The request the listed names answer. */
  base: SuggestRequest;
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

/** The pages up to the one on show. */
const listedPages = (): Page[] => search?.pages.slice(0, search.index + 1) ?? [];

/** `count` more names for a view, beyond the ones it and the pages show. */
async function askMore(
  s: Loaded,
  view: MoreView,
  count: number,
  pages: readonly Page[],
): Promise<Pick<MoreView, 'items' | 'left' | 'current'>> {
  const evidence = await ensureWholeNames();
  const q = view.query;
  const shown = view.items.map((i) => i.given);
  if (q.kind === 'replace') {
    const query: AltQuery = { given: q.given, index: q.index, skip: shown, count };
    const { result } = await run(
      s,
      { type: 'alternatives', id: nextId++, req: view.base, query },
      evidence,
    );
    return { items: result.candidates, left: result.left, current: result.current };
  }
  // the badge counts the names not on this page nor on an earlier one, so the score view lists those
  const listed = (q.kind === 'score' ? pages : pages.slice(-1)).flatMap((p) =>
    p.result.candidates.map((c) => c.given),
  );
  const query: MoreQuery = {
    ...(q.kind === 'char' ? { contains: q.ch } : { total: q.total }),
    skip: [...listed, ...shown],
    count,
  };
  const { result } = await run(s, { type: 'more', id: nextId++, req: view.base, query }, evidence);
  return { items: result.candidates, left: result.left, current: view.current };
}

async function loadMore(view: MoreView, seq: number): Promise<void> {
  const s = tableState.value;
  if (s.status !== 'ready') return;
  try {
    const more = await askMore(s, view, MORE_COUNT, listedPages());
    if (seq !== moreSeq) return;
    moreView.value = {
      ...view,
      ...more,
      items: [...view.items, ...more.items],
      busy: false,
      error: null,
    };
  } catch (err) {
    if (seq === moreSeq) moreView.value = { ...view, busy: false, error: errorText(err) };
  }
}

function isAvoided(table: CharTable, req: SuggestRequest, ch: string): boolean {
  const record = table.get(ch);
  const readings = record ? (record.readings ?? [record.pinyin]) : [];
  return (
    avoidedBy({ avoid: req.avoid, keep: preferredTerms(req.options) }, ch, readings) !== undefined
  );
}

/**
 * The view listed again for `req` and its `pages`, not shown yet; null when it no longer applies or
 * has nothing to list. It moves with its score; a name that is gone keeps its view, after the list.
 */
async function relist(
  view: MoreView,
  req: SuggestRequest,
  pages: readonly Page[],
): Promise<MoreView | null> {
  const s = tableState.value;
  if (s.status !== 'ready' || !refines(view.base, req)) return null;
  const q = view.query;
  const names = pages.at(-1)?.result.candidates ?? [];
  let { row } = view;
  if (q.kind === 'replace') {
    // the alternatives keep the other characters: newly avoiding one of those ends the view
    const kept = Array.from(q.given).filter((_, i) => i !== q.index);
    const lost = (ch: string) => isAvoided(s.table, req, ch) && !isAvoided(s.table, view.base, ch);
    if (kept.some(lost)) return null;
  } else if (q.kind === 'score') {
    const first = names.find((c) => cell(c.total) === cell(q.total));
    if (!first) return null;
    row = first.given;
  } else if (!names.some((c) => c.given === row)) {
    row = names.find((c) => c.given.includes(q.ch))?.given ?? row;
  }
  const next: MoreView = { ...view, row, base: req, items: [], busy: false, error: null };
  // as many as were on screen, and the ones that were still on their way
  const count = Math.max(MORE_COUNT, view.items.length + (view.busy ? MORE_COUNT : 0));
  try {
    const more = await askMore(s, next, count, pages);
    return more.items.length > 0 ? { ...next, ...more } : null;
  } catch (err) {
    return { ...view, busy: false, error: errorText(err) };
  }
}

/** `relist` of the view that is open now; asked anew when the user acts on the view meanwhile. */
async function relisted(req: SuggestRequest, pages: readonly Page[]): Promise<MoreView | null> {
  for (;;) {
    const seq = moreSeq;
    const view = moreView.value;
    const next = view && (await relist(view, req, pages));
    if (seq === moreSeq) return next;
  }
}

/** The form's alternatives, listed again where there is no list of names to bring up to date. */
async function relistForm(): Promise<void> {
  const seq = moreSeq;
  const view = moreView.peek();
  if (view?.row !== 'form' || !refines(view.base, currentRequest())) return;
  const next = await relist(view, currentRequest(), []);
  if (seq !== moreSeq) return;
  moreSeq++;
  moreView.value = next;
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
    base,
    items: [],
    current: null,
    left: 0,
    busy: true,
    error: null,
  };
  moreView.value = view;
  await loadMore(view, ++moreSeq);
}

/** The next names of the open view. */
export async function showMore(): Promise<void> {
  const cur = moreView.value;
  if (!cur || cur.busy || cur.left <= 0) return;
  const view = { ...cur, busy: true, error: null };
  moreView.value = view;
  await loadMore(view, ++moreSeq);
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

// The form's alternatives are for the name and inputs they were opened with; an edit of the preferred
// or avoided entries is left to the update.
effect(() => {
  void [baseKey.value, nameInput.value.given];
  if (moreView.peek()?.row === 'form') closeMore();
});

// Saved per profile.
const isObject = (x: unknown) => typeof x === 'object' && x !== null;
persist('avoid', avoidText, (x) => typeof x === 'string');
/** Missing keys get their default; the dropped `combine` choice goes. */
function migrateNameSelection(x: unknown): unknown {
  if (!isObject(x)) return x;
  const { combine: _gone, ...rest } = x as Record<string, unknown>;
  return { ...DEFAULT_NAME_SELECTION, ...rest };
}
persist(
  'nameSelection',
  nameSelection,
  (x) => isRecord(x) && Array.isArray(x.enabled) && isRecord(x.weights) && isRecord(x.params),
  migrateNameSelection,
);
/** Options saved before `candidates` had two flags (`nameCharsOnly` wins over `commonOnly`); keys added later get their default. */
function migrateSuggestOptions(x: unknown): unknown {
  if (!isObject(x)) return x;
  const { nameCharsOnly, commonOnly, ...rest } = x as Record<string, unknown>;
  const candidates =
    'candidates' in rest
      ? rest.candidates
      : nameCharsOnly === false
        ? commonOnly === false
          ? 'all'
          : 'common'
        : 'names';
  return { ...DEFAULT_SUGGEST, ...rest, candidates };
}
persist(
  'suggestOptions',
  suggestOptions,
  (x) => isObject(x) && 'givenLength' in (x as object),
  migrateSuggestOptions,
);
persist(
  'suggestGender',
  suggestGender,
  (x) => x === 'auto' || x === 'boy' || x === 'girl' || x === 'any',
);
persist('readings', readingChoices, isObject);
persist('suggestLive', suggestLive, (x) => typeof x === 'boolean');

// Results belong to the profile they were computed for.
effect(() => {
  void activeId.value;
  generation++;
  again = false;
  search = null;
  searched.value = null;
  suggestView.value = { status: 'idle' };
  closeMore();
});

/** The pause after the last keystroke before an auto update. */
const TYPING_PAUSE_MS = 400;
effect(() => {
  // also when the inputs become searchable again: an edit may be waiting for that
  void [termsKey.value, canSuggest.value];
  clearTimeout(autoTimer);
  if (suggestLive.value && !composing.value) {
    autoTimer = setTimeout(() => void applyTerms(), TYPING_PAUSE_MS);
  }
});
