// @vitest-environment jsdom
// The notices of the service worker: "saved for offline use" once, and "a new version is ready" with a way to wait.
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../../src/ui/app';
import { lang, route } from '../../src/ui/state';
import { offlineReady, updateReady } from '../../src/ui/updateState';

let root: HTMLElement;
const notice = () => root.querySelector('header + section.card[role="status"]');
const button = (text: string) =>
  [...(notice()?.querySelectorAll('button') ?? [])].find(
    (b) => b.textContent === text,
  ) as HTMLButtonElement;

describe('the update banner', () => {
  beforeEach(() => {
    root = document.createElement('div');
    document.body.append(root);
    lang.value = 'en';
    route.value = 'chart';
    updateReady.value = false;
    offlineReady.value = false;
    act(() => render(<App />, root));
  });
  afterEach(() => {
    act(() => render(null, root));
    root.remove();
  });

  it('is not there until the worker has something to say', () => {
    expect(notice()).toBeNull();
  });

  it('says that the app is saved for offline use, and OK dismisses it', () => {
    act(() => {
      offlineReady.value = true;
    });
    expect(notice()?.textContent).toContain('Saved for offline use');
    expect(root.querySelector('nav')?.previousElementSibling).toBe(notice());
    act(() => button('OK').click());
    expect(notice()).toBeNull();
    expect(offlineReady.value).toBe(false);
  });

  it('says that a new version is ready, with Reload and Later; Later waits', () => {
    act(() => {
      updateReady.value = true;
    });
    expect(notice()?.textContent).toContain('A new version is ready.');
    expect(button('Reload to update')).toBeTruthy();
    act(() => button('Later').click());
    expect(notice()).toBeNull();
  });

  it('puts a new version before the news that the app is saved, and speaks Chinese', () => {
    act(() => {
      offlineReady.value = true;
      updateReady.value = true;
      lang.value = 'zh';
    });
    expect(notice()?.textContent).toContain('新版本已就绪。');
    expect(notice()?.textContent).not.toContain('离线');
  });
});
