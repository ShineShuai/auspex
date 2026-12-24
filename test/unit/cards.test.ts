// @vitest-environment jsdom
// The chart page's card list: unique ids, in page order.
import { expect, it } from 'vitest';
import { CARDS } from '../../src/ui/cards';

it('cards are unique and in page order', () => {
  expect(CARDS.map((c) => c.id)).toEqual([
    'chart-table',
    'extras',
    'elements',
    'strength',
    'useful',
    'relations',
    'luck',
    'sensitivity',
    'receipt',
    'export',
  ]);
});
