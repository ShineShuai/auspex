import { fmt, type Lang, t } from '../../i18n';
import {
  adoptGiven,
  type GenderChoice,
  nameChart,
  nameInput,
  nameView,
  resolvedGender,
  runSuggest,
  suggestGender,
  suggestNext,
  suggestOptions,
  suggestPrev,
  suggestView,
} from '../nameState';
import { lang } from '../state';
import './name.css';

function genderName(L: Lang): string {
  const g = resolvedGender('auto');
  return t(
    L,
    g === 'boy' ? 'suggestGenderBoy' : g === 'girl' ? 'suggestGenderGirl' : 'suggestGenderAny',
  );
}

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
          {t(L, 'suggestGender')}
          <select
            value={suggestGender.value}
            onChange={(e) => {
              suggestGender.value = e.currentTarget.value as GenderChoice;
            }}
          >
            <option value="auto">{fmt(t(L, 'suggestGenderAuto'), { now: genderName(L) })}</option>
            <option value="any">{t(L, 'suggestGenderAny')}</option>
            <option value="boy">{t(L, 'suggestGenderBoy')}</option>
            <option value="girl">{t(L, 'suggestGenderGirl')}</option>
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
      <p class="muted small">{t(L, 'suggestGenderNote')}</p>
      {opts.nameCharsOnly && <p class="muted small">{t(L, 'suggestPoolNote')}</p>}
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
          {view.page === 1 && view.result.ties > 1 && view.result.top !== null && (
            <p class="muted small">
              {fmt(t(L, 'suggestTies'), {
                ties: view.result.ties,
                evaluated: view.result.evaluated,
                top: view.result.top.toFixed(1),
              })}
            </p>
          )}
          {view.result.evidence && <p class="muted small">{t(L, 'suggestEvidenceNote')}</p>}
          {view.result.candidates.length === 0 ? (
            <p class="muted">{t(L, 'suggestNone')}</p>
          ) : (
            <ol class="name-suggest-list" start={view.offset + 1}>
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
                  {c.use && (
                    <span class="muted small" title={t(L, 'suggestSeenTip')}>
                      {' '}
                      {fmt(t(L, c.use.g >= 0 ? 'suggestSeenMen' : 'suggestSeenWomen'), {
                        n: c.use.n,
                        share: Math.round(50 + Math.abs(c.use.g) / 2),
                      })}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          )}
          {view.result.candidates.length > 0 && (view.page > 1 || view.hasNext) && (
            <nav class="name-pager" aria-label={t(L, 'suggestPager')}>
              <button
                type="button"
                onClick={() => suggestPrev()}
                disabled={view.page <= 1 || view.busy}
              >
                {t(L, 'suggestPrev')}
              </button>
              <span class="muted small" aria-live="polite">
                {view.busy
                  ? t(L, 'suggestRunning')
                  : fmt(t(L, 'suggestPage'), { page: view.page, left: view.result.left })}
              </span>
              <button
                type="button"
                onClick={() => void suggestNext()}
                disabled={!view.hasNext || view.busy}
              >
                {t(L, 'suggestNext')}
              </button>
            </nav>
          )}
          {view.result.candidates.length > 0 && (view.page > 1 || view.hasNext) && (
            <p class="muted small">{t(L, 'suggestPagesNote')}</p>
          )}
        </>
      )}
    </section>
  );
}
