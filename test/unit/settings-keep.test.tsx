// @vitest-environment jsdom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { today } from '../../src/ui/storage';

vi.mock('../../src/ui/download', () => ({ download: vi.fn() }));
HTMLDialogElement.prototype.showModal = function () {
  this.open = true;
};

describe('keeping the profiles safe, from Settings', () => {
  const root = document.createElement('div');
  const persist = vi.fn(async () => true);
  const click = (text: string) =>
    act(() => [...root.querySelectorAll('button')].find((b) => b.textContent === text)?.click());
  afterEach(() => render(null, root));

  it('asks for persistent storage on a new copy, and shows the day of the last export', async () => {
    Object.defineProperty(navigator, 'storage', { value: { persist }, configurable: true });
    const { SettingsButton } = await import('../../src/ui/components/Settings');
    await act(() => render(<SettingsButton />, root));
    await act(() => root.querySelector('button')?.click());
    expect(root.textContent).toContain('Not exported yet.');
    expect(persist).not.toHaveBeenCalled(); // never on load or on opening: Firefox would prompt
    await click('Copy');
    expect(persist).toHaveBeenCalledTimes(1);
    await click('Export to file');
    await vi.waitFor(() => expect(root.textContent).toContain(`Last export: ${today()}.`));
  });
});
