import { canonicalJson, hash53 } from './hash';
import { DEFAULT_SELECTION, normalizeSelection } from './modules';
import type { ModuleSelection } from './modules/registry';
import type { TimeRules } from './pillars';

/** Bump when a default convention changes; shared links keep the version they were made with. */
// v2: profile IDs hash the normalized module selection; v3: luck.start defaults to 'days';
// v4: tiaohou.method defaults to 'qiongtong' (the 穷通宝鉴 table); v5: the first stems of 9 cells of the table
// corrected after the full text; v6: the strength score is rounded, so exact edges stay exact; v7: 调候 透
// ignores the day stem, luck interactions follow the 半合 setting, an unknown hour lists every possible chart.
export const CONVENTIONS_VERSION = 7;

export const DEFAULT_RULES: TimeRules = { solar: 'true', rollover: '23' };

/** Everything the user can tune: time rules and the analysis module selection. */
export interface Profile {
  rules: TimeRules;
  modules: ModuleSelection;
}

export const DEFAULT_PROFILE: Profile = { rules: DEFAULT_RULES, modules: DEFAULT_SELECTION };

/** Short stable ID of a profile (conventions version + rules + modules), shown in the UI and exports. */
export function profileId(profile: Profile, version = CONVENTIONS_VERSION): string {
  const hash = hash53(
    canonicalJson({
      v: version,
      rules: profile.rules,
      modules: normalizeSelection(profile.modules),
    }),
  );
  return hash.toString(36).padStart(11, '0').slice(0, 8);
}
