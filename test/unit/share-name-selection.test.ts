// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { decodeShared, encodeShared, type SharedState } from '../../src/engine/share';
import { collectShared, loadFromHash, nameSelection } from '../../src/ui/share';

describe('name settings in share links', () => {
  const selection = {
    enabled: ['taboo'],
    weights: { taboo: 40 },
    params: {},
    veto: 'cap' as const,
  };

  it('are applied from a link and put into the next one', async () => {
    const token = await encodeShared({ v: 1, rules: DEFAULT_RULES, nameSelection: selection });
    expect(await loadFromHash(`#/name?s=${token}`)).toBe(true);
    expect(nameSelection.value).toEqual(selection);
    expect(collectShared({ includeBirth: false }).nameSelection).toEqual(selection);
  });

  it('reject the link when their shape is wrong', async () => {
    const bad = { v: 1, rules: DEFAULT_RULES, nameSelection: { enabled: 'taboo' } };
    expect(await decodeShared(await encodeShared(bad as unknown as SharedState))).toBeNull();
  });
});
