import { isSound, unknownTerms } from '../../engine/name';
import { fmt, t } from '../../i18n';
import { composing, sparedTerms, tableState } from '../nameState';
import { lang } from '../state';

/** For a terms input: no auto update while an input method is still composing. */
export const imeProps = {
  onCompositionStart: () => {
    composing.value = true;
  },
  onCompositionEnd: () => {
    composing.value = false;
  },
};

/** How the page read a list of characters and pinyin, and what in it can never match. */
export function TermsNote({ terms }: { terms: readonly string[] }) {
  const L = lang.value;
  const table = tableState.value;
  const unknown = table.status === 'ready' ? unknownTerms(table.table, terms) : [];
  return (
    <>
      {terms.some(isSound) && (
        <p class="muted small">{fmt(t(L, 'nameTermsRead'), { terms: terms.join(' · ') })}</p>
      )}
      {unknown.length > 0 && (
        <p class="note warn">{fmt(t(L, 'suggestPreferUnknown'), { chars: unknown.join(' ') })}</p>
      )}
    </>
  );
}

/** Says what the avoid input does not catch because it is preferred. */
export function OverrideNote() {
  const terms = sparedTerms.value;
  if (terms.length === 0) return null;
  return (
    <p class="muted small">
      {fmt(t(lang.value, 'nameTermsOverride'), { terms: terms.join(' ') })}
    </p>
  );
}
