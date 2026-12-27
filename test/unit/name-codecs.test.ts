import { describe, expect, it } from 'vitest';
import { DEFAULT_SUGGEST } from '../../src/engine/name';
import { parseNameSelection } from '../../src/engine/share';
import { parseSuggestOptions } from '../../src/ui/name/codecs';

describe('saved name settings from a hand-edited or damaged file', () => {
  it('gives each unusable suggestion option its default (a number as `prefer` crashed the page)', () => {
    const bad = { givenLength: 7, count: 'x', candidates: 'zzz', prefer: 5, luck: 'ji' };
    expect(parseSuggestOptions(bad)).toEqual({ ...DEFAULT_SUGGEST, luck: 'ji' });
  });

  it('drops an unusable weight and rejects a wrong shape', () => {
    const selection = { enabled: ['taboo'], params: {}, veto: 'x' };
    expect(parseNameSelection({ ...selection, weights: { yinlv: 'abc', taboo: 40 } })).toEqual({
      enabled: ['taboo'],
      weights: { taboo: 40 },
      params: {},
      veto: 'flag',
    });
    expect(parseNameSelection({ ...selection, weights: {}, enabled: 'taboo' })).toBeNull();
  });
});
