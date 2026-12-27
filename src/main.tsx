import { effect } from '@preact/signals';
import { render } from 'preact';
import { t } from './i18n';
import { App } from './ui/app';
import { installErrorHandlers } from './ui/errorState';
import { locked, openSharedLink } from './ui/profilesState';
import { lang } from './ui/state';
import { registerServiceWorker } from './ui/updateState';
import './ui/styles.css';

// A share link (#/chart?s=...) opens as a new profile; the token is dropped so a reload is clean.
async function openLink(): Promise<void> {
  const { hash } = location;
  if (await openSharedLink(hash, t(lang.peek(), 'profileShared'))) {
    history.replaceState(null, '', hash.split('?')[0]);
  }
}
// A locked app opens the link after the passphrase is typed.
effect(() => {
  if (!locked.value) void openLink();
});
window.addEventListener('hashchange', () => void openLink());

installErrorHandlers();
registerServiceWorker();

const root = document.getElementById('app');
if (root) render(<App />, root);
