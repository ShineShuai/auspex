// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { encodeShared } from '../../src/engine/share';
import { birth, rules, updateBirth } from '../../src/ui/chartState';
import { addPartner, partner } from '../../src/ui/compareState';
import { nameSelection, suggestOptions } from '../../src/ui/nameState';
import {
  activeId,
  addProfile,
  exportProfiles,
  importProfiles,
  openSharedLink,
  profiles,
  removeProfile,
  setPassphrase,
  switchProfile,
  undoRemove,
} from '../../src/ui/profilesState';

describe('profiles', () => {
  it('keeps each profile’s own input across switches, delete and undo', () => {
    const first = activeId.value;
    updateBirth({ date: '1990-01-02' });
    addProfile();
    const second = activeId.value;
    expect(birth.value.date).toBe('2026-12-01');
    updateBirth({ date: '2000-03-04' });
    switchProfile(first);
    expect(birth.value.date).toBe('1990-01-02');
    switchProfile(second);
    removeProfile();
    undoRemove();
    expect(birth.value.date).toBe('2000-03-04');
    expect(localStorage.getItem('auspex.profiles.v1')).toContain('1990-01-02');
  });

  it('does not save a half-typed birth', () => {
    updateBirth({ date: '1999-09-09' });
    updateBirth({ date: '' });
    expect(profiles.value.find((p) => p.id === activeId.value)?.data.birth).toMatchObject({
      date: '1999-09-09',
    });
  });

  it('opens a share link in a new profile', async () => {
    const before = activeId.value;
    const count = profiles.value.length;
    const token = await encodeShared({ v: 1, rules: { solar: 'civil', rollover: '00' } });
    expect(await openSharedLink(`#/chart?s=${token}`, 'Shared')).toBe(true);
    expect(profiles.value).toHaveLength(count + 1);
    expect(rules.value.solar).toBe('civil');
    switchProfile(before);
    expect(rules.value.solar).not.toBe('civil');
  });
});

describe('backup, relatives and passphrase', () => {
  it('import adds beside existing profiles, and relatives follow their profile', async () => {
    const first = activeId.value;
    addPartner();
    const count = profiles.value.length;
    expect(await importProfiles(await exportProfiles())).toBe(count);
    expect(profiles.value).toHaveLength(2 * count);
    expect(await importProfiles('not a backup')).toBe(0);
    addProfile();
    expect(partner.value).toBeNull();
    switchProfile(first);
    expect(partner.value).not.toBeNull();
  });

  it('stores nothing readable with a passphrase, and unlocks after a reload', async () => {
    updateBirth({ date: '1988-08-08' });
    await setPassphrase('synthetic passphrase');
    expect(localStorage.getItem('auspex.profiles.v1')).not.toContain('1988-08-08');
    vi.resetModules();
    const store = await import('../../src/ui/profilesState');
    const chart = await import('../../src/ui/chartState');
    expect(store.locked.value).toBe(true);
    expect(await store.unlock('wrong passphrase')).toBe(false);
    expect(await store.unlock('synthetic passphrase')).toBe(true);
    expect(chart.birth.value.date).toBe('1988-08-08');
  });
});

describe('suggest options saved by an older version', () => {
  const load = (options: object) => {
    addProfile({ suggestOptions: options });
    return suggestOptions.value;
  };

  it('turns the two candidate flags into one choice', () => {
    expect(load({ givenLength: 2, nameCharsOnly: true, commonOnly: true }).candidates).toBe(
      'names',
    );
    expect(load({ givenLength: 2, nameCharsOnly: false, commonOnly: true }).candidates).toBe(
      'common',
    );
    expect(load({ givenLength: 2, nameCharsOnly: false, commonOnly: false }).candidates).toBe(
      'all',
    );
    // nameCharsOnly wins over commonOnly, as it did in the search
    expect(load({ givenLength: 2, nameCharsOnly: true, commonOnly: false }).candidates).toBe(
      'names',
    );
  });

  it('keeps a saved choice, drops the old flags and fills in keys added later', () => {
    const got = load({ givenLength: 1, candidates: 'all', nameCharsOnly: false });
    expect(got).toMatchObject({ givenLength: 1, candidates: 'all', luck: 'any' });
    expect(got).not.toHaveProperty('nameCharsOnly');
    expect(got).not.toHaveProperty('commonOnly');
  });
});

describe('a name selection saved while the total could still be a plain mean', () => {
  it('loads without the dropped `combine` key', () => {
    const saved = { enabled: ['element-fit'], weights: {}, params: {}, veto: 'flag' };
    addProfile({ nameSelection: { ...saved, combine: 'mean' } });
    expect(nameSelection.value).toEqual(saved);
  });
});
