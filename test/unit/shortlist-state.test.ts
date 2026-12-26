// @vitest-environment jsdom
// The shortlist: a list of at most 12 names that is saved with the profile.
import { beforeEach, describe, expect, it } from 'vitest';
import { activeId, addProfile, profiles, switchProfile } from '../../src/ui/profilesState';
import {
  isShortlist,
  isShortlisted,
  MAX_SHORTLIST,
  removeFromShortlist,
  shortlist,
  toggleShortlist,
} from '../../src/ui/shortlistState';

const name = (given: string, surname = '李') => ({ surname, given });

describe('toggleShortlist', () => {
  beforeEach(() => {
    shortlist.value = [];
  });

  it('adds a name and takes it off again', () => {
    expect(toggleShortlist(name('沐宸'))).toBe(true);
    expect(shortlist.value).toEqual([name('沐宸')]);
    expect(isShortlisted(name('沐宸'))).toBe(true);
    expect(isShortlisted(name('沐宸', '王'))).toBe(false); // the same given name under another surname
    expect(toggleShortlist(name('沐宸'))).toBe(true);
    expect(shortlist.value).toEqual([]);
  });

  it('keeps the order of adding, and has no name twice', () => {
    toggleShortlist(name('文雨'));
    toggleShortlist(name('沐宸'));
    toggleShortlist(name('文雨')); // a second toggle removes it
    toggleShortlist(name('文雨'));
    expect(shortlist.value.map((n) => n.given)).toEqual(['沐宸', '文雨']);
  });

  it(`holds ${MAX_SHORTLIST} names and refuses the next one`, () => {
    for (let i = 0; i < MAX_SHORTLIST; i++) expect(toggleShortlist(name(`名${i}`))).toBe(true);
    expect(toggleShortlist(name('多余'))).toBe(false);
    expect(shortlist.value).toHaveLength(MAX_SHORTLIST);
    removeFromShortlist(name('名0'));
    expect(toggleShortlist(name('多余'))).toBe(true);
  });
});

describe('isShortlist (what a stored profile may hold)', () => {
  it('accepts a list of names', () => {
    expect(isShortlist([])).toBe(true);
    expect(isShortlist([name('沐宸')])).toBe(true);
  });

  it('rejects everything else', () => {
    expect(isShortlist(undefined)).toBe(false);
    expect(isShortlist({})).toBe(false);
    expect(isShortlist([{ surname: '李' }])).toBe(false);
    expect(isShortlist([{ surname: '', given: '沐宸' }])).toBe(false);
    expect(isShortlist([{ surname: '李', given: 'x'.repeat(9) }])).toBe(false);
    expect(isShortlist(Array.from({ length: MAX_SHORTLIST + 1 }, (_, i) => name(`名${i}`)))).toBe(
      false,
    );
  });
});

describe('the shortlist belongs to the profile', () => {
  it('is saved in the profile, starts empty in a new one, and comes back with the first', () => {
    shortlist.value = [name('沐宸'), name('文雨')];
    const first = activeId.value;
    expect(profiles.value.find((p) => p.id === first)?.data.shortlist).toEqual([
      name('沐宸'),
      name('文雨'),
    ]);
    addProfile();
    expect(activeId.value).not.toBe(first);
    expect(shortlist.value).toEqual([]);
    toggleShortlist(name('嘉怡'));
    switchProfile(first);
    expect(shortlist.value).toEqual([name('沐宸'), name('文雨')]);
  });
});
