// @vitest-environment jsdom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../src/ui/app';
import { lang } from '../../src/ui/state';

describe('App shell', () => {
  let root: HTMLElement;

  beforeEach(() => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
  });

  it('renders the shell and the engine smoke result (2000-01-01 = 戊午)', () => {
    render(<App />, root);
    expect(root.textContent).toContain('auspex');
    expect(root.textContent).toContain('戊午');
  });

  it('switches language', async () => {
    render(<App />, root);
    const button = root.querySelector('button');
    expect(button?.textContent).toBe('中文');
    await act(() => button?.click());
    expect(root.textContent).toContain('八字 · 五行 · 姓名评分');
  });
});
