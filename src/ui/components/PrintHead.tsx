import { profileId } from '../../engine/profile';
import { summaryHead } from '../../i18n/summary';
import type { AnalysisOk } from '../cards/types';
import { birth, modules, resolvedSelection, rules } from '../chartState';
import { lang } from '../state';

/** Shown on paper only: the input panel is hidden when printing, so the sheet says whose chart it is. */
export function PrintHead({ a }: { a: AnalysisOk }) {
  const lines = summaryHead({
    L: lang.value,
    a,
    input: birth.value,
    rules: rules.value,
    profile: profileId({ rules: rules.value, modules: resolvedSelection(modules.value) }),
    val: () => null,
  });
  return (
    <p class="print-only print-head">
      {lines.map((l, i) => (
        <span key={l}>
          {i > 0 ? <br /> : null}
          {l}
        </span>
      ))}
    </p>
  );
}
