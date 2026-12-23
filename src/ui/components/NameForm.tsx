import { fmt, type MessageKey, t } from '../../i18n';
import { elementName } from '../../i18n/glossary';
import {
  avoidTerms,
  avoidText,
  ensureTable,
  nameChart,
  nameInput,
  nameView,
  setGiven,
  setSurname,
  tableState,
} from '../nameState';
import { lang } from '../state';
import { imeProps, OverrideNote, TermsNote } from './NameTerms';
import './name.css';

const ISSUE_KEYS: Record<string, MessageKey> = {
  'surname-length': 'nameErrSurname',
  'given-length': 'nameErrGiven',
  'not-han': 'nameErrHan',
};

export function NameForm() {
  const L = lang.value;
  const n = nameInput.value;
  const view = nameView.value;
  const chart = nameChart.value;
  const list = (v: number[]): string =>
    v.length > 0
      ? v.map((e) => elementName(L, e)).join(L === 'zh' ? '、' : ', ')
      : t(L, 'nameNoneWord');
  return (
    <section class="card">
      <h2>{t(L, 'nameTitle')}</h2>
      <div class="fields">
        <label>
          {t(L, 'nameFieldSurname')}
          <input
            value={n.surname}
            maxLength={4}
            onInput={(e) => setSurname(e.currentTarget.value.trim())}
          />
        </label>
        <label>
          {t(L, 'nameFieldGiven')}
          <input
            value={n.given}
            maxLength={4}
            onInput={(e) => setGiven(e.currentTarget.value.trim())}
          />
        </label>
        <label>
          {t(L, 'nameFieldAvoid')}
          <input
            value={avoidText.value}
            onInput={(e) => (avoidText.value = e.currentTarget.value)}
            {...imeProps}
          />
        </label>
      </div>
      <p class="muted small">{t(L, 'nameFieldHint')}</p>
      <TermsNote terms={avoidTerms.value} />
      <OverrideNote />
      {view.kind === 'loading' && <p class="muted">{t(L, 'nameLoading')}</p>}
      {view.kind === 'error' && (
        <p class="error">
          {t(L, 'nameLoadError')} <span class="small">{view.message}</span>{' '}
          <button
            type="button"
            onClick={() => ensureTable()}
            disabled={tableState.value.status === 'loading'}
          >
            {t(L, 'nameRetry')}
          </button>
        </p>
      )}
      {view.kind === 'invalid' && (
        <p class="error">{t(L, ISSUE_KEYS[view.issue] ?? 'nameErrHan')}</p>
      )}
      <p class="muted small">
        {chart
          ? fmt(t(L, 'nameChartInfo'), {
              useful: list(chart.useful),
              needs: list(chart.needs),
              avoid: list(chart.avoid),
            })
          : t(L, 'nameChartNone')}
      </p>
    </section>
  );
}
