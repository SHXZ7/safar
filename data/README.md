# Kerala place data

The app reads `kerala_places.catalog.json`. Rebuild it from the project root:

```powershell
node data/fetch_open_data.mjs
```

```powershell
node data/build_catalog.mjs
```

Restart the backend afterwards.

| File | What it is |
|---|---|
| `fetch_open_data.mjs` | Downloads into `raw/`: `osm`, `districts`, `wikidata`, `wikimedia` (name one to run only that step) |
| `build_catalog.mjs` | Cleans, merges and writes the catalog |
| `kerala_places.enriched.json` | Facts filled in by hand. They override downloaded ones |
| `kerala_places.json`, `build_region_pack.py`, `enrich_kerala.py` | The earlier 100-record collection |

Delete `raw/parts/` before downloading again, or the saved map answers are reused.

## Rules

- A fee, visit time, season or opening hour appears only if a source or the hand-filled file has it. Nothing is guessed.
- Visit time, season and price level from the hand-filled file are estimates, and are marked `estimated`.

## Credit and licences

- Places: © OpenStreetMap contributors, [ODbL](https://opendatacommons.org/licenses/odbl/). The catalog is derived from it.
- Wikidata: CC0.
- Descriptions: Wikipedia, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- Photos: Wikimedia Commons. Each has its own credit and licence, stored with it.
