import {
  computePillars,
  formatPillars,
  type Instant,
  type Pillars,
  type TimeRules,
} from './pillars';
import { FIRST_YEAR, LAST_YEAR } from './time/terms';

export type PillarKey = 'year' | 'month' | 'day' | 'hour';
export const PILLAR_KEYS: readonly PillarKey[] = ['year', 'month', 'day', 'hour'];

const key = (p: Pillars, k: PillarKey): string => `${p[k].stem},${p[k].branch}`;

export function changedKeys(a: Pillars, b: Pillars): PillarKey[] {
  return PILLAR_KEYS.filter((k) => key(a, k) !== key(b, k));
}

export interface BoundaryEvent {
  /** First instant at which the new pillars apply. */
  utcMs: number;
  /** Minutes from the birth instant (negative = before). */
  deltaMin: number;
  changed: PillarKey[];
  before: Pillars;
  after: Pillars;
}

const SCAN_STEP_MS = 30_000;
const BISECT_TO_MS = 1_000;
const FIRST_MS = Date.UTC(FIRST_YEAR, 0, 1);
const LAST_MS = Date.UTC(LAST_YEAR + 1, 0, 1) - 1;

/**
 * Every instant within +-windowMin of birth at which any pillar changes under `rules`
 * (节 boundaries, day rollover, hour boundaries). Found by scanning and bisecting to 1 s.
 */
export function timeEvents(at: Instant, rules: TimeRules, windowMin: number): BoundaryEvent[] {
  const at0 = (utcMs: number): Pillars => computePillars({ ...at, utcMs }, rules).pillars;
  const events: BoundaryEvent[] = [];
  // the window ends where the term table does
  const lo = Math.max(FIRST_MS, at.utcMs - windowMin * 60_000);
  const hi = Math.min(LAST_MS, at.utcMs + windowMin * 60_000);
  let prevT = lo;
  let prev = at0(lo);
  for (let t = lo + SCAN_STEP_MS; t <= hi + SCAN_STEP_MS; t += SCAN_STEP_MS) {
    const tt = Math.min(t, hi);
    const cur = at0(tt);
    const changed = changedKeys(prev, cur);
    if (changed.length > 0) {
      let a = prevT; // still "prev"
      let b = tt; // already "cur"
      while (b - a > BISECT_TO_MS) {
        const m = Math.floor((a + b) / 2);
        if (changedKeys(prev, at0(m)).length > 0) b = m;
        else a = m;
      }
      events.push({
        utcMs: b,
        deltaMin: (b - at.utcMs) / 60_000,
        changed,
        before: prev,
        after: cur,
      });
    }
    prevT = tt;
    prev = cur;
    if (tt === hi) break;
  }
  return events;
}

export interface MatrixCell {
  solar: TimeRules['solar'];
  rollover: TimeRules['rollover'];
  pillars: Pillars;
  /** Differs from the current rules in the day or hour pillar. */
  differs: boolean;
}

const SOLAR_MODES = ['true', 'mean', 'civil'] as const;
const ROLLOVERS = ['23', '00'] as const;

/** The same instant under every combination of the time rules. */
export function ruleMatrix(at: Instant, current: TimeRules): MatrixCell[] {
  const base = formatPillars(computePillars(at, current).pillars);
  const cells: MatrixCell[] = [];
  for (const solar of SOLAR_MODES) {
    for (const rollover of ROLLOVERS) {
      const pillars = computePillars(at, { solar, rollover }).pillars;
      cells.push({ solar, rollover, pillars, differs: formatPillars(pillars) !== base });
    }
  }
  return cells;
}
