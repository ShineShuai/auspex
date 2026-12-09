import { computed, signal } from '@preact/signals';
import { cityIdOf } from '../data/cities';
import { placeById } from '../data/places';
import { analyze } from '../engine/analysis';
import {
  DEFAULT_SELECTION,
  evaluate,
  hourRange,
  type ModuleSelection,
  strengthSpread,
} from '../engine/modules';
import type { TimeRules } from '../engine/pillars';
import { DEFAULT_RULES, type Profile } from '../engine/profile';
import { registerShareHook } from './shareHooks';

export interface BirthInput {
  date: string;
  time: string;
  hourKnown: boolean;
  /** Place id from the built-in list, or 'custom' for manual longitude and zone. */
  placeId: string;
  lon: number;
  tz: string;
  /** For the luck-pillar direction; empty = not set. */
  gender: 'm' | 'f' | '';
}

export const DEFAULT_BIRTH: BirthInput = {
  date: '1990-06-15',
  time: '12:00',
  hourKnown: true,
  placeId: 'beijing',
  lon: 116.41,
  tz: 'Asia/Shanghai',
  gender: '',
};

export const birth = signal<BirthInput>(DEFAULT_BIRTH);
export const rules = signal<TimeRules>(DEFAULT_RULES);
/** The user's reading of a skipped or repeated clock time (index into the candidates). */
export const pick = signal<number | undefined>(undefined);
export type ShareMode = 'rules' | 'birth';
export const shareMode = signal<ShareMode>('rules');

export const modules = signal<ModuleSelection>(DEFAULT_SELECTION);
export const profile = computed<Profile>(() => ({ rules: rules.value, modules: modules.value }));

export const analysis = computed(() => {
  const { gender: _gender, ...input } = birth.value; // gender only matters to the luck module
  return analyze({ ...input, pick: pick.value }, rules.value);
});

export function updateBirth(patch: Partial<BirthInput>): void {
  birth.value = { ...birth.value, ...patch };
  // A new clock input invalidates an earlier disambiguation; the gender does not touch the clock.
  if (Object.keys(patch).some((k) => k !== 'gender')) pick.value = undefined;
}

export const moduleEval = computed(() => {
  const a = analysis.value;
  if (a.status !== 'ok') return null;
  const { gender } = birth.value;
  return evaluate(
    {
      pillars: a.result.pillars,
      hourKnown: a.hourKnown,
      birth: { utcMs: a.utcMs, localMs: a.localMs, ...(gender ? { gender } : {}) },
    },
    modules.value,
  );
});

/** How much the tally conventions move the strength verdict (null without strength). */
export const spread = computed(() => {
  const a = analysis.value;
  return a.status === 'ok' ? strengthSpread(a.result.pillars, a.hourKnown, modules.value) : null;
});

/** Strength across the possible hours when the birth hour is unknown. */
export const hourSpread = computed(() => {
  const a = analysis.value;
  return a.status === 'ok' && !a.hourKnown ? hourRange(a.candidates, modules.value) : null;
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

/** The chart's share hook: rules, module selection, and (opt-in) the birth data. */
registerShareHook({
  collect: ({ includeBirth }) => {
    const b = birth.value;
    return {
      rules: rules.value,
      modules: modules.value,
      ...(includeBirth
        ? {
            birth: {
              date: b.date,
              time: b.time,
              hourKnown: b.hourKnown,
              lon: b.lon,
              tz: b.tz,
              placeId: b.placeId,
              ...(b.gender ? { gender: b.gender } : {}),
            },
          }
        : {}),
    };
  },
  apply: (state) => {
    rules.value = state.rules;
    if (state.modules) modules.value = state.modules;
    if (state.birth) {
      const { placeId, gender, ...rest } = state.birth;
      const known =
        placeId !== undefined && (placeById(placeId) !== undefined || cityIdOf(placeId) !== null);
      birth.value = { ...rest, gender: gender ?? '', placeId: known ? placeId : 'custom' };
      pick.value = undefined;
    }
  },
});

export { loadFromHash } from './shareHooks';
