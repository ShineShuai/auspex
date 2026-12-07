import { computed, signal } from '@preact/signals';
import { placeById } from '../data/places';
import { analyze } from '../engine/analysis';
import { DEFAULT_SELECTION, evaluate, type ModuleSelection } from '../engine/modules';
import type { TimeRules } from '../engine/pillars';
import { DEFAULT_RULES, type Profile } from '../engine/profile';
import { decodeShared, type SharedState } from '../engine/share';

export interface BirthInput {
  date: string;
  time: string;
  hourKnown: boolean;
  /** Place id from the built-in list, or 'custom' for manual longitude and zone. */
  placeId: string;
  lon: number;
  tz: string;
}

export const DEFAULT_BIRTH: BirthInput = {
  date: '1990-06-15',
  time: '12:00',
  hourKnown: true,
  placeId: 'beijing',
  lon: 116.41,
  tz: 'Asia/Shanghai',
};

export const birth = signal<BirthInput>(DEFAULT_BIRTH);
export const rules = signal<TimeRules>(DEFAULT_RULES);
/** The user's reading of a skipped or repeated clock time (index into the candidates). */
export const pick = signal<number | undefined>(undefined);
export type ShareMode = 'rules' | 'birth';
export const shareMode = signal<ShareMode>('rules');

export const modules = signal<ModuleSelection>(DEFAULT_SELECTION);
export const profile = computed<Profile>(() => ({ rules: rules.value, modules: modules.value }));

export const analysis = computed(() => analyze({ ...birth.value, pick: pick.value }, rules.value));

export function updateBirth(patch: Partial<BirthInput>): void {
  birth.value = { ...birth.value, ...patch };
  pick.value = undefined; // a new input invalidates an earlier disambiguation
}

export const moduleEval = computed(() => {
  const a = analysis.value;
  return a.status === 'ok'
    ? evaluate({ pillars: a.result.pillars, hourKnown: a.hourKnown }, modules.value)
    : null;
});

export function setModuleEnabled(id: string, on: boolean): void {
  const enabled = modules.value.enabled.filter((x) => x !== id);
  modules.value = { ...modules.value, enabled: on ? [...enabled, id] : enabled };
}

export function setModuleParam(id: string, key: string, value: boolean | number | string): void {
  const params = { ...modules.value.params, [id]: { ...modules.value.params[id], [key]: value } };
  modules.value = { ...modules.value, params };
}

export function updateRules(patch: Partial<TimeRules>): void {
  rules.value = { ...rules.value, ...patch };
}

export function applyShared(state: SharedState): void {
  rules.value = state.rules;
  if (state.modules) modules.value = state.modules;
  if (state.birth) {
    const { placeId, ...rest } = state.birth;
    const known = placeId !== undefined && placeById(placeId) !== undefined;
    birth.value = { ...rest, placeId: known ? placeId : 'custom' };
    pick.value = undefined;
  }
}

/** Apply a share link found in `#/chart?s=<token>`; invalid tokens are ignored. */
export async function loadFromHash(hash: string): Promise<boolean> {
  const token = new URLSearchParams(hash.split('?')[1] ?? '').get('s');
  if (!token) return false;
  const state = await decodeShared(token);
  if (!state) return false;
  applyShared(state);
  return true;
}
