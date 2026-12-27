import { signal } from '@preact/signals';

/**
 * What the error boundaries cannot see: an error in an event handler, in a timer or in a promise that nobody awaits
 * (Preact routes only the errors of rendering to a boundary). The page keeps the last one and says so in a banner; the
 * console still gets it.
 */
export interface AppError {
  message: string;
  /** How many times the same message came in a row. */
  count: number;
}

export const appError = signal<AppError | null>(null);

/** Noise that is not a failure of the page: a browser's own complaint, or an error of a script of another origin. */
const IGNORED = [/ResizeObserver loop/i, /^Script error\.?$/i];

function describe(reason: unknown): string {
  if (reason instanceof Error) return reason.message || reason.name;
  if (typeof reason === 'string') return reason;
  try {
    return JSON.stringify(reason) ?? '';
  } catch {
    return '';
  }
}

export function reportError(reason: unknown): void {
  const message = describe(reason).slice(0, 300);
  if (!message || IGNORED.some((re) => re.test(message))) return;
  const now = appError.peek();
  appError.value =
    now?.message === message ? { message, count: now.count + 1 } : { message, count: 1 };
}

export const dismissError = (): void => {
  appError.value = null;
};

/** Listens for the errors that nothing catches. Returns what removes the listeners again. */
export function installErrorHandlers(target: Window = window): () => void {
  const onError = (e: ErrorEvent) => reportError(e.error ?? e.message);
  const onRejection = (e: PromiseRejectionEvent) => reportError(e.reason);
  target.addEventListener('error', onError);
  target.addEventListener('unhandledrejection', onRejection);
  return () => {
    target.removeEventListener('error', onError);
    target.removeEventListener('unhandledrejection', onRejection);
  };
}
