import { effect, signal } from '@preact/signals';
import {
  type AltQuery,
  avoidedBy,
  type CharTable,
  cell,
  type MoreQuery,
  type NameUse,
  preferredTerms,
  type SuggestRequest,
} from '../../engine/name';
import { nameInput } from '../share';
import { baseKey, currentRequest, refines } from './request';
import { errorText, type Page, search } from './searchState';
import { type Loaded, tableState } from './table';
import { ensureWholeNames } from './wholeNames';
import { nextJobId, run } from './worker';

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

/** Show `view` in place of the open one; an answer still on its way for that one is dropped. */
export function replaceMore(view: MoreView | null): void {
  moreSeq++;
  moreView.value = view;
}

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
      { type: 'alternatives', id: nextJobId(), req: view.base, query },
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
  const { result } = await run(
    s,
    { type: 'more', id: nextJobId(), req: view.base, query },
    evidence,
  );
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
export async function relisted(
  req: SuggestRequest,
  pages: readonly Page[],
): Promise<MoreView | null> {
  for (;;) {
    const seq = moreSeq;
    const view = moreView.value;
    const next = view && (await relist(view, req, pages));
    if (seq === moreSeq) return next;
  }
}

/** The form's alternatives, listed again where there is no list of names to bring up to date. */
export async function relistForm(): Promise<void> {
  const seq = moreSeq;
  const view = moreView.peek();
  if (view?.row !== 'form' || !refines(view.base, currentRequest())) return;
  const next = await relist(view, currentRequest(), []);
  if (seq !== moreSeq) return;
  replaceMore(next);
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

// The form's alternatives are for the name and inputs they were opened with; an edit of the preferred
// or avoided entries is left to the update.
effect(() => {
  void [baseKey.value, nameInput.value.given];
  if (moreView.peek()?.row === 'form') closeMore();
});
