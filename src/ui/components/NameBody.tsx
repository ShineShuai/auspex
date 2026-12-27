// The name page itself; `pages/NamePage.tsx` loads this file on the first visit.
import { useEffect, useRef } from 'preact/hooks';
import { t } from '../../i18n';
import { ensureTable } from '../nameState';
import { lang } from '../state';
import { NameForm } from './NameForm';
import { NameHourNote } from './NameHourNote';
import { NameModules } from './NameModules';
import { NameResult } from './NameResult';
import { NameShortlist } from './NameShortlist';
import { NameSuggest } from './NameSuggest';

/**
 * Four cells in the document order form, modules, result, suggestions (the order a keyboard has always had);
 * `name.css` places them: a phone shows the result right after the form, the modules after it.
 */
export function NameBody() {
  const L = lang.value;
  const result = useRef<HTMLDivElement>(null);
  useEffect(() => ensureTable(), []);
  return (
    <div class="layout name-layout">
      <div class="stack name-area name-area-form">
        {/* the first stop of the page: the modules are some thirty controls before the result */}
        <button type="button" class="skip-link" onClick={() => result.current?.focus()}>
          {t(L, 'skipToResults')}
        </button>
        <NameForm />
      </div>
      <div class="stack name-area name-area-modules">
        <NameModules />
      </div>
      <div class="stack name-area name-area-result" ref={result} tabIndex={-1}>
        <NameHourNote />
        <NameResult />
        <NameShortlist />
      </div>
      <div class="name-area name-area-suggest">
        <NameSuggest />
      </div>
    </div>
  );
}
