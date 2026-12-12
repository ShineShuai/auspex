// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  type AnySpec,
  DEFAULT_SELECTION,
  type EnumSpec,
  evaluate,
  registry,
  resolveParams,
} from '../../src/engine/modules';
import { DEFAULT_RULES } from '../../src/engine/profile';
import { decodeShared, encodeShared } from '../../src/engine/share';
import {
  birth,
  DEFAULT_BIRTH,
  loadFromHash,
  modules,
  resolvedSelection,
  rules,
  setModuleEnabled,
  setModuleParam,
} from '../../src/ui/chartState';
import { collectShared } from '../../src/ui/shareHooks';

// Links must reproduce the chart they were made from: every module parameter is written out, so a
// later change of a default cannot change what an old link shows. Owner: Dev A.
describe('share links spell out every module parameter', () => {
  beforeEach(() => {
    birth.value = DEFAULT_BIRTH;
    rules.value = DEFAULT_RULES;
    modules.value = DEFAULT_SELECTION;
  });

  const linkModules = () => {
    const m = collectShared({ includeBirth: false })?.modules;
    if (!m) throw new Error('no modules in the link');
    return m;
  };

  it('the default link lists all parameters of all active modules, defaults included', () => {
    const m = linkModules();
    const { order } = registry.plan(DEFAULT_SELECTION);
    for (const id of order) {
      const specs = registry.modules.find((x) => x.id === id)?.params ?? {};
      expect(Object.keys(m.params[id] ?? {}).sort(), id).toEqual(Object.keys(specs).sort());
    }
    expect(m.params.luck?.start).toBe('days'); // today's default, written down
    expect(m.params.luck?.age).toBe('xu');
  });

  it('values the user changed are kept; the resolved selection means the same as the original', () => {
    setModuleParam('luck', 'start', 'precise');
    setModuleParam('tally', 'monthK', 2);
    const m = linkModules();
    expect(m.params.luck?.start).toBe('precise');
    expect(m.params.tally?.monthK).toBe(2);
    expect(m.enabled).toEqual(modules.value.enabled);
  });

  it('dependencies of an enabled module are written too; parameters of disabled modules are not', () => {
    modules.value = { enabled: ['strength'], params: {} };
    const m = linkModules();
    expect(Object.keys(m.params).sort()).toEqual(['strength', 'tally']); // strength needs tally
    modules.value = { enabled: ['tally'], params: { luck: { start: 'minutes' } } };
    expect(linkModules().params.luck).toBeUndefined();
  });

  it('what the link spells out beats a later default: an explicit value is kept, an omitted one is not', () => {
    const luck = registry.modules.find((x) => x.id === 'luck');
    const start = luck?.params.start as EnumSpec;
    // The module as it will be after somebody changes the default of `start` to another option
    const changed: Record<string, AnySpec> = {
      ...luck?.params,
      start: { ...start, default: 'minutes' },
    };
    const explicit = linkModules().params.luck;
    expect(resolveParams(changed, explicit).start).toBe('days'); // the new link: unchanged chart
    expect(resolveParams(changed, {}).start).toBe('minutes'); // an old, terse link: silently changed
  });

  it('a link round trip restores the same selection and the same luck result', async () => {
    setModuleParam('luck', 'age', 'zhou');
    birth.value = { ...DEFAULT_BIRTH, gender: 'm' };
    const before = modules.value;
    const token = await encodeShared({ v: 1, rules: rules.value, modules: linkModules() });
    modules.value = DEFAULT_SELECTION;
    expect(await loadFromHash(`#/chart?s=${token}`)).toBe(true);
    const restored = modules.value;
    expect(resolvedSelection(restored)).toEqual(resolvedSelection(before));
    expect(restored.params.luck?.age).toBe('zhou');
    const decoded = await decodeShared(token);
    expect(decoded?.modules?.params.luck?.start).toBe('days');
  });

  it('links made before this change (no parameters) still open and use the defaults', async () => {
    const token = await encodeShared({
      v: 1,
      rules: DEFAULT_RULES,
      modules: { enabled: DEFAULT_SELECTION.enabled, params: {} },
    });
    expect(await loadFromHash(`#/chart?s=${token}`)).toBe(true);
    const out = evaluate(
      {
        pillars: {
          year: { stem: 2, branch: 6 },
          month: { stem: 5, branch: 11 },
          day: { stem: 0, branch: 0 },
          hour: { stem: 0, branch: 0 },
        },
        hourKnown: true,
        birth: {
          utcMs: Date.UTC(2026, 11, 1, 4),
          localMs: Date.UTC(2026, 11, 1, 12),
          gender: 'm',
        },
      },
      modules.value,
    );
    expect(out.results.luck).not.toBeNull();
  });

  it('the link stays small: rules, modules and no birth fit in 400 characters', async () => {
    const token = await encodeShared({ v: 1, rules: rules.value, modules: linkModules() });
    expect(token.length).toBeLessThan(400);
  });

  it('enabling a module later adds its parameters to the next link', () => {
    setModuleEnabled('luck', false);
    expect(linkModules().params.luck).toBeUndefined();
    setModuleEnabled('luck', true);
    expect(linkModules().params.luck?.start).toBe('days');
  });
});
