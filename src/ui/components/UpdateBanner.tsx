import { t } from '../../i18n';
import { lang } from '../state';
import { applyUpdate, offlineReady, updateReady } from '../updateState';

/** Says that the app is saved for offline use, or that a newer build waits. Not printed. */
export function UpdateBanner() {
  const L = lang.value;
  if (updateReady.value) {
    return (
      <section class="card no-print" role="status">
        <p>{t(L, 'updateReady')}</p>
        <div class="actions">
          <button type="button" onClick={() => applyUpdate()}>
            {t(L, 'updateReload')}
          </button>
          <button
            type="button"
            onClick={() => {
              updateReady.value = false;
            }}
          >
            {t(L, 'updateLater')}
          </button>
        </div>
      </section>
    );
  }
  if (offlineReady.value) {
    return (
      <section class="card no-print" role="status">
        <p>{t(L, 'offlineReady')}</p>
        <div class="actions">
          <button
            type="button"
            onClick={() => {
              offlineReady.value = false;
            }}
          >
            {t(L, 'updateOk')}
          </button>
        </div>
      </section>
    );
  }
  return null;
}
