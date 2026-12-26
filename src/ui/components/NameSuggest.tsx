import { useState } from 'preact/hooks';
import {
  type Candidates,
  cell,
  datasetStats,
  type LuckFilter,
  preferredTerms,
} from '../../engine/name';
import { fmt, type Lang, t } from '../../i18n';
import {
  adoptGiven,
  canSuggest,
  type GenderChoice,
  moreView,
  nameChart,
  nameInput,
  nameView,
  openMore,
  resolvedGender,
  runSuggest,
  suggestGender,
  suggestLive,
  suggestNext,
  suggestOptions,
  suggestPrev,
  suggestStale,
  suggestView,
  tableState,
} from '../nameState';
import { lang } from '../state';
import { type AskedChar, GivenChars, NameCharDialog } from './NameCharWish';
import { ListingNote } from './NameListing';
import { NameMore } from './NameMore';
import { OtherCount } from './NameNumerals';
import { ShortlistStar } from './NameShortlist';
import { imeProps, OverrideNote, TermsNote } from './NameTerms';
import { NumberField } from './NumberField';
import './name.css';

/** The two options behind the one choice of candidates; the fourth combination (names only, whole list) is the first. */
const CANDIDATE_LABELS = {
  names: 'suggestCandNames',
  common: 'suggestCandCommon',
  all: 'suggestCandAll',
} as const;

function genderName(L: Lang): string {
  const g = resolvedGender('auto');
  return t(
    L,
    g === 'boy' ? 'suggestGenderBoy' : g === 'girl' ? 'suggestGenderGirl' : 'suggestGenderAny',
  );
}

export function NameSuggest() {
  const L = lang.value;
  const [asked, setAsked] = useState<AskedChar | null>(null);
  const view = suggestView.value;
  const opts = suggestOptions.value;
  const set = (patch: Partial<typeof opts>): void => {
    suggestOptions.value = { ...opts, ...patch };
  };
  const surnameOk = !(
    nameView.value.kind === 'invalid' && nameView.value.issue !== 'given-length'
  );
  const chart = nameChart.value;
  const preferred = preferredTerms(opts);
  const table = tableState.value;
  const open = moreView.value;
  const formGiven = Array.from(nameInput.value.given);
  const surname = nameInput.value.surname;
  return (
    <section class="card">
      <h2>{t(L, 'suggestTitle')}</h2>
      <div class="fields name-suggest-fields">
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
          <NumberField
            min={1}
            max={30}
            value={opts.count}
            onValue={(n) => set({ count: Math.min(30, Math.max(1, Math.round(n))) })}
          />
        </label>
      </div>
      <label class="inline">
        {t(L, 'suggestCandidates')}
        <select
          value={opts.candidates}
          onChange={(e) => set({ candidates: e.currentTarget.value as Candidates })}
        >
          {Object.entries(CANDIDATE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {t(L, label)}
            </option>
          ))}
        </select>
      </label>
      {opts.candidates === 'names' && <p class="muted small">{t(L, 'suggestPoolNote')}</p>}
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
            name: t(L, CANDIDATE_LABELS[opts.candidates]),
            ...datasetStats(table.table, opts),
          })}
        </p>
      )}
      {opts.luck !== 'any' && <p class="muted small">{t(L, 'suggestLuckNote')}</p>}
      <label class="inline name-prefer">
        {t(L, 'suggestPrefer')}
        <input
          type="text"
          size={16}
          value={opts.prefer}
          onInput={(e) => set({ prefer: e.currentTarget.value })}
          {...imeProps}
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
      <TermsNote terms={preferred} />
      <OverrideNote />
      {!chart && <p class="muted small">{t(L, 'suggestNeedChart')}</p>}
      {!surnameOk && <p class="muted small">{t(L, 'suggestNeedSurname')}</p>}
      <div class="name-run">
        <button
          type="button"
          onClick={() => void runSuggest()}
          disabled={!canSuggest.value || view.status === 'running'}
        >
          {view.status === 'running' ? t(L, 'suggestRunning') : t(L, 'suggestRun')}
        </button>
        <label class="inline">
          <input
            type="checkbox"
            checked={suggestLive.value}
            onChange={(e) => {
              suggestLive.value = e.currentTarget.checked;
            }}
          />
          {t(L, 'suggestLive')}
        </label>
      </div>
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
          {/* what a reader needs to read the order: after the summary line, one click away */}
          {((view.page === 1 && view.result.ties > 1 && view.result.top !== null) ||
            view.result.evidence ||
            view.result.hidden > 0) && (
            <details class="name-notes">
              <summary>{t(L, 'suggestReadTitle')}</summary>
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
            </details>
          )}
          {view.result.unmet && (
            <p class="note warn">
              {fmt(t(L, 'suggestUnmet'), { terms: view.result.unmet.join(' ') })}
            </p>
          )}
          {view.result.candidates.length === 0 ? (
            <p class="muted">{t(L, 'suggestNone')}</p>
          ) : (
            <ol
              class="name-suggest-list"
              start={view.offset + 1}
              aria-busy={view.busy}
              style={`--rows: ${Math.ceil(view.result.candidates.length / 2)}`}
            >
              {view.result.candidates.map((c, i, all) => {
                // One badge a score, on its first name. Equal scores can differ in the last digit of
                // the floating-point sum, so they are compared as the search compares them.
                const above = all[i - 1];
                const level = c.same && !(above && cell(above.total) === cell(c.total));
                return (
                  <li key={c.given}>
                    <strong>
                      {surname}
                      <GivenChars row={c.given} given={c.given} onAsk={setAsked} />
                    </strong>{' '}
                    {c.total.toFixed(1)} <OtherCount given={c.given} />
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
                    </button>{' '}
                    <ShortlistStar name={{ surname, given: c.given }} />
                    {c.use && (
                      <span class="muted small" title={t(L, 'suggestSeenTip')}>
                        {' '}
                        {fmt(t(L, c.use.g >= 0 ? 'suggestSeenMen' : 'suggestSeenWomen'), {
                          n: c.use.n,
                          share: Math.round(50 + Math.abs(c.use.g) / 2),
                        })}
                      </span>
                    )}
                    <NameMore row={c.given} onAsk={setAsked} />
                  </li>
                );
              })}
            </ol>
          )}
          {/* the view of a name that an update took off the list */}
          {open &&
            open.row !== 'form' &&
            !view.result.candidates.some((c) => c.given === open.row) && (
              <NameMore row={open.row} onAsk={setAsked} />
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
          <ListingNote />
          <NameMore row="form" onAsk={setAsked} />
        </div>
      )}
      {asked && <NameCharDialog {...asked} onClose={() => setAsked(null)} />}
    </section>
  );
}
