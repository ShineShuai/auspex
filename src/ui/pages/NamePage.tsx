import { signal } from '@preact/signals';
import type { ComponentType } from 'preact';
import { useEffect } from 'preact/hooks';
import { t } from '../../i18n';
import { lang } from '../state';

/**
 * The name page loads on its first visit: its components, scoring engine and messages stay out of
 * the main bundle. Only this wrapper and `share.ts` (the name's signal, so that a link with a name works on any route) are eager. The character data is
 * requested together with the page chunk, not after it.
 */
type BodyState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready'; Body: ComponentType }
  | { status: 'error' };

const body = signal<BodyState>({ status: 'idle' });

/** Starts loading the page unless it is loaded or loading; a failed load can be retried. */
export function loadNameBody(): void {
  const { status } = body.value;
  if (status === 'loading' || status === 'ready') return;
  body.value = { status: 'loading' };
  // The page asks for the character data as soon as it renders. Ask now, beside the page chunk, not after
  // the chunk has run: the chunks are the ones the engine imports later (same modules), so nothing is
  // fetched twice, and only a visit of this page starts them. A failure is the engine's to report.
  void import('../../../data/chars.json').catch(() => undefined);
  void import('../../../data/chars-elements.json').catch(() => undefined);
  void (async () => {
    try {
      // `await` in a `try`, not `.then(done, failed)` on the import: the build wraps an import in a preload of the
      // chunk's stylesheet and moves the `.then` inside that wrapper, so a stylesheet that cannot be fetched (offline)
      // rejected without reaching `failed`, and the page stayed on "Loading" with an error nobody handled.
      const m = await import('../components/NameBody');
      body.value = { status: 'ready', Body: m.NameBody };
    } catch {
      body.value = { status: 'error' };
    }
  })();
}

export function NamePage() {
  useEffect(loadNameBody, []);
  const s = body.value;
  if (s.status === 'ready') return <s.Body />;
  const L = lang.value;
  if (s.status === 'error') {
    return (
      <div class="stack">
        <p role="alert">{t(L, 'namePageLoadError')}</p>
        <button type="button" onClick={loadNameBody}>
          {t(L, 'nameRetry')}
        </button>
      </div>
    );
  }
  return (
    <p class="muted" role="status">
      {t(L, 'namePageLoading')}
    </p>
  );
}
