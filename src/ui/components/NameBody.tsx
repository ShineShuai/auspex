// Owner: Dev B. The name page itself; `pages/NamePage.tsx` loads this file on the first visit.
import { useEffect } from 'preact/hooks';
import { ensureTable } from '../nameState';
import { NameForm } from './NameForm';
import { NameModules } from './NameModules';
import { NameResult } from './NameResult';
import { NameSuggest } from './NameSuggest';

export function NameBody() {
  useEffect(() => ensureTable(), []);
  return (
    <div class="layout name-layout">
      <div class="stack name-area name-area-left">
        <NameForm />
        <NameModules />
      </div>
      <div class="name-area name-area-result">
        <NameResult />
      </div>
      <div class="name-area name-area-suggest">
        <NameSuggest />
      </div>
    </div>
  );
}
