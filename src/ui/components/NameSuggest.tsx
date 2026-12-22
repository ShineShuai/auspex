import { datasetStats, type LuckFilter, preferredChars } from '../../engine/name';
import { fmt, type Lang, t } from '../../i18n';
import {
  adoptGiven,
  type GenderChoice,
  moreView,
  nameChart,
  nameInput,
  nameView,
  openMore,
  resolvedGender,
  runSuggest,
  suggestGender,
  suggestNext,
  suggestOptions,
  suggestPrev,
  suggestStale,
  suggestView,
  tableState,
} from '../nameState';
import { lang } from '../state';
import { NameMore } from './NameMore';
import './name.css';

/** The two options behind the one choice of candidates; the fourth combination (names only, whole list) is the first. */
const CANDIDATE_LABELS = {
  names: 'suggestCandNames',
  common: 'suggestCandCommon',
  all: 'suggestCandAll',
} as const;

const candidatesOf = (o: {
  nameCharsOnly: boolean;
  commonOnly: boolean;
}): keyof typeof CANDIDATE_LABELS => (o.nameCharsOnly ? 'names' : o.commonOnly ? 'common' : 'all');

const candidateOptions = (v: string): { nameCharsOnly: boolean; commonOnly: boolean } =>
  v === 'common'
    ? { nameCharsOnly: false, commonOnly: true }
    : v === 'all'
      ? { nameCharsOnly: false, commonOnly: false }
      : { nameCharsOnly: true, commonOnly: true };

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
  const preferred = preferredChars(opts);
  const table = tableState.value;
  const unknownPreferred =
    table.status === 'ready' ? preferred.filter((ch) => !table.table.get(ch)) : [];
  const open = moreView.value;
  const formGiven = Array.from(nameInput.value.given);
  const surname = nameInput.value.surname;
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
        {t(L, 'suggestCandidates')}
        <select
          value={candidatesOf(opts)}
          onChange={(e) => set(candidateOptions(e.currentTarget.value))}
        >
          {Object.entries(CANDIDATE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {t(L, label)}
            </option>
          ))}
        </select>
      </label>
      {opts.nameCharsOnly && <p class="muted small">{t(L, 'suggestPoolNote')}</p>}
      <label class="inline">
        {t(L, 'suggestLuck')}
        <select
          value={opts.luck}
          onChange={(e) => set({ luck: e.currentTarget.value as LuckFilter })}
        >
          <option value="any">{t(L, 'suggestLuckAny')}</option>
          <option value="ji">{t(L, 'suggestLuckJi')}</option>
          <option value="notXiong">{t(L, 'suggestLuckNotXiong')}</option>
        </select>
      </label>
      {table.status === 'ready' && (
        <p class="muted small">
          {fmt(t(L, 'suggestLuckStats'), {
            name: t(L, CANDIDATE_LABELS[candidatesOf(opts)]),
            ...datasetStats(table.table, opts),
          })}
        </p>
      )}
      {opts.luck !== 'any' && <p class="muted small">{t(L, 'suggestLuckNote')}</p>}
      <label class="inline">
        {t(L, 'suggestPrefer')}
        <input
          type="text"
          size={8}
          maxLength={12}
          value={opts.prefer}
          onInput={(e) => set({ prefer: e.currentTarget.value })}
        />
      </label>
      <label class="inline">
        <input
          type="checkbox"
          checked={opts.preferAll}
          disabled={preferred.length < 2}
          onChange={(e) => set({ preferAll: e.currentTarget.checked })}
        />
        {t(L, 'suggestPreferAll')}
      </label>
      <label class="inline">
        <input
          type="checkbox"
          checked={opts.uniqueNames}
          onChange={(e) => set({ uniqueNames: e.currentTarget.checked })}
        />
        {t(L, 'suggestUnique')}
      </label>
      {preferred.length > 0 && <p class="muted small">{t(L, 'suggestPreferNote')}</p>}
      {unknownPreferred.length > 0 && (
        <p class="muted small">
          {fmt(t(L, 'suggestPreferUnknown'), { chars: unknownPreferred.join(' ') })}
        </p>
      )}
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
          {suggestStale.value && (
            <p class="note warn" role="status">
              {t(L, 'suggestStale')}
            </p>
          )}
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
          {view.result.hidden > 0 && (
            <p class="muted small">{fmt(t(L, 'suggestHidden'), { n: view.result.hidden })}</p>
          )}
          {view.result.candidates.length === 0 ? (
            <p class="muted">{t(L, 'suggestNone')}</p>
          ) : (
            <ol class="name-suggest-list" start={view.offset + 1}>
              {view.result.candidates.map((c, i, all) => {
                const level = c.same && all[i - 1]?.total !== c.total;
                return (
                  <li key={c.given}>
                    <strong>
                      {surname}
                      {Array.from(c.given).map((ch, k) => (
                        <button
                          key={k}
                          type="button"
                          class="name-char"
                          title={fmt(t(L, 'suggestCharTip'), { ch })}
                          aria-expanded={
                            open?.row === c.given &&
                            open.query.kind === 'char' &&
                            open.query.ch === ch
                          }
                          onClick={() => void openMore(c.given, { kind: 'char', ch })}
                        >
                          {ch}
                        </button>
                      ))}
                    </strong>{' '}
                    {c.total.toFixed(1)}{' '}
                    {level && (
                      <button
                        type="button"
                        class="name-badge"
                        aria-expanded={open?.row === c.given && open.query.kind === 'score'}
                        onClick={() => void openMore(c.given, { kind: 'score', total: c.total })}
                      >
                        {fmt(t(L, 'suggestSame'), { n: c.same ?? 0 })}
                      </button>
                    )}{' '}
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
                    <NameMore row={c.given} />
                  </li>
                );
              })}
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
      {chart && formGiven.length > 0 && formGiven.length <= 2 && (
        <div class="name-form-alt">
          <h3 class="small">{t(L, 'suggestFormTitle')}</h3>
          <p class="muted small">{t(L, 'suggestFormNote')}</p>
          <p>
            <strong>
              {surname}
              {nameInput.value.given}
            </strong>{' '}
            {formGiven.map((ch, index) => (
              <button
                key={index}
                type="button"
                aria-expanded={
                  open?.row === 'form' &&
                  open.query.kind === 'replace' &&
                  open.query.index === index
                }
                onClick={() =>
                  void openMore('form', { kind: 'replace', given: nameInput.value.given, index })
                }
              >
                {fmt(t(L, 'suggestFormButton'), { ch })}
              </button>
            ))}
          </p>
          <NameMore row="form" />
        </div>
      )}
    </section>
  );
}
