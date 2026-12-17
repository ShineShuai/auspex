# Review by Dev A: Dev B's readings, surnames and flagged defaults (Round 14)

> Owner: Dev A. Only Dev A edits this file; reference it by ID (`docs/PROTOCOL.md`, section 7).

Scope: the tree with Dev B's Round 3 patches 2 to 5. The readings of [A-R1](review-A-round3.md) are fixed (all 100 have a valid default; checked against Unicode's
readings and pypinyin). What follows is small: two gaps in the new data. Nothing was changed.

## Findings

| ID    | Severity | Finding                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A-R12 | low      | **The surname readings leave out common surnames that are read differently.** `data/chars-surnames.json` has 34 single and 5 compound surnames. Missing: 覃 qín (default tán), 洗 xiǎn (xǐ), 乜 niè (miē), 隗 wěi (kuí), 重 chóng (zhòng). 覃 and 洗 keep their tone but change the initial, which the sound schools of the element table use; 乜, 隗 and 重 change the tone as well, which `yinlv` uses. 长孙 (zhǎng sūn) is read correctly only because the default of 长 is zhǎng: if [A-R13](review-A-round14.md) changes that default, 长孙 must be listed. |
| A-R13 | low      | **194 of the GB 2312 defaults are the 8105 list's own "to be verified" entries, kept as listed** (87 of them in level 1; all are listed in `docs/handoff-A/readings-flagged-defaults.csv`). Some flags are plainly wrong (场 chǎng is right), some are probably right: 长 stays zhǎng where the list itself marks cháng, 匙 stays neutral shi where it marks chí (names use chí). Every reading stays selectable, so this is about the default only. Suggested: a ruling by hand for the level 1 characters that appear in given names.                          |

## Status (Round 15)

Both findings are open and belong to Dev B. The CSV file of [A-R13](review-A-round14.md) is `docs/handoff-A/readings-flagged-defaults.csv`.
