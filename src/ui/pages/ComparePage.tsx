// Owner: Dev A. Replace the placeholder; keep the export name.
import { t } from '../../i18n';
import { lang } from '../state';

export function ComparePage() {
  return (
    <section class="card">
      <p class="muted">{t(lang.value, 'soon')}</p>
    </section>
  );
}
