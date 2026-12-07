import type { Step } from '../../engine/receipt';
import { t } from '../../i18n';
import { explain } from '../../i18n/explain';
import { lang } from '../state';

export function Receipt({ trace }: { trace: Step[] }) {
  const L = lang.value;
  return (
    <section class="card">
      <h2>{t(L, 'receiptTitle')}</h2>
      <ol class="receipt">
        {trace.map((step) => (
          <li key={step.id}>{explain(step, L)}</li>
        ))}
      </ol>
    </section>
  );
}
