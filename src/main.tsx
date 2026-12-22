import { render } from 'preact';
import { t } from './i18n';
import { App } from './ui/app';
import { openSharedLink } from './ui/profilesState';
import { lang } from './ui/state';
import './ui/styles.css';

// A share link (#/chart?s=...) opens as a new profile; the token is dropped so a reload is clean.
async function openLink(): Promise<void> {
  const { hash } = location;
  if (await openSharedLink(hash, t(lang.value, 'profileShared'))) {
    history.replaceState(null, '', hash.split('?')[0]);
  }
}
void openLink();
window.addEventListener('hashchange', () => void openLink());

const root = document.getElementById('app');
if (root) render(<App />, root);
