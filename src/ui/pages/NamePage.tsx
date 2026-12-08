// Owner: Dev B. Replace the placeholder; keep the export name.
import { t } from '../../i18n';
import { lang } from '../state';

export function NamePage() {
  return (
    <section class="card">
      <p class="muted">{t(lang.value, 'soon')}</p>
    </section>
  );
}
