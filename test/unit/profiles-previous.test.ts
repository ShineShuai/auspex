// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createKey, seal } from '../../src/ui/vault';

const LIST = 'auspex.profiles.v1';
const COPY = 'auspex.profiles.previous';
const DAY = 'auspex.profiles.previous.day';
const list = (...p: [string, object][]) =>
  JSON.stringify(p.map(([id, data]) => ({ id, label: id, data })));

const start = () => {
  vi.resetModules();
  return import('../../src/ui/profilesState');
};

describe('the earlier copy of the profile list', () => {
  beforeEach(() => localStorage.clear());

  it('holds the list as it was before the first change of the day', async () => {
    const stored = list(['a', {}]);
    localStorage.setItem(LIST, stored);
    const s = await start();
    s.renameProfile('one');
    s.renameProfile('two');
    expect(localStorage.getItem(COPY)).toBe(stored);
  });

  it('is not replaced by a list that has nothing in common with it (a wiped list)', async () => {
    const copy = list(['a', { pick: 1 }]);
    localStorage.setItem(COPY, copy);
    localStorage.setItem(DAY, '2000-01-01');
    const s = await start();
    s.renameProfile('one');
    s.renameProfile('two');
    expect(s.lost).toBe(true);
    expect(localStorage.getItem(COPY)).toBe(copy);
  });

  it('brings back a removed profile and an earlier version, once, overwriting nothing', async () => {
    localStorage.setItem(LIST, list(['a', { pick: 2 }]));
    localStorage.setItem(COPY, list(['a', { pick: 1 }], ['b', { pick: 3 }]));
    localStorage.setItem(DAY, new Date().toLocaleDateString('en-CA'));
    const s = await start();
    expect(await s.restorePrevious('(earlier)')).toBe(2);
    expect(s.profiles.value.map((p) => [p.label, p.data.pick])).toEqual([
      ['a', 2],
      ['a (earlier)', 1],
      ['b', 3],
    ]);
    expect(await s.restorePrevious('(earlier)')).toBe(0);
  });

  it('opens in place of an encrypted list that does not open', async () => {
    const good = await seal(await createKey('passphrase', undefined, 1000), list(['a', {}]));
    const damaged = good.replace(/.{8}"}$/, '"}');
    localStorage.setItem(LIST, damaged);
    localStorage.setItem(COPY, good);
    const s = await start();
    const derive = vi.spyOn(crypto.subtle, 'deriveKey');
    expect(await s.unlock('wrong one')).toBe(false);
    expect(derive).toHaveBeenCalledTimes(1); // list and copy share the salt: one slow derivation
    derive.mockRestore();
    expect(await s.unlock('passphrase')).toBe(true);
    expect(s.damaged.value).toBe(damaged);
    expect(s.profiles.value[0]?.label).toBe('a');
    // the save that follows is async: let it finish inside this test
    await vi.waitFor(() => expect(localStorage.getItem(LIST)).not.toBe(good));
  });

  it('leaves no plain copy once a passphrase is set', async () => {
    localStorage.setItem(LIST, list(['a', {}]));
    const s = await start();
    s.renameProfile('one');
    expect(localStorage.getItem(COPY)).not.toBeNull();
    await s.setPassphrase('a long passphrase');
    expect(localStorage.getItem(COPY)).toBeNull();
  });
});
