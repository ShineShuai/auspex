/** Recorded clock -> UTC using the browser/Node tz database (Intl). */

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(tz: string): Intl.DateTimeFormat {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
      second: 'numeric',
    });
    formatters.set(tz, f);
  }
  return f;
}

/** UTC offset (ms, local - UTC) of `tz` at the instant `utcMs`; includes LMT seconds. */
export function offsetMsAt(tz: string, utcMs: number): number {
  const parts: Record<string, number> = {};
  for (const p of formatter(tz).formatToParts(new Date(utcMs))) {
    if (p.type !== 'literal') parts[p.type] = Number(p.value);
  }
  const asUtc = Date.UTC(
    parts.year ?? 0,
    (parts.month ?? 1) - 1,
    parts.day ?? 1,
    parts.hour ?? 0,
    parts.minute ?? 0,
    parts.second ?? 0,
  );
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

const DAY_MS = 86_400_000;

export type Resolution =
  | { kind: 'ok'; utcMs: number; offsetMs: number }
  /** Wall time repeated (clocks went back): both readings, earlier first. */
  | { kind: 'ambiguous'; candidates: number[] }
  /** Wall time skipped (clocks went forward): readings using the offset before / after. */
  | { kind: 'gap'; candidates: number[] };

/**
 * Resolve wall-clock fields (given as `Date.UTC(y, m-1, d, h, mi, s)`) in `tz` to UTC.
 * Gaps and overlaps are reported, never guessed.
 */
export function resolveLocal(localMs: number, tz: string): Resolution {
  const offsets = new Set([offsetMsAt(tz, localMs - DAY_MS), offsetMsAt(tz, localMs + DAY_MS)]);
  const valid = new Set<number>();
  for (const o of offsets) {
    const utc = localMs - o;
    if (offsetMsAt(tz, utc) === o) valid.add(utc);
  }
  if (valid.size === 1) {
    const [utcMs] = [...valid];
    if (utcMs !== undefined) return { kind: 'ok', utcMs, offsetMs: localMs - utcMs };
  }
  if (valid.size > 1) return { kind: 'ambiguous', candidates: [...valid].sort((a, b) => a - b) };
  return { kind: 'gap', candidates: [...offsets].map((o) => localMs - o).sort((a, b) => a - b) };
}

/**
 * Standard (non-DST) offset in effect around `utcMs`: the smaller of the offsets on 1 Jan and
 * 1 Jul of that UTC year. A heuristic that fits zones with positive DST (China 1986-91, US, EU).
 */
export function standardOffsetMs(tz: string, utcMs: number): number {
  const year = new Date(utcMs).getUTCFullYear();
  return Math.min(offsetMsAt(tz, Date.UTC(year, 0, 1)), offsetMsAt(tz, Date.UTC(year, 6, 1)));
}
