import { fmt, t } from '../../i18n';
import {
  adoptGiven,
  closeMore,
  type MoreItem,
  moreView,
  nameInput,
  openMore,
  showMore,
} from '../nameState';
import { lang } from '../state';
import { type AskedChar, GivenChars } from './NameCharWish';
import { moduleKey } from './NameLabels';
import { OtherCount } from './NameNumerals';
import './name.css';

const sign = (x: number): string =>
  Math.abs(x) < 0.05 ? '±0' : `${x > 0 ? '+' : '−'}${Math.abs(x).toFixed(1)}`;

/** What each module said about an alternative, as a tooltip. */
function modulesText(item: MoreItem): string {
  const L = lang.value;
  return Object.entries(item.modules ?? {})
    .filter(([, score]) => score !== null)
    .map(([id, score]) => {
      const key = moduleKey(id);
      return `${key ? t(L, key) : id}: ${(score as number).toFixed(0)}`;
    })
    .join(' · ');
}

/** The names under a listed name (or under the name in the form): with a character, with a score, or another character. */
export function NameMore({ row, onAsk }: { row: string; onAsk: (asked: AskedChar) => void }) {
  const view = moreView.value;
  if (!view || view.row !== row) return null;
  const L = lang.value;
  const q = view.query;
  const surname = nameInput.value.surname;
  const replacing = q.kind === 'replace';
  const title =
    q.kind === 'char'
      ? fmt(t(L, 'suggestMoreChar'), { ch: q.ch })
      : q.kind === 'score'
        ? fmt(t(L, 'suggestMoreScore'), { score: q.total.toFixed(1) })
        : fmt(t(L, 'suggestMoreReplace'), {
            ch: Array.from(q.given)[q.index] ?? '',
            name: surname + q.given,
          });
  const index = replacing ? q.index : -1;
  return (
    <section class="name-more" aria-label={title}>
      <p class="small">
        <strong>{title}</strong>
        {replacing && view.current !== null && (
          <span class="muted">
            {' '}
            ({fmt(t(L, 'suggestMoreNow'), { score: view.current.toFixed(1) })})
          </span>
        )}
        {q.kind === 'char' && row !== 'form' && row.includes(q.ch) && (
          <>
            {' '}
            <button
              type="button"
              class="link"
              onClick={() =>
                void openMore(row, {
                  kind: 'replace',
                  given: row,
                  index: Array.from(row).indexOf(q.ch),
                })
              }
            >
              {fmt(t(L, 'suggestMoreOpenReplace'), { ch: q.ch })}
            </button>
          </>
        )}
        {q.kind === 'replace' && row !== 'form' && (
          <>
            {' '}
            <button
              type="button"
              class="link"
              onClick={() =>
                void openMore(row, { kind: 'char', ch: Array.from(q.given)[q.index] ?? '' })
              }
            >
              {fmt(t(L, 'suggestMoreOpenChar'), { ch: Array.from(q.given)[q.index] ?? '' })}
            </button>
          </>
        )}
      </p>
      {view.error && <p class="error">{fmt(t(L, 'suggestMoreError'), { message: view.error })}</p>}
      {view.items.length === 0 && !view.busy && !view.error && (
        <p class="muted small">{t(L, 'suggestMoreNone')}</p>
      )}
      <ol class="name-more-list">
        {view.items.map((item) => (
          <li key={item.given} title={replacing ? modulesText(item) : undefined}>
            <strong>
              {surname}
              <GivenChars row={row} given={item.given} marked={index} onAsk={onAsk} />
            </strong>{' '}
            {item.total.toFixed(1)} <OtherCount given={item.given} />
            {item.delta !== null && item.delta !== undefined && (
              <span class={item.delta >= 0 ? 'delta-up' : 'delta-down'}> {sign(item.delta)}</span>
            )}{' '}
            <button type="button" onClick={() => adoptGiven(item.given)}>
              {t(L, 'suggestUse')}
            </button>
          </li>
        ))}
      </ol>
      <p class="name-more-actions">
        {view.busy && <span class="muted small">{t(L, 'suggestRunning')}</span>}
        {!view.busy && view.left > 0 && (
          <button type="button" onClick={() => void showMore()}>
            {fmt(t(L, 'suggestShowMore'), { n: Math.min(10, view.left) })}
          </button>
        )}{' '}
        <button type="button" onClick={() => closeMore()}>
          {t(L, 'suggestClose')}
        </button>
      </p>
    </section>
  );
}
