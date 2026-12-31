// @vitest-environment jsdom
// Structure that a screen reader needs and axe-core flags: a table header cell with a name, and no banner landmark
// inside the settings dialog. The full rule set runs in a real browser (the `axe` flows of tools/browser-check).
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../src/ui/app';
import { lang, route, settingsTab } from '../../src/ui/state';

// jsdom has no modal dialogs.
HTMLDialogElement.prototype.showModal = function () {
  this.setAttribute('open', '');
};
HTMLDialogElement.prototype.close = function () {
  this.removeAttribute('open');
};

let root: HTMLElement;

describe('landmarks and table headers', () => {
  beforeEach(() => {
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    route.value = 'chart';
    act(() => render(<App />, root));
  });
  afterEach(() => {
    act(() => render(null, root));
    root.remove();
  });

  it('gives every table header cell of the chart page a name (the corner cells hold a hidden one)', () => {
    const headers = [...root.querySelectorAll('.chart-area-results th')];
    expect(headers.length).toBeGreaterThan(10);
    expect(headers.filter((th) => (th.textContent ?? '').trim() === '')).toEqual([]);
  });

  it('has one banner (the page header), also on the data settings', async () => {
    await act(() => {
      route.value = 'settings';
      settingsTab.value = 'data';
    });
    expect(root.querySelector('main .card.settings')).not.toBeNull();
    expect(root.querySelectorAll('header')).toHaveLength(1);
    await act(() => {
      route.value = 'chart';
    });
  });
});
