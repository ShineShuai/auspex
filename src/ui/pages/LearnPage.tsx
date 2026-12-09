// Owner: Dev A. Data sources and credits (the GeoNames licence requires attribution).
import { t } from '../../i18n';
import { lang } from '../state';

export function LearnPage() {
  const L = lang.value;
  return (
    <section class="card">
      <h2>{t(L, 'learnTitle')}</h2>
      <ul>
        <li>{t(L, 'learnCities')}</li>
        <li>{t(L, 'learnLunar')}</li>
        <li>{t(L, 'learnSolar')}</li>
      </ul>
      <p class="muted small">{t(L, 'cityAttribution')}</p>
    </section>
  );
}
