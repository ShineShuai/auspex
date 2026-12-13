import { fmt, t } from '../../i18n';
import {
  adoptGiven,
  nameChart,
  nameInput,
  nameView,
  runSuggest,
  suggestOptions,
  suggestView,
} from '../nameState';
import { lang } from '../state';
import './name.css';

export function NameSuggest() {
  const L = lang.value;
  const view = suggestView.value;
  const opts = suggestOptions.value;
  const set = (patch: Partial<typeof opts>): void => {
    suggestOptions.value = { ...opts, ...patch };
  };
  const ready = nameView.value.kind === 'ok' || nameView.value.kind === 'invalid';
  const surnameOk = !(
    nameView.value.kind === 'invalid' && nameView.value.issue !== 'given-length'
  );
  const chart = nameChart.value;
  return (
    <section class="card">
      <h2>{t(L, 'suggestTitle')}</h2>
      <div class="fields">
        <label>
          {t(L, 'suggestLength')}
          <select
            value={String(opts.givenLength)}
            onChange={(e) => set({ givenLength: e.currentTarget.value === '1' ? 1 : 2 })}
          >
            <option value="1">{t(L, 'suggestOne')}</option>
            <option value="2">{t(L, 'suggestTwo')}</option>
          </select>
        </label>
        <label>
          {t(L, 'suggestCount')}
          <input
            type="number"
            min={1}
            max={30}
            value={opts.count}
            onInput={(e) =>
              set({ count: Math.min(30, Math.max(1, Number(e.currentTarget.value) || 1)) })
            }
          />
        </label>
      </div>
      <label class="inline">
        <input
          type="checkbox"
          checked={!opts.commonOnly}
          onChange={(e) => set({ commonOnly: !e.currentTarget.checked })}
        />
        {t(L, 'suggestWider')}
      </label>
      <label class="inline">
        <input
          type="checkbox"
          checked={!opts.nameCharsOnly}
          onChange={(e) => set({ nameCharsOnly: !e.currentTarget.checked })}
        />
        {t(L, 'suggestAnyChar')}
      </label>
      {!chart && <p class="muted small">{t(L, 'suggestNeedChart')}</p>}
      {!surnameOk && <p class="muted small">{t(L, 'suggestNeedSurname')}</p>}
      <p>
        <button
          type="button"
          onClick={() => void runSuggest()}
          disabled={!ready || !surnameOk || !chart || view.status === 'running'}
        >
          {view.status === 'running' ? t(L, 'suggestRunning') : t(L, 'suggestRun')}
        </button>
      </p>
      {view.status === 'error' && (
        <p class="error">{fmt(t(L, 'suggestError'), { message: view.message })}</p>
      )}
      {view.status === 'done' && (
        <>
          <p class="muted small">
            {fmt(t(L, 'suggestResult'), {
              n: view.result.candidates.length,
              pool: view.result.pool,
              evaluated: view.result.evaluated,
              ms: Math.round(view.ms),
            })}
          </p>
          {view.result.candidates.length === 0 ? (
            <p class="muted">{t(L, 'suggestNone')}</p>
          ) : (
            <ol class="name-suggest-list">
              {view.result.candidates.map((c) => (
                <li key={c.given}>
                  <strong>
                    {nameInput.value.surname}
                    {c.given}
                  </strong>{' '}
                  {c.total.toFixed(1)}{' '}
                  <button type="button" onClick={() => adoptGiven(c.given)}>
                    {t(L, 'suggestUse')}
                  </button>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </section>
  );
}
