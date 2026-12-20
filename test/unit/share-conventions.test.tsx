// @vitest-environment jsdom
// A share link records the conventions version of the app that made it, and an opened link from
// another version says so (A-D2).
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CONVENTIONS_VERSION, DEFAULT_RULES } from '../../src/engine/profile';
import {
  decodeShared,
  encodeShared,
  parseConventions,
  parseShared,
  type SharedState,
} from '../../src/engine/share';
import { App } from '../../src/ui/app';
import {
  birth,
  DEFAULT_BIRTH,
  linkConventions,
  loadFromHash,
  rules,
} from '../../src/ui/chartState';
import { collectShared } from '../../src/ui/shareHooks';
import { lang } from '../../src/ui/state';

const state = (extra: Partial<SharedState> = {}): SharedState => ({
  v: 1,
  rules: DEFAULT_RULES,
  ...extra,
});
const open = async (extra: Partial<SharedState>) =>
  loadFromHash(`#/chart?s=${await encodeShared(state(extra))}`);

describe('the conventions field of a share link', () => {
  it('accepts a whole number from 1 to 9999 and an absent field, and nothing else', () => {
    expect(parseConventions(undefined)).toBeUndefined();
    expect(parseConventions(1)).toBe(1);
    expect(parseConventions(9999)).toBe(9999);
    for (const bad of [0, -1, 1.5, 10000, Number.NaN, '5', null, true, [5], { v: 5 }]) {
      expect(parseConventions(bad), String(bad)).toBeNull();
    }
  });

  it('rejects a link with an invalid version and keeps a valid one', () => {
    expect(parseShared({ v: 1, rules: DEFAULT_RULES, conventions: 'x' })).toBeNull();
    expect(parseShared({ v: 1, rules: DEFAULT_RULES, conventions: 3 })?.conventions).toBe(3);
    expect(parseShared({ v: 1, rules: DEFAULT_RULES })?.conventions).toBeUndefined();
  });

  it('is written into every link the chart makes, and survives encoding', async () => {
    const collected = collectShared({ includeBirth: false });
    expect(collected?.conventions).toBe(CONVENTIONS_VERSION);
    const back = collected && (await decodeShared(await encodeShared(collected)));
    expect(back?.conventions).toBe(CONVENTIONS_VERSION);
  });
});

describe('opening a link from other conventions', () => {
  let root: HTMLElement;
  const notice = () => root.querySelector('p.note.warn[role="status"]')?.textContent ?? '';

  beforeEach(() => {
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
    location.hash = '';
    lang.value = 'en';
    birth.value = DEFAULT_BIRTH;
    rules.value = DEFAULT_RULES;
    linkConventions.value = null;
    act(() => render(<App />, root));
  });
  afterEach(() => act(() => render(null, root)));

  it('says so when the link is from an older version, with both numbers', async () => {
    expect(await open({ conventions: CONVENTIONS_VERSION - 1 })).toBe(true);
    await act(() => undefined);
    expect(notice()).toContain(`conventions v${CONVENTIONS_VERSION - 1}`);
    expect(notice()).toContain(`uses v${CONVENTIONS_VERSION}`);
  });

  it('says so when the link is from a newer version too, and in Chinese', async () => {
    lang.value = 'zh';
    expect(await open({ conventions: CONVENTIONS_VERSION + 3 })).toBe(true);
    await act(() => undefined);
    expect(notice()).toContain(`v${CONVENTIONS_VERSION + 3}`);
    expect(notice()).toContain('结果可能与发送者所见不同');
  });

  it('is silent for the same version and for a link without a version', async () => {
    await open({ conventions: CONVENTIONS_VERSION });
    await act(() => undefined);
    expect(notice()).toBe('');
    await open({});
    await act(() => undefined);
    expect(notice()).toBe('');
    expect(linkConventions.value).toBeNull();
  });

  it("is gone after the first edit, because the chart is then the reader's own", async () => {
    await open({ conventions: CONVENTIONS_VERSION - 1 });
    await act(() => undefined);
    expect(notice()).not.toBe('');
    await act(() => {
      birth.value = { ...birth.value, time: '08:30' };
    });
    expect(notice()).toBe('');
    expect(linkConventions.value).toBeNull();
  });

  it('stays while the reader only reads: a language switch is not an edit', async () => {
    await open({ conventions: CONVENTIONS_VERSION - 1 });
    await act(() => undefined);
    await act(() => {
      lang.value = 'zh';
    });
    expect(notice()).toContain('结果可能与发送者所见不同');
  });

  it('is replaced by the next link that is opened', async () => {
    await open({ conventions: CONVENTIONS_VERSION - 1 });
    await open({ conventions: CONVENTIONS_VERSION - 2 });
    await act(() => undefined);
    expect(notice()).toContain(`conventions v${CONVENTIONS_VERSION - 2}`);
    await open({ conventions: CONVENTIONS_VERSION });
    await act(() => undefined);
    expect(notice()).toBe('');
  });
});
