// @vitest-environment jsdom
import { render } from 'preact';
import { act } from 'preact/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const CUT = '[{"id":"a","label":"A","data":{}},{"id":"b","label":"B","data":{"pick":1,';
const click = (root: Element, text: string) =>
  act(() => [...root.querySelectorAll('button')].find((b) => b.textContent === text)?.click());
const submit = (root: Element) =>
  act(() => {
    root.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
  });

describe('what the person is told about saved profiles', () => {
  let root: HTMLElement;
  beforeEach(() => {
    vi.resetModules();
    localStorage.clear();
    root = document.createElement('div');
  });
  afterEach(() => {
    render(null, root);
    vi.doUnmock('../../src/ui/fileStore');
    vi.doUnmock('../../src/ui/download');
  });

  it('recovers the profiles of the kept copy, once', async () => {
    localStorage.setItem('auspex.profiles.v1', CUT);
    const { profiles } = await import('../../src/ui/profilesState');
    const { DamagedNotice } = await import('../../src/ui/components/DamagedNotice');
    await act(() => render(<DamagedNotice />, root));
    await click(root, 'Recover profiles');
    await click(root, 'Recover profiles');
    expect(profiles.value.map((p) => p.label).slice(1)).toEqual(['A', 'B (incomplete)']);
    expect(root.textContent).toContain('Nothing more');
  });

  it('repairs a damaged file only on request, after downloading the original', async () => {
    let text = CUT;
    const handle = {
      name: 'p.json',
      queryPermission: async () => 'granted',
      getFile: async () => ({ lastModified: 1, text: async () => text }),
      createWritable: async () => ({
        write: async (next: string) => {
          text = next;
        },
        close: async () => {},
      }),
    };
    const download = vi.fn();
    vi.doMock('../../src/ui/download', () => ({ download }));
    vi.doMock('../../src/ui/fileStore', async (load) => ({
      ...(await load<object>()),
      recallFile: async () => handle,
    }));
    localStorage.setItem('auspex.store', 'file');
    const { fileDamaged } = await import('../../src/ui/profilesState');
    await vi.waitFor(() => expect(fileDamaged.value).toBe(true));
    const { Unlock } = await import('../../src/ui/components/Settings');
    await act(() => render(<Unlock />, root));
    await click(root, 'Check what can be recovered');
    await vi.waitFor(() => expect(root.textContent).toContain('keeps 2 profiles'));
    expect(text).toBe(CUT);
    await click(root, 'Download original and repair');
    expect(download).toHaveBeenCalledWith('auspex-damaged-profiles.json', CUT);
    await vi.waitFor(() => expect(JSON.parse(text)).toHaveLength(2));
  });

  it('offers the unreadable original until the second delete click', async () => {
    localStorage.setItem('auspex.profiles.v1', '[{"id":"a"');
    const { DamagedNotice } = await import('../../src/ui/components/DamagedNotice');
    await act(() => render(<DamagedNotice />, root));
    const remove = () =>
      [...root.querySelectorAll('button')].find((b) => /delete/i.test(b.textContent ?? '')) as
        | HTMLButtonElement
        | undefined;
    await act(() => remove()?.click());
    expect(localStorage.getItem('auspex.profiles.damaged')).not.toBeNull();
    await act(() => remove()?.click());
    expect(localStorage.getItem('auspex.profiles.damaged')).toBeNull();
    expect(root.textContent).toBe('');
  });

  it('says why a damaged file is not opened', async () => {
    const handle = {
      name: 'p.json',
      queryPermission: async () => 'granted',
      getFile: async () => ({ lastModified: 1, text: async () => '[{"id"' }),
    };
    vi.doMock('../../src/ui/fileStore', async (load) => ({
      ...(await load<object>()),
      recallFile: async () => handle,
    }));
    localStorage.setItem('auspex.store', 'file');
    const { fileDamaged } = await import('../../src/ui/profilesState');
    await vi.waitFor(() => expect(fileDamaged.value).toBe(true));
    const { Unlock } = await import('../../src/ui/components/Settings');
    await act(() => render(<Unlock />, root));
    expect(root.querySelector('[role=alert]')?.textContent).toContain('cannot be read in full');
  });

  it('says so, and re-enables the button, when unlocking cannot read the file', async () => {
    let reads = 0;
    const handle = {
      name: 'p.json',
      queryPermission: async () => 'granted',
      getFile: async () => {
        if (reads++) throw new Error('NotFoundError');
        return { lastModified: 1, text: async () => '{"vault":1,"data":""}' };
      },
    };
    vi.doMock('../../src/ui/fileStore', async (load) => ({
      ...(await load<object>()),
      recallFile: async () => handle,
    }));
    localStorage.setItem('auspex.store', 'file');
    const { needsAccess } = await import('../../src/ui/profilesState');
    await vi.waitFor(() => expect(needsAccess.value).toBe(false));
    const { Unlock } = await import('../../src/ui/components/Settings');
    await act(() => render(<Unlock />, root));
    await submit(root);
    await vi.waitFor(() => expect(root.querySelector('[role=alert]')).not.toBeNull());
    expect(root.querySelector('button[type=submit]')?.hasAttribute('disabled')).toBe(false);
  });
});
