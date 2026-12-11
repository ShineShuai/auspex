import type { FuyiValue, TallyValue, TiaohouValue } from '../modules';

/** What the name modules need to know about the chart; built from the analysis module values. */
export interface NameChart {
  /** Element indices (0 wood .. 4 water) that support the day master (扶抑). */
  useful: number[];
  /** Elements to avoid (扶抑). */
  avoid: number[];
  /** Elements the season asks for (simplified 调候). */
  needs: number[];
  /** The weighted element tally of the chart (five values), when available. */
  weighted: number[] | null;
}

/** Null when none of fuyi, tiaohou and tally is available. */
export function nameChartFrom(val: <R>(id: string) => R | null): NameChart | null {
  const fuyi = val<FuyiValue>('fuyi');
  const tiaohou = val<TiaohouValue>('tiaohou');
  const tally = val<TallyValue>('tally');
  if (!fuyi && !tiaohou && !tally) return null;
  return {
    useful: fuyi?.useful ?? [],
    avoid: fuyi?.avoid ?? [],
    needs: tiaohou?.needs ?? [],
    weighted: tally?.weighted ?? null,
  };
}
