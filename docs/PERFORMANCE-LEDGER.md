# Performance Ledger — 11 December 2026

## Optimizations applied

| File:line | Bottleneck → change |
|---|---|
| js/ui/app.js:586 | Full deck.gl download on empty startup → load once when a lamp or GeoJSON overlay needs it. |
| js/ui/app.js:657 | Optical calculations and broad DOM updates on every drag frame → frame-coalesced position-only updates; hide stale illumination and recompute accurate results on mouseup/blur. |
| js/ui/target-picker.js:11 | Repeated catalogue normalization → precomputed search strings; build result buttons when the menu opens. |
| js/ui/site-results.js:20 | Lamp changes rebuilt unchanged planning conditions → cache planning inputs separately. |
| index.html:9 | Late discovery of MapLibre → preload the existing script URL and preconnect to its CDN. |
| scripts/build.mjs:1 | No production build or asset report → native-module build, import-graph traversal, gzip/Brotli alternatives and asset-sizes.json. |

## Bundle and build metrics

No bundler existed at baseline. The same build script measured a pre-edit snapshot and final sources. Totals cover 39 deployable files including secondary pages and license/readme files; exclude external scripts, tiles, and compression sidecars. They are not initial-navigation transfer totals.

| Representation | Before, bytes | After, bytes |
|---|---:|---:|
| Raw | 989,252 | 990,278 |
| gzip | 243,735 | 244,042 |
| Brotli | 199,066 | 199,357 |

Source grew 1,026 bytes (0.10%) for scheduling and caches. No minification/tree-shaking reduction is claimed. Final gzip is 75.4% smaller than final raw assets; Brotli is 79.9% smaller. Hosts must negotiate sidecars with Content-Encoding and Vary: Accept-Encoding; plain Python static serving uses originals.

| Major asset | Raw | gzip | Brotli |
|---|---:|---:|---:|
| Astronomy Engine | 412,025 | 107,665 | 85,147 |
| index.html | 157,200 | 28,797 | 23,012 |
| styles.css | 69,282 | 14,395 | 12,295 |
| MapLibre CSS | 65,534 | 9,239 | 7,538 |
| app.js | 40,042 | 10,744 | 9,453 |
| Messier catalogue | 32,650 | 4,987 | 3,899 |

Production command: npm run build. Output: dist/; complete inventory: dist/asset-sizes.json. Build succeeded.

## Verification and findings

- npm test passed all 12 regression groups and mathematics synchronization: 61 equation blocks, 25 model modules, 105 fingerprints.
- Indexed search matched the old algorithm for empty input, M31, NGC 224, Messier 001, Orion and no-match input. Modified controller/result syntax checks passed.
- Existing 500-building benchmark before edits: preview 179.4 ms, dots 9.47 ms. This is one Node measurement, not browser FPS. The solver is unchanged; drag frames bypass it, but release still pays its cost.
- NGC.csv (3,942,946 bytes), addendum.csv (17,496) and openngc_messier.csv (30,331) are input/provenance files, not browser fetches. They are excluded from deployment; this is not a reduction in existing page transfers. Scientific precision was preserved.
- Existing preview/dot caches, ground-footprint filtering, frame-coalesced sliders and on-demand timeline calculation already help. Full scene calculations during slider updates remain a possible large-scene bottleneck.
- System fonts require no font downloads; icons are inline; the map has reserved layout space. No blocking third-party script tag was found. CLS was not measured.
- Full deck.gl remains on the CDN but is deferred. Astronomy, MapLibre and remote tiles remain substantial costs. External payload bytes/cache behavior were not measured.
- Browser traces, FPS, Lighthouse and Core Web Vitals were not measured. Browser verification remains outstanding, particularly first lamp/GeoJSON loading and dragging on touch hardware.

## Build limitation

An esbuild installation was attempted for tree-shaking/minification. Registry DNS resolution failed in the sandbox; automatic approval review then failed with a response-format error before elevated installation could run. No package was installed. The dependency-free build works. Astronomy tree-shaking and replacing the deck.gl whole-library distribution remain follow-up work requiring a working package-install environment.
