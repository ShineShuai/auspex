/**
 * One earlier copy of the browser's profile list: the list as it was before the first change of the
 * latest day on which it changed. It is stored as the list is (plain or encrypted), and it shares the
 * list's fate when site data is cleared.
 */
import { signal } from '@preact/signals';
import { parseList } from './profileList';
import { read, write } from './storage';
import { isSealed } from './vault';

const COPY_KEY = 'auspex.profiles.previous';
const DAY_KEY = 'auspex.profiles.previous.day';

/** The day the copy was made (YYYY-MM-DD), or null without one. */
export const previousDay = signal(read(DAY_KEY));
export const previousCopy = (): string | null => read(COPY_KEY);

/** Call before the stored list is replaced; `sealed` says whether the new one is encrypted. */
export function keepPrevious(listKey: string, sealed: boolean): void {
  const today = new Date().toLocaleDateString('en-CA');
  if (read(DAY_KEY) === today) return;
  const current = read(listKey);
  // missing, or not protected like the new list: keep what there is
  if (current === null || isSealed(current) !== sealed) return;
  if (!sealed) {
    const list = parseList(current, true);
    const kept = parseList(read(COPY_KEY));
    // damaged, or nothing in common with the copy (the list was wiped): the copy is worth more
    if (!list || (kept && !kept.some((k) => list.some((p) => p.id === k.id)))) return;
  }
  if (write(COPY_KEY, current) && write(DAY_KEY, today)) previousDay.value = today;
}

export function discardPrevious(): void {
  localStorage.removeItem(COPY_KEY);
  localStorage.removeItem(DAY_KEY);
  previousDay.value = null;
}
