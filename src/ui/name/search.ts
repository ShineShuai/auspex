import { batch, computed, effect, signal } from '@preact/signals';
import { canonicalJson } from '../../engine/hash';
import { addChar, dropChar, type SuggestRequest, type SuggestResult } from '../../engine/name';
import { activeId } from '../profilesState';
import {
  avoidText,
  composing,
  readingChoices,
  setGiven,
  suggestLive,
  suggestOptions,
} from './inputs';
import { closeMore, moreView, relisted, relistForm, replaceMore } from './more';
import {
  baseKey,
  baseOf,
  canSuggest,
  currentRequest,
  refines,
  requestKey,
  surnameReadings,
  termsKey,
  termsOf,
} from './request';
import { errorText, type Page, search, setSearch } from './searchState';
import { extensionSettled, type Loaded, tableState } from './table';
import { ensureWholeNames } from './wholeNames';
import { nextJobId, run } from './worker';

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

export const suggestView = signal<SuggestView>({ status: 'idle' });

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
  return run(s, { type: 'suggest', id: nextJobId(), req }, evidence);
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
  await extensionSettled();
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
      setSearch({ req, pages, index: pages.length - 1 });
      searched.value = req;
      replaceMore(more);
      publish();
    });
  } catch (err) {
    if (started !== generation) return;
    setSearch(null);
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

/** Use a suggested given name. */
export function adoptGiven(given: string): void {
  // A suggestion was scored with the default readings of its characters: keep only the surname's.
  readingChoices.value = surnameReadings();
  setGiven(given);
}

// Results belong to the profile they were computed for.
effect(() => {
  void activeId.value;
  generation++;
  again = false;
  setSearch(null);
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
