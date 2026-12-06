# tools/ (offline data generators)

Python is used here only. The app, tests and CI are TypeScript. Generators run by hand, their
output is committed under `data/`, and CI verifies it with JS-only checks (`verify:data`, M1).

Planned: `gen_jieqi.py` (24 solar terms, 1899-2101, JPL-class ephemeris, apparent longitude),
`gen_lunar.py`, `gen_chars.py` (Unihan), `gen_cities.py` (GeoNames).
