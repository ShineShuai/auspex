/** The assembled registry, default selection and selection normalization (no re-exports: see index.ts). */
import { extrasModule } from './extras';
import { fuyiModule } from './fuyi';
import { luckModule } from './luck';
import { createRegistry, type ModuleSelection, resolveParams } from './registry';
import { relationsModule } from './relations';
import { strengthModule } from './strength';
import { tallyModule } from './tally';
import { tiaohouModule } from './tiaohou';

export const registry = createRegistry([
  tallyModule,
  strengthModule,
  fuyiModule,
  tiaohouModule,
  relationsModule,
  extrasModule,
  luckModule,
]);
export const evaluate = registry.evaluate;

export const DEFAULT_SELECTION: ModuleSelection = {
  enabled: ['tally', 'strength', 'fuyi', 'tiaohou', 'relations', 'extras', 'luck'],
  params: {},
};

/**
 * Canonical form of a selection, for identity (profile IDs): the active modules in registry order
 * (dependencies included, unknown ids dropped) and only the parameters that differ from their
 * defaults (after clamping), of those modules and of the ones they read. Equivalent selections normalize to equal values.
 */
export function normalizeSelection(selection: ModuleSelection): ModuleSelection {
  const active = new Set(registry.plan(selection).order);
  const read = new Set(registry.modules.flatMap((m) => (active.has(m.id) ? m.reads : [])));
  const enabled = registry.modules.map((m) => m.id).filter((id) => active.has(id));
  const params: ModuleSelection['params'] = {};
  for (const m of registry.modules) {
    if (!active.has(m.id) && !read.has(m.id)) continue;
    const resolved = resolveParams(m.params, selection.params[m.id]);
    const changed = Object.entries(resolved).filter(([k, v]) => v !== m.params[k]?.default);
    if (changed.length > 0) params[m.id] = Object.fromEntries(changed);
  }
  return { enabled, params };
}
