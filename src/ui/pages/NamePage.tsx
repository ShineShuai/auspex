// Owner: Dev B.
import { useEffect } from 'preact/hooks';
import { NameForm } from '../components/NameForm';
import { NameModules } from '../components/NameModules';
import { NameResult } from '../components/NameResult';
import { NameSuggest } from '../components/NameSuggest';
import { ensureTable } from '../nameState';

export function NamePage() {
  useEffect(() => ensureTable(), []);
  return (
    <div class="layout name-layout">
      <div class="stack">
        <NameForm />
        <NameModules />
      </div>
      <div class="stack">
        <NameResult />
        <NameSuggest />
      </div>
    </div>
  );
}
