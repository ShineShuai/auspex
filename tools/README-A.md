# tools/: Dev A's generators

> Owner: Dev A. Only Dev A edits this file. Setup (venv, `pip install -r tools/requirements.txt`) is in `tools/README.md`.

```
python tools/gen_cities.py         # data/cities.json (needs geonamescache, from requirements.txt)
python tools/gen_lunar.py          # data/lunar.json (lunar years 1899-2100)
npm run format                     # ALWAYS after generating: committed data is in Biome's format, `npm run lint` checks it
```

Both generators are deterministic for the same library versions; the rules and the oracle version are recorded in each file's `meta`
(`data/lunar.json`: `earlyOffsetRule`, `verifiedAgainst`, the latter read from `package-lock.json`). Provenance and verification:
`data/PROVENANCE-A.md`.

The comparison of Dev A's draft character data with Dev B's `data/chars.json` (B-Q3) is reproducible:

```
python3 docs/handoff-A/compare_chars.py DRAFT_COLUMNS.json PINYIN_DATA_DIR OUT_DIR
```

(arguments and sources in the script's docstring; results in `docs/handoff-A/chars-comparison.md`).
