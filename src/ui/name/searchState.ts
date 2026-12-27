import type { SuggestRequest, SuggestResult } from '../../engine/name';

/** The names of one page and how long they took. */
export interface Page {
  result: SuggestResult;
  ms: number;
}

/** One search and the pages computed so far; a new search replaces them. The request is kept, so that a next page answers the same question. */
export interface Search {
  req: SuggestRequest;
  pages: Page[];
  index: number;
}
export let search: Search | null = null;
export const setSearch = (next: Search | null): void => {
  search = next;
};

export const errorText = (err: unknown): string =>
  err instanceof Error ? err.message : String(err);
