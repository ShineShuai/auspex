// @vitest-environment jsdom
// the whole-name data (about 80 kB) loads by itself, except when the browser says the user saves data.
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type Connection = { saveData?: boolean; effectiveType?: string };

function setConnection(connection: Connection | undefined): void {
  Object.defineProperty(navigator, 'connection', { value: connection, configurable: true });
}

describe('the whole-name data and the data-saving signal', () => {
  let root: HTMLElement;

  const load = async () => {
    const state = await import('../../src/ui/nameState');
    const { NamePage } = await import('../../src/ui/pages/NamePage');
    const { lang } = await import('../../src/ui/state');
    lang.value = 'en';
    await act(() => render(<NamePage />, root));
    for (let i = 0; i < 300 && state.tableState.value.status !== 'ready'; i++) {
      await act(() => new Promise<void>((r) => setTimeout(r, 20)));
    }
    expect(state.tableState.value.status).toBe('ready');
    return state;
  };
  const wait = (ms: number) => act(() => new Promise<void>((r) => setTimeout(r, ms)));
  const button = () =>
    Array.from(root.querySelectorAll('button')).find((b) =>
      /Check against real names/.test(b.textContent ?? ''),
    );

  beforeEach(() => {
    vi.resetModules();
    document.body.replaceChildren();
    root = document.createElement('div');
    document.body.append(root);
  });
  afterEach(() => {
    render(null, root);
    setConnection(undefined);
    vi.doUnmock('../../src/engine/name/whole');
  });

  it('loads by itself without a data-saving signal (also on a fast connection)', async () => {
    setConnection({ saveData: false, effectiveType: '4g' });
    const state = await load();
    for (let i = 0; i < 300 && state.wholeState.value.status !== 'ready'; i++) await wait(20);
    expect(state.wholeState.value.status).toBe('ready');
    expect(button()).toBeUndefined();
    expect(root.textContent).toContain('is not in the Guangdong data');
  });

  it.each([
    ['Save-Data', { saveData: true }],
    ['a 2G connection', { effectiveType: '2g' }],
    ['a slow-2G connection', { effectiveType: 'slow-2g' }],
  ])('holds the data back on %s and loads it on a click', async (_label, connection) => {
    setConnection(connection);
    const state = await load();
    await wait(300);
    expect(state.wholeState.value.status).toBe('idle'); // not fetched
    expect(state.nameEvidence.value).toEqual({ kind: 'off' });
    expect(button()).toBeDefined();
    await act(() => button()?.click());
    for (let i = 0; i < 300 && state.wholeState.value.status !== 'ready'; i++) await wait(20);
    expect(state.wholeState.value.status).toBe('ready');
    expect(button()).toBeUndefined();
    expect(root.textContent).toContain('is not in the Guangdong data');
  });

  it('counts a data file that does not parse as a failed load', async () => {
    vi.doMock('../../src/engine/name/whole', async (original) => ({
      ...(await original<object>()),
      loadWholeNamesDoc: async () => ({ m: '', chars: 'ab', one: {}, meta: { minPeople: 1 } }),
    }));
    const state = await import('../../src/ui/nameState');
    state.checkWholeName();
    await vi.waitFor(() => expect(state.wholeState.value.status).toBe('unavailable'));
  });

  it('says so in Chinese too', async () => {
    setConnection({ saveData: true });
    await load();
    const { lang } = await import('../../src/ui/state');
    await act(() => {
      lang.value = 'zh';
    });
    expect(
      Array.from(root.querySelectorAll('button')).some(
        (b) => b.textContent === '用真实人名核对（约 80 kB）',
      ),
    ).toBe(true);
  });
});
