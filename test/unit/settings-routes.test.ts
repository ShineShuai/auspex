// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { parseRoute, parseSettingsTab } from '../../src/ui/state';

it('reads settings tabs and keeps the old rules and learn links working', () => {
  const at = (hash: string) => [parseRoute(hash), parseSettingsTab(hash)];
  expect(at('#/settings/share')).toEqual(['settings', 'share']);
  expect(at('#/rules')).toEqual(['chart', 'data']);
  expect(at('#/learn')).toEqual(['settings', 'about']);
});
