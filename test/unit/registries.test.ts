// @vitest-environment jsdom
// The card and page registries: unique, ordered, one page per route.
import { describe, expect, it } from 'vitest';
import { CARDS } from '../../src/ui/cards';
import { PAGES } from '../../src/ui/pages';
import { ChartPage } from '../../src/ui/pages/ChartPage';
import { ComparePage } from '../../src/ui/pages/ComparePage';
import { LearnPage } from '../../src/ui/pages/LearnPage';
import { NamePage } from '../../src/ui/pages/NamePage';
import { RulesPage } from '../../src/ui/pages/RulesPage';
import { ROUTES } from '../../src/ui/state';

describe('registries', () => {
  it('cards are unique, ordered, and the baseline ones are present', () => {
    const ids = CARDS.map((c) => c.id);
    const baseline = [
      'chart-table',
      'elements',
      'strength',
      'useful',
      'relations',
      'luck',
      'sensitivity',
      'receipt',
    ];
    expect(ids.filter((id) => baseline.includes(id))).toEqual(baseline);
    expect(new Set(ids).size).toBe(ids.length);
    expect(CARDS.map((c) => c.order)).toEqual(
      [...CARDS.map((c) => c.order)].sort((a, b) => a - b),
    );
  });

  it('every route has a page', () => {
    expect(Object.keys(PAGES).sort()).toEqual([...ROUTES].sort());
    for (const route of ROUTES) expect(typeof PAGES[route]).toBe('function');
    expect(new Set(Object.values(PAGES)).size).toBe(ROUTES.length); // no page serves two routes
    expect(PAGES).toEqual({
      chart: ChartPage,
      name: NamePage,
      compare: ComparePage,
      rules: RulesPage,
      learn: LearnPage,
    });
  });
});
