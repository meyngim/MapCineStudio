# Place search

MapCineStudio looks up countries and territories, regions, cities and towns, and airports in its built-in Natural Earth index. The index is loaded only when someone first searches for a place by name. Decimal latitude/longitude pairs do not require a network request. City, region, and country results use representative points; choose an airport or paste coordinates for an exact stop.

The bundled index is derived from [Natural Earth v5.1.2](https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2/geojson) ([public-domain usage terms](https://www.naturalearthdata.com/about/terms-of-use/)). Rebuild it with `python3 scripts/build-place-index.py` (Python and curl). Run the search regression tests with `npm run test:unit` (needs Node 22.18 or newer; on this Mac use `/opt/homebrew/bin/node`, because `/usr/local/bin/node` is v22.3.0 and fails with "bad option").

Photon augments the index with finer details when available. Its public server is for light use. Before a public/high-volume rollout, set `VITE_PHOTON_URL` to a controlled or authorized CORS-enabled Photon search endpoint and rebuild the frontend assets. This URL is shipped to the browser; do not put credentials in it. See [Photon deployment documentation](https://github.com/komoot/photon).

To plan visually instead, turn on **Pick stops**, or hold **Option** (Mac) / **Alt** (Windows) and click on the map. Panning does not add a stop. In Pick stops mode, **Enter** on the focused map adds a stop at the center; **Escape** exits the mode.

## Related files

- `scripts/build-place-index.py` builds `public/place-index/world.json` (about 1 MB) from Natural Earth. Run it only to refresh the index, then commit the result.
- `resources/js/data/place-search.ts` loads and ranks the index. Tests: `tests/js/place-search.test.mjs`.
