// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';

/** Start the app's state with this text as the stored profile list. */
async function start(stored: string) {
  localStorage.setItem('auspex.profiles.v1', stored);
  vi.resetModules();
  await import('../../src/ui/profilesState');
}

describe('stored profiles that are not what the app writes', () => {
  it('keeps a copy of an unreadable list before anything overwrites it', async () => {
    await start('[{"id":"a"');
    expect(localStorage.getItem('auspex.profiles.damaged')).toBe('[{"id":"a"');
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
