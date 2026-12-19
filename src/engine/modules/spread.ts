/**
 * How much do the conventions matter? Re-evaluates strength under a grid of tally settings
 * (single-parameter changes show which convention flips the verdict), and, with an unknown
 * birth hour, across the possible hours.
 */
import type { Pillars } from '../pillars';
import { registry } from './all';
import { type BirthFacts, type ModuleSelection, resolveParams } from './registry';
import type { StrengthValue } from './strength';
import { tallyModule } from './tally';

export interface SpreadParams {
  hidden: boolean;
  monthK: number;
  seasonal: boolean;
}

export type Lean = 'weak' | 'strong';
const leanOf = (score: number): Lean => (score > 50 ? 'strong' : 'weak');

export interface SpreadVariant {
  params: SpreadParams;
  score: number;
  band: number;
  lean: Lean;
  /** Which parameters differ from the current setting. */
  changed: (keyof SpreadParams)[];
}

export interface StrengthSpread {
  current: { score: number; band: number; lean: Lean };
  variants: SpreadVariant[];
  scoreMin: number;
  scoreMax: number;
  bandMin: number;
  bandMax: number;
  leanFlips: boolean;
  /** Single-parameter changes that flip the lean or the band, most informative first. */
  singles: SpreadVariant[];
}

const GRID = {
  hidden: [true, false],
  monthK: [1, 1.5, 2],
  seasonal: [false, true],
} as const;

function strengthWith(
  pillars: Pillars,
  hourKnown: boolean,
  params: SpreadParams,
  strengthParams: Record<string, unknown> | undefined,
  birth?: BirthFacts,
): StrengthValue | null {
  // The band edges are the user's, the same for every variant: only the tally conventions vary.
  const r = registry.evaluate(
    { pillars, hourKnown, ...(birth ? { birth } : {}) },
    {
      enabled: ['strength'],
      params: { tally: { ...params }, ...(strengthParams ? { strength: strengthParams } : {}) },
    },
  );
  return (r.results.strength?.value as StrengthValue | undefined) ?? null;
}

/** Null when strength is not part of the selection or cannot be computed. */
export function strengthSpread(
  pillars: Pillars,
  hourKnown: boolean,
  selection: ModuleSelection,
): StrengthSpread | null {
  if (!registry.plan(selection).order.includes('strength')) return null;
  const cur = resolveParams(tallyModule.params, selection.params.tally) as unknown as SpreadParams;
  const mine = selection.params.strength;
  const current = strengthWith(pillars, hourKnown, cur, mine);
  if (!current) return null;
  const variants: SpreadVariant[] = [];
  for (const hidden of GRID.hidden) {
    for (const monthK of GRID.monthK) {
      for (const seasonal of GRID.seasonal) {
        const params: SpreadParams = { hidden, monthK, seasonal };
        const s = strengthWith(pillars, hourKnown, params, mine);
        if (!s) continue;
        const changed = (Object.keys(params) as (keyof SpreadParams)[]).filter(
          (k) => params[k] !== cur[k],
        );
        variants.push({ params, score: s.score, band: s.band, lean: leanOf(s.score), changed });
      }
    }
  }
  const scores = variants.map((v) => v.score);
  const bands = variants.map((v) => v.band);
  const curLean = leanOf(current.score);
  const singles = variants
    .filter((v) => v.changed.length === 1 && (v.lean !== curLean || v.band !== current.band))
    .sort(
      (a, b) =>
        Number(b.lean !== curLean) - Number(a.lean !== curLean) ||
        Math.abs(b.score - current.score) - Math.abs(a.score - current.score),
    );
  return {
    current: { score: current.score, band: current.band, lean: curLean },
    variants,
    scoreMin: Math.min(...scores),
    scoreMax: Math.max(...scores),
    bandMin: Math.min(...bands),
    bandMax: Math.max(...bands),
    leanFlips: variants.some((v) => v.lean !== curLean),
    singles,
  };
}

export interface HourCandidateChart {
  /** Local clock of this candidate hour, `HH:MM`. */
  clock: string;
  pillars: Pillars;
}

export interface HourRange {
  count: number;
  scoreMin: number;
  scoreMax: number;
  bandMin: number;
  bandMax: number;
  /** `mixed`: some possible hours lean weak and others strong. */
  lean: Lean | 'mixed';
}

/** Strength across the possible birth hours (one chart per 时辰) under the current selection. */
export function hourRange(
  candidates: readonly HourCandidateChart[],
  selection: ModuleSelection,
): HourRange | null {
  if (!registry.plan(selection).order.includes('strength')) return null;
  const scores: number[] = [];
  const bands: number[] = [];
  for (const c of candidates) {
    const r = registry.evaluate({ pillars: c.pillars, hourKnown: true }, selection);
    const s = r.results.strength?.value as StrengthValue | undefined;
    if (s) {
      scores.push(s.score);
      bands.push(s.band);
    }
  }
  if (scores.length === 0) return null;
  const leans = new Set(scores.map(leanOf));
  const [only] = [...leans];
  return {
    count: scores.length,
    scoreMin: Math.min(...scores),
    scoreMax: Math.max(...scores),
    bandMin: Math.min(...bands),
    bandMax: Math.max(...bands),
    lean: leans.size === 1 && only ? only : 'mixed',
  };
}
