import { useState } from 'preact/hooks';
import { fmt, t } from '../../i18n';
import { BAND_KEYS, headlineScore, scoreBand } from '../nameScore';
import { nameInput } from '../nameState';
import {
  isShortlisted,
  MAX_SHORTLIST,
  removeFromShortlist,
  type ShortName,
  shortlist,
  shortlistRows,
  toggleShortlist,
  useShortName,
} from '../shortlistState';
import { lang } from '../state';
import { moduleKey } from './NameLabels';

const full = (n: ShortName) => `${n.surname}${n.given}`;

/** A star that puts a name on the shortlist and takes it off again. */
export function ShortlistStar({ name }: { name: ShortName }) {
  const L = lang.value;
  const on = isShortlisted(name);
  const isFull = !on && shortlist.value.length >= MAX_SHORTLIST;
  const label = fmt(t(L, 'shortStar'), { name: full(name) });
  return (
    <button
      type="button"
      class="name-star"
      aria-pressed={on}
      aria-label={label}
      title={isFull ? fmt(t(L, 'shortFull'), { max: MAX_SHORTLIST }) : label}
      disabled={isFull}
      onClick={() => toggleShortlist(name)}
    >
      {on ? '★' : '☆'}
    </button>
  );
}

/** The names the user keeps, with their scores side by side. */
export function NameShortlist() {
  const L = lang.value;
  const list = shortlist.value;
  const rows = shortlistRows.value;
  const [status, setStatus] = useState<'' | 'copied' | 'fail'>('');

  const lines = rows.map(({ name, report }, i) =>
    report?.total != null
      ? `${i + 1}. ${full(name)}  ${headlineScore(report.total)}  ${t(L, BAND_KEYS[scoreBand(report.total)])}`
      : `${i + 1}. ${full(name)}`,
  );
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setStatus('copied');
    } catch {
      setStatus('fail');
    }
  };

  return (
    <section class="card name-shortlist-card">
      <h2>
        {t(L, 'shortTitle')}
        {list.length > 0 && (
          <span class="muted">
            {' '}
            · {fmt(t(L, 'shortCount'), { n: list.length, max: MAX_SHORTLIST })}
          </span>
        )}
      </h2>
      {list.length === 0 ? (
        <p class="muted small">{t(L, 'shortEmpty')}</p>
      ) : (
        <>
          <ul class="name-shortlist">
            {rows.map(({ name, report }) => (
              <li key={`${name.surname}|${name.given}`}>
                <div class="name-short-head">
                  <strong class="name-short-name">{full(name)}</strong>
                  {report?.total != null ? (
                    <>
                      <span class="name-short-score">{headlineScore(report.total)}</span>
                      <span class="name-band">{t(L, BAND_KEYS[scoreBand(report.total)])}</span>
                    </>
                  ) : (
                    <span class="muted small">{t(L, 'shortNoScore')}</span>
                  )}
                  <span class="name-short-actions">
                    <button type="button" onClick={() => useShortName(name)}>
                      {t(L, 'suggestUse')}
                    </button>
                    <button
                      type="button"
                      aria-label={fmt(t(L, 'shortRemove'), { name: full(name) })}
                      onClick={() => removeFromShortlist(name)}
                    >
                      ×
                    </button>
                  </span>
                </div>
                {report && (
                  <p class="muted small name-short-modules">
                    {report.modules
                      .map((m) => {
                        const key = moduleKey(m.id);
                        return `${key ? t(L, key) : m.id} ${m.score.toFixed(0)}`;
                      })
                      .join(' · ')}
                  </p>
                )}
                {full(name) === full(nameInput.value) && (
                  <span class="muted small">{t(L, 'shortCurrent')}</span>
                )}
              </li>
            ))}
          </ul>
          <p class="muted small">{t(L, 'shortNote')}</p>
          <div class="actions">
            <button type="button" onClick={() => void copy()}>
              {t(L, 'shortCopy')}
            </button>
            <span class="muted small" role="status">
              {status === 'copied'
                ? t(L, 'exportCopied')
                : status === 'fail'
                  ? t(L, 'exportFail')
                  : ''}
            </span>
          </div>
        </>
      )}
    </section>
  );
}
