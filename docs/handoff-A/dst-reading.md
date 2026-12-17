# Handoff for the integrator: the DST reading of a recorded time (design by Dev A, not applied)

Status: **proposal, parked by the owner** (it touches shared and frozen files: `TimeRules`, `analysis.ts`, `chart.ts`, `share/`). A tested
implementation exists on the pre-Round-0 tree (Dev A's earlier M4 patch); this note is the spec so it can be redone on the
Round 0 structure. Evidence for the need: the default demo birth of Round 0 lay in the 1986-91 DST era (`docs/review-A-round16.md`, closed findings, R1).

## Problem

The recorded clock is turned into UTC with the tz database. For China 1986-91 (DST, +9 in summer) a record of
"1990-06-15 12:00 Beijing" becomes 03:00 UTC, one hour earlier than if the record meant standard time. Many records ignore
DST, and nothing in the UI says that the chart assumed DST. The default demo birth is in this era.

## Spec

1. `TimeRules.dst: 'auto' | 'standard'` (default `'auto'` = today's behaviour). `'standard'` reads the recorded time as standard
   time: `utc = local - standardOffset`; there are no gaps or overlaps, so no `pick` question. `PillarRules` (solar, rollover)
   stays what `computePillars` takes.
2. `analyze()` adds `dstAlt: { dst, utcMs, pillars, matrix } | null`: when DST applied at birth (offset differs from the
   standard offset), the pillars and rule matrix under the _other_ reading, with `differs` measured against the current chart;
   `stability.dstSensitive` is true when any alternative cell differs. A badge in the Sensitivity card.
3. Share: `rules.dst` optional on parse (links without it mean `'auto'`); `CONVENTIONS_VERSION` bump (profile IDs change).
4. Receipt: the `resolve` step gets rule `standard-time` (explain text in both languages).

## Tests that were written (reuse)

1986-05-04 02:30 Shanghai is a gap under `auto` and fine under `standard`; 1986-09-14 01:30 is ambiguous under `auto`; for
1988-07-01 13:30 the alternative reading is one hour later in UTC and flips the hour pillar in civil mode; no alternative in
2024-01 or 1988-01; symmetric under `standard`; old links default to `auto`.
