// Owner: Dev B.
import { signal } from '@preact/signals';
import type { ComponentType } from 'preact';
import { useEffect } from 'preact/hooks';
import { t } from '../../i18n';
// Eager on purpose: it registers the share hook, so a link that carries a name works on any route.
import '../components/NameShare';
import { lang } from '../state';

/**
 * The name page loads on its first visit: its components, scoring engine and messages stay out of
 * the main bundle. Only this wrapper and `components/NameShare.ts` are eager.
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
  import('../components/NameBody').then(
    (m) => {
      body.value = { status: 'ready', Body: m.NameBody };
    },
    () => {
      body.value = { status: 'error' };
    },
  );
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
