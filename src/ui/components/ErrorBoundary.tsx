import type { ComponentChildren } from 'preact';
import { useErrorBoundary } from 'preact/hooks';
import { t } from '../../i18n';
import { lang } from '../state';

/**
 * A part of a page that throws while it renders shows a card with the message and a retry, and the rest of the page
 * keeps working. Event handlers and promises are not caught (Preact does not route them here).
 */
export function ErrorBoundary({ children }: { children?: ComponentChildren }) {
  const [error, reset] = useErrorBoundary();
  const L = lang.value;
  if (!error) return children;
  return (
    <section class="card error no-print" role="alert">
      <p>{t(L, 'errBoundary')}</p>
      <div class="actions">
        <button type="button" onClick={reset}>
          {t(L, 'errBoundaryRetry')}
        </button>
      </div>
      <details>
        <summary>{t(L, 'errBoundaryDetails')}</summary>
        <p class="muted small">{String(error)}</p>
      </details>
    </section>
  );
}
