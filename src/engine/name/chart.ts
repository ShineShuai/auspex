import { stemElement } from '../ganzhi';
import type { FuyiValue, StrengthValue, TallyValue, TiaohouValue } from '../modules';

/** What the name modules need to know about the chart; built from the analysis module values. */
export interface NameChart {
  /** Element indices (0 wood .. 4 water) that support the day master (扶抑). */
  useful: number[];
  /** Elements to avoid (扶抑). */
  avoid: number[];
  /** Elements the season asks for (调候, by the method set in the tiaohou module). */
  needs: number[];
  /** The elements of the 穷通宝鉴 cell's stems, first first; only while its first stem is asked for. */
  classic?: number[];
  /** The weighted element tally of the chart (five values), when available. */
  weighted: number[] | null;
  /** The strength score 0-100 (`FuyiValue.score`): how clearly 扶抑 leans. Absent = fully clear. */
  score?: number;
  /**
   * The edges of the balanced band (the user's `weakBelow` and `strongAbove`, 42 and 58 by default): 扶抑 is fully
   * sure of its lean at the edge on the lean's side of 50. Absent = 8 from 50.
   */
  band?: [number, number];
  /** -3 coldest .. +3 hottest (`TiaohouValue.temperature`): how much the season weighs. Absent = ±2. */
  temperature?: number;
  /**
   * Share (0..1) of the tally settings of `strengthSpread` that give the chart's weak/strong lean.
   * Absent = not computed (the confidence from agreement then counts as full).
   */
  agree?: number;
}

/** Null when none of fuyi, tiaohou and tally is available. */
export function nameChartFrom(
  val: <R>(id: string) => R | null,
  extra: { agree?: number } = {},
): NameChart | null {
  const fuyi = val<FuyiValue>('fuyi');
  const tiaohou = val<TiaohouValue>('tiaohou');
  const tally = val<TallyValue>('tally');
  const strength = val<StrengthValue>('strength');
  if (!fuyi && !tiaohou && !tally) return null;
  return {
    useful: fuyi?.useful ?? [],
    avoid: fuyi?.avoid ?? [],
    needs: tiaohou?.needs ?? [],
    ...(tiaohou?.method === 'qiongtong' &&
      tiaohou.needs.length > 0 && { classic: tiaohou.classic.map(stemElement) }),
    weighted: tally?.weighted ?? null,
    ...(fuyi && { score: fuyi.score }),
    ...(strength && { band: [strength.edges[1], strength.edges[2]] as [number, number] }),
    ...(tiaohou && { temperature: tiaohou.temperature }),
    ...(extra.agree !== undefined && { agree: extra.agree }),
  };
}
