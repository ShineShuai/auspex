import { computePillars, type PillarResult, type TimeRules } from './pillars';
import type { Step } from './receipt';
import { type Resolution, resolveLocal, standardOffsetMs } from './time/tz';

/** Wall-clock fields as recorded on the birth record. */
export interface WallClock {
  y: number;
  mo: number;
  d: number;
  h: number;
  mi: number;
  s?: number;
}

export interface BirthPlace {
  /** IANA zone of the recorded clock, e.g. 'Asia/Shanghai' (use it for all of mainland China). */
  tz: string;
  /** Longitude in degrees east, for solar time. */
  lon: number;
}

export type ChartOutcome =
  | { status: 'ok'; utcMs: number; result: PillarResult; trace: Step[] }
  /** The wall time is skipped or repeated: ask the user and call again with `pick`. */
  | { status: 'gap' | 'ambiguous'; candidates: number[] };

/** Resolve the recorded clock to UTC (never guessing) and compute the four pillars. */
export function chartFromWallClock(
  wall: WallClock,
  place: BirthPlace,
  rules: TimeRules,
  pick?: number,
): ChartOutcome {
  const localMs = Date.UTC(wall.y, wall.mo - 1, wall.d, wall.h, wall.mi, wall.s ?? 0);
  const res: Resolution = resolveLocal(localMs, place.tz);
  let utcMs: number;
  if (res.kind === 'ok') {
    utcMs = res.utcMs;
  } else {
    const chosen = pick === undefined ? undefined : res.candidates[pick];
    if (chosen === undefined) return { status: res.kind, candidates: res.candidates };
    utcMs = chosen;
  }
  const civilOffsetMs = standardOffsetMs(place.tz, utcMs);
  const result = computePillars({ utcMs, lon: place.lon, civilOffsetMs }, rules);
  const trace: Step[] = [
    {
      id: 'resolve',
      rule: 'intl-tz',
      in: { localMs, tz: place.tz },
      out: { kind: res.kind, utcMs, civilOffsetMs },
    },
    ...result.trace,
  ];
  return { status: 'ok', utcMs, result, trace };
}
