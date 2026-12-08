import type { ModuleSelection } from '../modules/registry';
import { isRecord } from './util';

const MAX_MODULES = 32;

export function parseModules(x: unknown): ModuleSelection | undefined | null {
  if (x === undefined) return undefined;
  if (!isRecord(x) || !Array.isArray(x.enabled) || !isRecord(x.params)) return null;
  if (
    x.enabled.length > MAX_MODULES ||
    !x.enabled.every((id) => typeof id === 'string' && id.length <= 32)
  ) {
    return null;
  }
  const params: ModuleSelection['params'] = {};
  for (const [id, value] of Object.entries(x.params).slice(0, MAX_MODULES)) {
    if (!isRecord(value)) return null;
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value).slice(0, MAX_MODULES)) {
      if (typeof v === 'boolean' || typeof v === 'number' || typeof v === 'string') clean[k] = v;
    }
    params[id] = clean;
  }
  return { enabled: x.enabled as string[], params };
}
