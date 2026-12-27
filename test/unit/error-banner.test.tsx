// @vitest-environment jsdom
// An error that no boundary sees (a handler, a timer, a promise) shows a banner; the console still gets it.
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../src/ui/app';
import {
  appError,
  dismissError,
  installErrorHandlers,
  reportError,
} from '../../src/ui/errorState';
import { lang, route } from '../../src/ui/state';

let root: HTMLElement;
let uninstall: () => void;
// a target of our own: the test runner listens to the errors of the real window and would report these as failures
let target: EventTarget;
const banner = () => root.querySelector('header + section.card.error[role="alert"]');
const fire = (error: unknown) =>
  act(() => {
    target.dispatchEvent(
      new ErrorEvent('error', {
        error,
        message: error instanceof Error ? error.message : String(error),
      }),
    );
  });
const reject = (reason: unknown) =>
  act(() => {
    const e = new Event('unhandledrejection');
    Object.assign(e, { reason });
    target.dispatchEvent(e);
  });

describe('the error banner', () => {
  beforeEach(() => {
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    route.value = 'chart';
    appError.value = null;
    target = new EventTarget();
    uninstall = installErrorHandlers(target as unknown as Window);
    act(() => render(<App />, root));
  });
  afterEach(() => {
    uninstall();
    act(() => render(null, root));
    root.remove();
  });

  it('is not there until something fails', () => {
    expect(banner()).toBeNull();
  });

  it('shows an error of a handler or a timer, under the header, with the message in the details', () => {
    fire(new Error('boom in a timer'));
    expect(banner()?.textContent).toContain('Something went wrong.');
    expect(banner()?.querySelector('details')?.textContent).toContain('boom in a timer');
    expect(banner()?.querySelector('details')?.open).toBe(false);
    expect(root.querySelector('nav')?.previousElementSibling).toBe(banner());
  });

  it('shows a promise that nobody awaited', () => {
    reject(new Error('late failure'));
    expect(banner()?.textContent).toContain('late failure');
    reject('a string reason');
    expect(banner()?.textContent).toContain('a string reason');
  });

  it('counts the same message in a row and replaces a different one', () => {
    fire(new Error('same'));
    fire(new Error('same'));
    expect(banner()?.textContent).toContain('(×2)');
    fire(new Error('other'));
    expect(banner()?.textContent).toContain('other');
    expect(banner()?.textContent).not.toContain('(×');
  });

  it('ignores what is not a failure of the page', () => {
    fire('ResizeObserver loop completed with undelivered notifications.');
    fire('Script error.');
    reportError('');
    reportError(undefined);
    expect(banner()).toBeNull();
  });

  it('is dismissed with its button, and speaks Chinese', () => {
    fire(new Error('x'));
    act(() => {
      lang.value = 'zh';
    });
    expect(banner()?.textContent).toContain('出了点问题。');
    const dismiss = [...(banner()?.querySelectorAll('button') ?? [])].find(
      (b) => b.textContent === '关闭',
    );
    act(() => (dismiss as HTMLButtonElement).click());
    expect(banner()).toBeNull();
    expect(appError.value).toBeNull();
    dismissError(); // nothing to dismiss: no error
  });

  it('stops listening when it is uninstalled', () => {
    uninstall();
    fire(new Error('not heard'));
    expect(banner()).toBeNull();
    uninstall = installErrorHandlers(target as unknown as Window);
  });
});
