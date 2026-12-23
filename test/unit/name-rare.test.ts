// @vitest-environment jsdom
// A file of its own: the extra character data stays loaded once anything has asked for it.
import { expect, it } from 'vitest';
import { DEFAULT_SUGGEST, loadChars } from '../../src/engine/name';
import { ensureTable, runSuggest, suggestOptions, suggestView } from '../../src/ui/nameState';

it('searches a rare character that is typed only as preferred', async () => {
  ensureTable();
  await loadChars();
  suggestOptions.value = { ...DEFAULT_SUGGEST, poolSize: 12, count: 3, prefer: '𠃫' };
  await runSuggest(); // at once, while the extra data is still on its way
  const view = suggestView.value;
  if (view.status !== 'done') throw new Error(`view is ${view.status}`);
  expect(view.result.unmet).toBeUndefined();
  expect(view.result.candidates).toHaveLength(3);
  expect(view.result.candidates.every((c) => c.given.includes('𠃫'))).toBe(true);
});
