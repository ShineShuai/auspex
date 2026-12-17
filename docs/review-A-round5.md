# Review by Dev A: what a real browser shows (Round 5)

> Owner: Dev A. Only Dev A edits this file; reference it by ID (`docs/PROTOCOL.md`, section 7).

Scope: the built site of `auspex_1` plus Dev A's Rounds 3-5, opened in Chromium 158 by `docs/handoff-A/browser-check/check.mjs`
(phone 390 px and desktop 1280 px, light and dark, English and Chinese for Dev A's pages), with screenshots looked at by eye. Findings are
`A-R<n>`; the author answers in their own `next-<A|B>.md`. Findings about Dev A's own code are in the register of `docs/next-A.md` (A-S11).

## What holds (verified in the browser)

- No console error, uncaught exception or failed request on any route; the lazy chunks (cities, characters, worker) load.
- The default chart (2026-12-01) shows the pillars 丙午 己亥 己酉 庚午; the lunar input shows `= 2026-12-01 (Gregorian)` and leaves the chart
  unchanged; the city chunk is fetched on the first search and choosing Frankfurt sets its longitude; a share link with the birth data
  opens in a fresh browser with the same pillars; the luck tab lists the three start methods; **typing a date into a parent's form keeps
  the focus while the result table appears** (the Round 3 remount fix, now confirmed in a real browser); language and theme switch.
- Dark theme: no text below AA contrast anywhere. Keyboard focus is visible on every control of the chart page; date and time fields show the
  browser's own ring (looked at by eye).
- Dev A's pages on a phone: no sideways scrolling in either language; tables wrap at word boundaries and keep a pillar on one line.

## Findings

| ID    | Severity | Finding                                                                                                                                                                                                                                                                                                                                                                | Action                                                                                                                                                                                                    |
| ----- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A-R6  | high     | **The name page does not fit a screen.** It scrolls sideways by 328 px on a phone and by 72 px on a desktop (`section.card` ends at 1352 px in a 1280 px window; the widest elements are `table.name-table` and `div.name-chars`). jsdom cannot see this.                                                                                                              | Dev B ([A-Q2](next-A.md)): wrap the table in the shared `.scroll` container or let it shrink; run the check.                                                                                              |
| A-R7  | medium   | **Two texts on the name page are below AA:** `Metal (table)` 3.7:1 and `Wood (radical rule)` 4.07:1 (12 px, `div.small`), both light scheme.                                                                                                                                                                                                                           | Dev B ([A-Q2](next-A.md)): use text-safe element colours, see [A-R8](review-A-round5.md).                                                                                                                 |
| A-R8  | medium   | **The element colours fail as text colours in the light scheme.** On a white card: wood `#2f8f4e` 4.07:1, earth `#b9852a` 3.26:1, metal `#7a8696` 3.7:1 (fire `#d2433d` 4.55:1 passes on white but 4.0:1 on the page background). 15 texts on the chart page fail (the Earth labels, "Friend", "Day master Earth"). Fills and chart strokes are not text and may stay. | Integrator ([A-P6](next-A.md)): add text-safe variants and use them for text: wood `#287a42`, earth `#8b6420`, metal `#626b78`, fire `#bd3c37` (5.3, 5.3, 5.4, 5.4:1 on white; 4.8-4.9:1 on `#f6f4ee`).   |
| A-R9  | medium   | **The shared stylesheet makes one long label able to break every phone page.** `.stack > .card` has no `min-width: 0`, a `select` is as wide as its longest option, and `th, td { white-space: nowrap }` keeps any table from wrapping. A 46-character option label (mine, Round 2) made the whole chart page 439 px wide in a 390 px window.                          | Integrator ([A-P5](next-A.md)): `.stack > .card { min-width: 0 }`, `select { max-width: 100% }`, `.fields label { min-width: 0 }`; do not set `white-space: nowrap` on all cells (my tables override it). |
| A-R10 | low      | **Several controls are under 24 px high** (WCAG 2.2, 2.5.8): range sliders 20 px, text inputs 23 px, and `summary.muted.small` 18 px on the name page.                                                                                                                                                                                                                 | Integrator ([A-P5](next-A.md)): `input, select, button { min-height: 24px }` and `summary { min-height: 24px }`; sliders need a taller track.                                                             |

## Status (Round 15)

[A-R6](review-A-round5.md) and [A-R7](review-A-round5.md): fixed by Dev B (Round 3). [A-R8](review-A-round5.md) and [A-R10](review-A-round5.md): fixed in `A-round9-hot.patch` (darker light-scheme element colours; 24 px minimum heights).
[A-R9](review-A-round5.md): not needed, the browser check finds no sideways scrolling on any route (the rest of [A-P5](next-A.md) is not delivered for that reason).
