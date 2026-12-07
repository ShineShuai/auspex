import { render } from 'preact';
import { App } from './ui/app';
import { loadFromHash } from './ui/chartState';
import './ui/styles.css';

// A share link (#/chart?s=...) restores rules, and birth data only if the link carries it.
void loadFromHash(location.hash);
window.addEventListener('hashchange', () => void loadFromHash(location.hash));

const root = document.getElementById('app');
if (root) render(<App />, root);
