// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';

/** Start the app's state with this text as the stored profile list. */
async function start(stored: string) {
  localStorage.setItem('auspex.profiles.v1', stored);
  vi.resetModules();
  await import('../../src/ui/profilesState');
}

describe('stored profiles that are not what the app writes', () => {
  afterEach(() => {
    vi.doUnmock('../../src/ui/fileStore');
    localStorage.clear(); // a failed test must not leak its mode or copy into the next
  });

  it('keeps a copy of an unreadable list before anything overwrites it', async () => {
    await start('[{"id":"a"');
    expect(localStorage.getItem('auspex.profiles.damaged')).toBe('[{"id":"a"');
  });

  it('keeps a copy when only some entries are unreadable, and loads the rest', async () => {
    const stored = '[{"id":"a","label":"A","data":{}},{"id":2,"label":"B","data":{}}]';
    await start(stored);
    const { profiles } = await import('../../src/ui/profilesState');
    expect(profiles.value.map((p) => p.label)).toEqual(['A']);
    expect(localStorage.getItem('auspex.profiles.damaged')).toBe(stored);
  });

  it('leaves no copy in the browser after moving to a file', async () => {
    const handle = {
      getFile: async () => ({ text: async () => '[{"id":"b","label":"","data":{}}]' }),
    };
    vi.doMock('../../src/ui/fileStore', async (load) => ({
      ...(await load<object>()),
      pickFile: async () => handle,
      rememberFile: async () => {},
    }));
    await start('[{"id":"a"');
    const { openExisting } = await import('../../src/ui/profilesState');
    expect(await openExisting()).toBe(true);
    expect(localStorage.getItem('auspex.profiles.damaged')).toBeNull();
  });

  it('never writes over a file that someone else damaged, also on the second edit', async () => {
    const disk = { text: '[{"id":"a","label":"","data":{}}]', lastModified: 1 };
    const getFile = vi.fn(async () => ({ ...disk, text: async () => disk.text }));
    const write = vi.fn();
    const handle = {
      queryPermission: async () => 'granted',
      getFile,
      createWritable: async () => ({ write, close: async () => {} }),
    };
    vi.doMock('../../src/ui/fileStore', async (load) => ({
      ...(await load<object>()),
      recallFile: async () => handle,
    }));
    localStorage.setItem('auspex.store', 'file');
    await start('');
    const s = await import('../../src/ui/profilesState');
    await vi.waitFor(() => expect(s.locked.value).toBe(false));
    await new Promise((r) => setTimeout(r)); // the save that follows loading
    write.mockClear();
    Object.assign(disk, { text: '[{"id"', lastModified: 2 });
    s.renameProfile('first');
    await vi.waitFor(() => expect(s.saveFailed.value).toBe(true));
    const calls = getFile.mock.calls.length;
    s.renameProfile('second');
    await vi.waitFor(() => expect(getFile.mock.calls.length).toBeGreaterThan(calls));
    await new Promise((r) => setTimeout(r));
    expect(write).not.toHaveBeenCalled();
  });

  it('keeps a name the link parser refuses out of the link', async () => {
    const data = { name: { surname: '欧阳'.repeat(5), given: '明' } };
    await start(JSON.stringify([{ id: 'a', label: '', data }]));
    const { collectShared } = await import('../../src/ui/share');
    expect(collectShared({ includeBirth: true }).name).toBeUndefined();
  });

  it('ignores invalid rules and completes a partial name selection', async () => {
    const data = { rules: { solar: 'bogus' }, nameSelection: { enabled: ['taboo'] } };
    await start(JSON.stringify([{ id: 'a', label: '', data }]));
    const { rules } = await import('../../src/ui/chartState');
    const { nameSelection } = await import('../../src/ui/nameState');
    expect(rules.value).toEqual({ solar: 'true', rollover: '23' });
    expect(nameSelection.value).toEqual({
      enabled: ['taboo'],
      weights: {},
      params: {},
      veto: 'flag',
    });
  });
});
