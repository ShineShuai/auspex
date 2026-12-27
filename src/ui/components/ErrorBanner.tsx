import { t } from '../../i18n';
import { appError, dismissError } from '../errorState';
import { lang } from '../state';

/** The last error that nothing caught, with what to do about it. Not printed. */
export function ErrorBanner() {
  const L = lang.value;
  const error = appError.value;
  if (!error) return null;
  return (
    <section class="card error no-print" role="alert">
      <p>
        <strong>{t(L, 'appErrorTitle')}</strong> {t(L, 'appErrorHint')}
      </p>
      <details>
        <summary>{t(L, 'errBoundaryDetails')}</summary>
        <p class="muted small">
          {error.message}
          {error.count > 1 && ` (×${error.count})`}
        </p>
      </details>
      <div class="actions">
        <button type="button" onClick={() => location.reload()}>
          {t(L, 'appErrorReload')}
        </button>
        <button type="button" onClick={dismissError}>
          {t(L, 'appErrorDismiss')}
        </button>
      </div>
    </section>
  );
}
