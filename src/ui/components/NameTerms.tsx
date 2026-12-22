import { isSound, unknownTerms } from '../../engine/name';
import { fmt, t } from '../../i18n';
import { tableState } from '../nameState';
import { lang } from '../state';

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
