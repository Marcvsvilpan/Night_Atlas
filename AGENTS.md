# Repository Guidelines

## Project Structure & Module Organization

Night Atlas studies how building geometry, diffuse facade reflection, and asphalt versus snow affect light spill onto adjacent vegetated ground and near-nadir upward escape with lamps held constant. The December–January Moscow VIIRS transect from Presnensky to Losiny Ostrov is its empirical motivation. For overhead comparisons, 0–15° off nadir corresponds to 75–90° solver elevation. `index.html` and `styles.css` define the interface. In `js/`, `app.js` wires up the UI and `map.js`, `atlas-preview-physics.js`, and `presets.js` power the fast direct-light preview. `study.js` is the reference radiative-transport solver for the paired study, with scene validation, geometry, and photometry in adjacent `study-*.js` modules. The browser runs the solver through `study-worker.js`. The preview shares direct photometry with `study-photometry.js` and omits reflected transport.

Node runners live in `scripts/`, regression suites in `tests/`, the QGIS example in `sample_data/`, and the benchmark figure in `figures/`. Archived policy tools and the Python backend live in `legacy/`.

## Build, Test, and Development Commands

Use Node.js 20 or newer. The solver and tests run offline without a dependency install or build step.

- `python3 -m http.server 8765` serves the site at `http://localhost:8765`. The Atlas map needs WebGL and access to external tiles and CDN assets.
- `npm test` runs the preview, paired-study, reference, and CLI workflow suites. `npm run test:legacy` runs the archived policy tests.
- `npm run study` runs the reference synthetic corridor. `npm run study -- --seasonal` compares 0.14 asphalt and 0.70 snow with the same lamps, buildings, and solver settings. Add `-- --convergence --out /tmp/night-atlas-results` to compare solver settings and export JSON and CSV results.
- `npm run benchmark` runs the direct-light preview wall benchmark. Add `-- --write-svg` to regenerate `figures/building-effect.svg`.

## Coding Style & Naming Conventions

Use two-space indentation, camelCase for functions and variables, and explicit extensions on relative ES module imports. Follow the surrounding file's quote style. Use unit suffixes on physical quantities where helpful, such as `heightM` and `upwardLm`. Keep solver modules usable from both Node and the browser worker. The repository defines no lint or format command.

## Testing Guidelines

Use Node's built-in strict assertions in `tests/test_*.mjs`. Keep simulation checks reproducible with fixed seeds and explicit numerical tolerances. Run `npm test` and smoke-test changed browser workflows through the local server. There is no configured coverage threshold.

## Commit & Pull Request Guidelines

The sole commit, “Initial Night Atlas release,” uses a short, descriptive subject. Use similarly concise subjects. In pull requests, describe the change and verification, link related issues when available, and include screenshots for visible changes. For model changes, identify the scene and settings used to validate results.
