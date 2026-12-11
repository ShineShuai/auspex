# tools/: Dev A's generators

> Owner: Dev A. Only Dev A edits this file. Setup (venv, `pip install -r tools/requirements.txt`) is in `tools/README.md`.

```
python tools/gen_cities.py         # data/cities.json (needs geonamescache, from requirements.txt)
python tools/gen_lunar.py          # data/lunar.json (lunar years 1899-2100)
npm run format                     # ALWAYS after generating: committed data is in Biome's format, `npm run lint` checks it
```
