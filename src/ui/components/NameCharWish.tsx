import { useLayoutEffect, useRef } from 'preact/hooks';
import { MAX_PREFERRED, preferredTerms } from '../../engine/name';
import { fmt, t } from '../../i18n';
import { moreView, openMore, suggestLive, suggestOptions, wishChar } from '../nameState';
import { lang } from '../state';

/** A clicked character of a listed name, and the row under which its names would open. */
export interface AskedChar {
  row: string;
  ch: string;
}

interface GivenCharsProps {
  row: string;
  given: string;
  /** Index of the character to highlight. */
  marked?: number;
  onAsk: (asked: AskedChar) => void;
}

/** The characters of a listed given name, each a button that asks what to do with it. */
export function GivenChars({ row, given, marked, onAsk }: GivenCharsProps) {
  const L = lang.value;
  return (
    <>
      {Array.from(given).map((ch, i) => {
        const button = (
          <button
            key={i}
            type="button"
            class="name-char"
            title={fmt(t(L, 'suggestCharTip'), { ch })}
            aria-haspopup="dialog"
            onClick={() => onAsk({ row, ch })}
          >
            {ch}
          </button>
        );
        return i === marked ? <mark key={i}>{button}</mark> : button;
      })}
    </>
  );
}

/** What to do with a character. It asks first: a stray click must not filter names out. */
export function NameCharDialog({ row, ch, onClose }: AskedChar & { onClose: () => void }) {
  const L = lang.value;
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close(); // gives the focus back to the character
  }, []);
  const preferred = preferredTerms(suggestOptions.value);
  const isPreferred = preferred.includes(ch);
  const full = !isPreferred && preferred.length >= MAX_PREFERRED;
  const view = moreView.value;
  const listed = view?.row === row && view.query.kind === 'char' && view.query.ch === ch;
  const title = fmt(t(L, 'suggestWishTitle'), { ch });
  const then = (action: () => Promise<void>) => (): void => {
    onClose();
    void action();
  };
  return (
    <dialog ref={ref} class="name-wish" aria-label={title} onClose={onClose}>
      <p>
        <strong>{title}</strong>
      </p>
      <p class="small">{fmt(t(L, 'suggestWishHint'), { ch })}</p>
      <p class="muted small">{t(L, suggestLive.value ? 'suggestWishNow' : 'suggestWishLater')}</p>
      {isPreferred && <p class="note warn">{fmt(t(L, 'suggestWishMoves'), { ch })}</p>}
      {full && <p class="note warn">{t(L, 'suggestWishFull')}</p>}
      <p class="name-wish-actions">
        {/* first, so that it has the focus: Enter alone changes nothing */}
        <button type="button" onClick={onClose}>
          {t(L, 'suggestWishCancel')}
        </button>
        <button
          type="button"
          disabled={listed}
          onClick={then(() => openMore(row, { kind: 'char', ch }))}
        >
          {fmt(t(L, 'suggestMoreOpenChar'), { ch })}
        </button>
        <button
          type="button"
          disabled={isPreferred || full}
          onClick={then(() => wishChar(ch, 'prefer'))}
        >
          {fmt(t(L, 'suggestWishPrefer'), { ch })}
        </button>
        <button type="button" onClick={then(() => wishChar(ch, 'avoid'))}>
          {fmt(t(L, 'suggestWishAvoid'), { ch })}
        </button>
      </p>
    </dialog>
  );
}
