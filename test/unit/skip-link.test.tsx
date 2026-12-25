// @vitest-environment jsdom
// The chart page starts with a skip link: a keyboard would otherwise pass some fifty controls before the results.
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../src/ui/app';
import { lang, route } from '../../src/ui/state';

let root: HTMLElement;

describe('the skip link of the chart page', () => {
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

  it('is the first control of the page body, in the part that is not printed', () => {
    const input = root.querySelector('.chart-area-input');
    expect(input?.classList.contains('no-print')).toBe(true);
    const first = input?.querySelector('button, a, input, select, summary');
    expect(first?.classList.contains('skip-link')).toBe(true);
    expect(first?.textContent).toBe('Skip to the results');
  });

  it('moves the focus to the results column', () => {
    act(() => root.querySelector<HTMLButtonElement>('.skip-link')?.click());
    expect(document.activeElement).toBe(root.querySelector('.chart-area-results'));
  });

  it('speaks Chinese too', () => {
    act(() => {
      lang.value = 'zh';
    });
    expect(root.querySelector('.skip-link')?.textContent).toBe('跳到结果');
  });
});
