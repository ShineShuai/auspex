# tools/ (offline data generators)

Python is used for computed data (astronomy); Node (`.mjs`) is used where the data comes from npm packages. The app, tests and CI are TypeScript. Generators run by hand, their
output is committed under `data/` or `test/golden/`, and CI verifies it with JS-only tests
(`npm run verify:data`).

```
python3 -m venv .venv && . .venv/bin/activate
pip install -r tools/requirements.txt
python tools/gen_jieqi.py          # data/jieqi.json (24 solar terms, 1899-2101)
python tools/gen_eot_fixtures.py   # test/golden/eot.json (equation-of-time references)
npm run format                     # ALWAYS after generating: committed data is in Biome's format, `npm run lint` checks it
```

`gen_jieqi.py` needs no ephemeris download: ERFA ships the Earth ephemeris. Re-running it must
leave `data/jieqi.json` byte-identical for the same library versions (versions are recorded in the
file's `meta`); a changed result after an upgrade is a review item, not an automatic update.

Dev A's generators (`gen_cities.py`, `gen_lunar.py`): `tools/README-A.md`. Dev B's (`gen_chars.mjs`, `gen_chars_oracle.mjs`): `tools/README-B.md`.
