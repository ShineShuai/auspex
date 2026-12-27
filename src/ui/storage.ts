/** localStorage that reports failure instead of throwing (private mode, quota, blocked). */
export const read = (key: string): string | null => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};

export function write(key: string, value: string): boolean {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

/** Today on this computer, as YYYY-MM-DD. */
export const today = (): string => new Date().toLocaleDateString('en-CA');

/**
 * Ask the browser not to evict our data when disk space runs low. Call it from a click only: Firefox
 * asks the person, other browsers decide silently and may refuse.
 */
export function askToKeep(): void {
  navigator.storage?.persist?.().catch(() => {});
}
