// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { encodeShared } from '../../src/engine/share';
import { birth, rules, updateBirth } from '../../src/ui/chartState';
import {
  activeId,
  addProfile,
  openSharedLink,
  profiles,
  removeProfile,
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
