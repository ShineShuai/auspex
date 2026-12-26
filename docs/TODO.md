# TODO

Open items only. What exists and why: `docs/DESIGN.md`. Delivered work is in git.

## Code base cleanup (staged, each step green)

1. Process and docs: ownership and contract machinery removed, documents merged, developer tags out of comments. Done.
2. Mechanical merges and moves: messages in `i18n/en.ts` and `zh.ts`, one card list, one share engine file and one UI share
   module, `PAGES` in `app.tsx`, feature CSS in `styles.css`, the non-calendar files out of `engine/lunar/`, the compare
   logic in `engine/`, the edition in `data/tiaohou.json`, sentences in `.note` instead of `.badge`. Done.
3. Simplifications. Done: one `ParamControl` for the chart and name parameter panels; one `runJob` for the worker and the
   page's fallback; one `candidates` field (saved profiles are migrated on load); the total is always the merit mean minus
   penalties (a saved selection loses its `combine` key); the unused `ModuleDef.kind` and `loadCharTable` are gone.
   Closed by decision, not done:
   - `useTiaohou` / `wSeason` and `includeSurname` / `scope` stay separate. They only look like duplicates. The useful mode
     counts the given name only (the surname is fixed, so scoring it adds the same offset to every candidate) and switches
     调候 on or off; the coverage mode counts the full name (the surname's element is part of what the name supplies) and
     weighs 调候 from 0 to 2. One field each would change one mode's default or need an `auto` value.
   - The `radical` and `table` element schemes stay. They are not old options but the base data: `er` and `et` are full
     columns of `chars.json` (the radical rule covers 19,766 of 20,778 characters, the table 17,077). They are the fallback of
     `auto` and of "contested" while the school data is not loaded, and 6 of the 22 test table builders and the data tests of
     the radical rule depend on them. Removing them means regenerating `chars.json` and reworking those tests, to save two
     dropdown entries and about 15 lines.

## Owner decisions

- Traditional Chinese (zh-Hant): large. Default: no, unless users ask.
- 半合 off in the relations settings still shows in the luck, month and partner views. Suggested: hide it there too
  (`crossRelations` and `monthlyPillars` already take `half`; no caller passes it).
- A pillar repeating a branch of a complete 三刑 gets no 刑. Suggested: report its pairs, once the school is confirmed.
- Default element-fit mode: `coverage` exists, the default stays `useful`. Switch only after looking at five names.
- Strength thresholds: wait for the owner's cases (about 25 would be needed to fit four thresholds).
- DST reading of a recorded time (parked): `TimeRules.dst: 'auto' | 'standard'` (default `auto`, today's behaviour);
  `standard` reads the clock as standard time (no gaps, no overlaps). `analyze()` adds `dstAlt` (pillars and rule matrix
  under the other reading) and `stability.dstSensitive`; a badge in the Sensitivity card; `rules.dst` optional in links;
  `CONVENTIONS_VERSION` bump; receipt rule `standard-time`. Evidence: the demo birth once lay in the 1986-91 DST era.
  Tests to write: 1986-05-04 02:30 Shanghai is a gap under `auto` and fine under `standard`; 1986-09-14 01:30 is
  ambiguous under `auto`; 1988-07-01 13:30 is one hour later in UTC under the other reading; none in 2024-01 or 1988-01.
- Licence of the 吉凶 data (`data/chars-luck*`): confirm that the sources (zidian.txcx.com list, kangxizidian.cn, the babyname/fate
  database) may be published (`THIRD_PARTY_NOTICES.md`).
- Reversible choices already taken: whole-name data loads by itself except under Save-Data or on 2G (make `savesData()`
  in `nameState.ts` return true to always load on demand); the stroke-form rule (counts in `data/chars-strokes.json`);
  芈 kept at 6.

## Known gaps

- Four GB 2312 characters (酚 嗯 肀 鲼) are missing from the source table.
- 3 disputed 穷通宝鉴 cells (丁亥 辛午 辛子): the method asks for nothing there.
- `reviewed: false` data: `numerology81`, the taboo list, the 吉凶 flags, gender labels. Weights and the 81 / 三才 grades are conventions.
- Name data ends with people born in 2008; whole-name data is one province, mostly adults.
- Terms after about 2030 depend on a predicted delta-T (revisit when IERS publishes better predictions).
- Zones with negative DST and a standard offset that changes mid-year are wrong in civil mode (`standardOffsetMs`).

## Ideas, not scheduled

- Name page with an unknown birth hour: say that the chart has three pillars and show the range from `hourRange`.
- Weigh the other stems of a 穷通宝鉴 cell (1, 0.5, 0.25) with a `classic` field in `NameChart`.
- Ranked 用神 from the ten gods; opposite-season dislike; position weights; 格局, 通关, 病药 (not computed, so not offered).
- The name selection in share links (an additive `SharedState` field with a parser and a limit).
- Image export and in-app PDF (the browser's "Save as PDF" does the job); a `Save-Data` hint for all lazy chunks.
- Run `check.mjs` on macOS with a local Chrome (`CHROME_PATH`; untested).
