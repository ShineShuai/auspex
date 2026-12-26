import { computed, effect, signal } from '@preact/signals';
import { cityIdOf } from '../data/cities';
import { placeById } from '../data/places';
import { type Analysis, analyze } from '../engine/analysis';
import { lunarTextToSolarText } from '../engine/lunar';
import {
  DEFAULT_SELECTION,
  type EvalResult,
  evaluate,
  halfCombineOn,
  hourRange,
  type ModuleSelection,
  registry,
  resolveParams,
  strengthSpread,
} from '../engine/modules';
import type { TimeRules } from '../engine/pillars';
import { CONVENTIONS_VERSION, DEFAULT_RULES, type Profile } from '../engine/profile';
import { parseBirth, type SharedState } from '../engine/share';

export interface BirthInput {
  /** 'YYYY-MM-DD'. A Gregorian date, or a lunar date when `calendar` is 'lunar'. */
  date: string;
  time: string;
  hourKnown: boolean;
  /** Place id from the built-in list, or 'custom' for manual longitude and zone. */
  placeId: string;
  lon: number;
  tz: string;
  /** For the luck-pillar direction; empty = not set. */
  gender: 'm' | 'f' | '';
  /** 'lunar': `date` is a lunar date (year-month-day, month 1-12). Absent = 'solar'. */
  calendar?: 'solar' | 'lunar';
  /** With calendar 'lunar': the month is the leap month (闰) of its number. */
  leap?: boolean;
}

export const DEFAULT_BIRTH: BirthInput = {
  date: '2026-12-01',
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
/** The relations setting that the other relation views follow. */
export const halfCombine = computed(() => halfCombineOn(modules.value));
export const profile = computed<Profile>(() => ({ rules: rules.value, modules: modules.value }));

/** The Gregorian 'YYYY-MM-DD' of the birth date, whichever calendar it was entered in; null if that lunar date does not exist. */
export function birthSolarDate(b: BirthInput): string | null {
  return b.calendar === 'lunar' ? lunarTextToSolarText(b.date, b.leap === true) : b.date;
}

/** Any birth (the chart's or a relative's) analysed under any time rules. */
export function analyzeBirth(b: BirthInput, r: TimeRules, pickIndex?: number): Analysis {
  // gender only matters to the luck module; calendar and leap are resolved into a Gregorian date here
  const { gender: _gender, calendar: _calendar, leap: _leap, ...input } = b;
  const date = birthSolarDate(b);
  if (date === null) return { status: 'invalid', reason: 'date' };
  return analyze({ ...input, date, pick: pickIndex }, r);
}

/** The chart's birth analysed under other time rules (the compare view uses this). */
export function analyzeWith(r: TimeRules): Analysis {
  return analyzeBirth(birth.value, r, pick.value);
}

export const analysis = computed<Analysis>(() => analyzeWith(rules.value));

export function updateBirth(patch: Partial<BirthInput>): void {
  birth.value = { ...birth.value, ...patch };
  // A new clock input invalidates an earlier disambiguation; the gender does not touch the clock.
  if (Object.keys(patch).some((k) => k !== 'gender')) pick.value = undefined;
}

/** The selected analysis modules for an analysed birth (any rules). */
export function evaluateFor(a: Extract<Analysis, { status: 'ok' }>): EvalResult {
  const { gender } = birth.value;
  return evaluate(
    {
      pillars: a.result.pillars,
      hourKnown: a.hourKnown,
      birth: { utcMs: a.utcMs, localMs: a.localMs, ...(gender ? { gender } : {}) },
    },
    modules.value,
  );
}

export const moduleEval = computed(() => {
  const a = analysis.value;
  return a.status === 'ok' ? evaluateFor(a) : null;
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

/**
 * The selection with every parameter of every active module written out, defaults included. A link
 * made today must show the same chart after a default changes: only explicit values are safe, an
 * omitted parameter means "whatever the default is when the link is opened".
 */
export function resolvedSelection(sel: ModuleSelection): ModuleSelection {
  const { order } = registry.plan(sel);
  const params: ModuleSelection['params'] = {};
  for (const m of registry.modules) {
    if (order.includes(m.id)) params[m.id] = resolveParams(m.params, sel.params[m.id]);
  }
  return { enabled: sel.enabled, params };
}

/**
 * The conventions version of the link that was opened, when it is not this app's (null otherwise).
 * It shows a notice, and goes away at the first edit: from then on the chart is the user's own.
 */
export const linkConventions = signal<number | null>(null);
let stopLinkWatch: (() => void) | undefined;

function noteLinkConventions(version: number | undefined): void {
  stopLinkWatch?.();
  stopLinkWatch = undefined;
  linkConventions.value =
    version === undefined || version === CONVENTIONS_VERSION ? null : version;
  if (linkConventions.value === null) return;
  let first = true;
  stopLinkWatch = effect(() => {
    void [birth.value, rules.value, modules.value];
    if (first) {
      first = false;
      return;
    }
    linkConventions.value = null;
    stopLinkWatch?.();
    stopLinkWatch = undefined;
  });
}

/** The chart's part of a share link: rules, module selection (all parameters explicit), and (opt-in) the birth data. */
export function collectChartShare(includeBirth: boolean): Omit<SharedState, 'v'> {
  const b = birth.value;
  const shared = {
    date: b.date,
    time: b.time,
    hourKnown: b.hourKnown,
    lon: b.lon,
    tz: b.tz,
    placeId: b.placeId,
    ...(b.gender ? { gender: b.gender } : {}),
    ...(b.calendar === 'lunar' ? { calendar: 'lunar' as const, leap: b.leap === true } : {}),
  };
  // A birth the link parser would refuse (a cleared longitude, a mistyped zone) is left out
  // instead of producing a link that cannot be opened.
  return {
    rules: rules.value,
    modules: resolvedSelection(modules.value),
    conventions: CONVENTIONS_VERSION,
    ...(includeBirth && parseBirth(shared) ? { birth: shared } : {}),
  };
}

/** Apply the chart's part of a decoded link. */
export function applyChartShare(state: SharedState): void {
  rules.value = state.rules;
  if (state.modules) modules.value = state.modules;
  if (state.birth) {
    const { placeId, gender, ...rest } = state.birth;
    const known =
      placeId !== undefined && (placeById(placeId) !== undefined || cityIdOf(placeId) !== null);
    birth.value = { ...rest, gender: gender ?? '', placeId: known ? placeId : 'custom' };
    pick.value = undefined;
  }
  noteLinkConventions(state.conventions);
}
