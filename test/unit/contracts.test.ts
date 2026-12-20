// @vitest-environment jsdom
// Frozen contracts between the two developers' work. These are compile-time checks (`npm run
// typecheck`): if one fails, you changed a shared type. Additive changes are allowed, but update the
// expectation here in the same patch and announce it as a P item (docs/PROTOCOL.md, section 7).
import { describe, expect, expectTypeOf, it } from 'vitest';
import type { Analysis } from '../../src/engine/analysis';
import type {
  BirthFacts,
  EvalInput,
  EvalResult,
  ModuleContext,
  ModuleSelection,
} from '../../src/engine/modules';
import type { SharedBirth, SharedName, SharedState } from '../../src/engine/share';
import { CARDS } from '../../src/ui/cards';
import type { CardContext, CardDef } from '../../src/ui/cards/types';
import type { BirthInput } from '../../src/ui/chartState';
import { PAGES } from '../../src/ui/pages';
import { ChartPage } from '../../src/ui/pages/ChartPage';
import { ComparePage } from '../../src/ui/pages/ComparePage';
import { LearnPage } from '../../src/ui/pages/LearnPage';
import { NamePage } from '../../src/ui/pages/NamePage';
import { RulesPage } from '../../src/ui/pages/RulesPage';
import type { ShareHook } from '../../src/ui/shareHooks';
import { ROUTES } from '../../src/ui/state';

type AnalysisOk = Extract<Analysis, { status: 'ok' }>;

describe('type contracts', () => {
  it('Analysis (ok variant)', () => {
    expectTypeOf<keyof AnalysisOk>().toEqualTypeOf<
      | 'status'
      | 'utcMs'
      | 'localMs'
      | 'hourKnown'
      | 'result'
      | 'trace'
      | 'matrix'
      | 'events'
      | 'stability'
      | 'uncertain'
      | 'candidates'
    >();
    expectTypeOf<Analysis['status']>().toEqualTypeOf<
      'invalid' | 'range' | 'gap' | 'ambiguous' | 'ok'
    >();
  });

  it('module inputs and selection', () => {
    expectTypeOf<keyof EvalInput>().toEqualTypeOf<'pillars' | 'hourKnown' | 'birth'>();
    expectTypeOf<keyof BirthFacts>().toEqualTypeOf<'utcMs' | 'localMs' | 'gender'>();
    expectTypeOf<keyof ModuleContext>().toEqualTypeOf<'pillars' | 'hourKnown' | 'birth' | 'get'>();
    expectTypeOf<keyof ModuleSelection>().toEqualTypeOf<'enabled' | 'params'>();
    expectTypeOf<keyof EvalResult>().toEqualTypeOf<keyof EvalResult>(); // shape is read via `results` and `order`
    expectTypeOf<EvalResult>().toHaveProperty('order');
    expectTypeOf<EvalResult>().toHaveProperty('results');
  });

  it('share link state', () => {
    expectTypeOf<keyof SharedState>().toEqualTypeOf<
      'v' | 'rules' | 'modules' | 'birth' | 'name' | 'conventions'
    >();
    expectTypeOf<keyof SharedBirth>().toEqualTypeOf<
      'date' | 'time' | 'hourKnown' | 'lon' | 'tz' | 'placeId' | 'gender' | 'calendar' | 'leap'
    >();
    expectTypeOf<keyof SharedName>().toEqualTypeOf<'surname' | 'given'>();
  });

  it('chart input state', () => {
    expectTypeOf<keyof BirthInput>().toEqualTypeOf<
      'date' | 'time' | 'hourKnown' | 'placeId' | 'lon' | 'tz' | 'gender' | 'calendar' | 'leap'
    >();
  });

  it('UI extension points', () => {
    expectTypeOf<keyof CardDef>().toEqualTypeOf<'id' | 'order' | 'render'>();
    expectTypeOf<keyof CardContext>().toEqualTypeOf<'a' | 'ev' | 'val'>();
    expectTypeOf<keyof ShareHook>().toEqualTypeOf<'collect' | 'apply'>();
  });
});

describe('extension points are populated', () => {
  it('cards are discovered, unique and ordered (new cards may be added without touching this test)', () => {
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
