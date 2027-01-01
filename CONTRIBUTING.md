# Developing Night Atlas

Use Node.js 20 or newer and npm. The app uses native JavaScript modules. The browser and the command-line tools share the same calculations and the bundled Astronomy Engine.

```sh
npm ci
npm run dev
```

Open [localhost:8765](http://localhost:8765/). The server binds to the loopback interface. Stop it with **Ctrl C** or use `npm run dev -- --port 8766` for another port. The development server maps the pages and benchmark snapshot in `web/` to the site root.

Nine vector tiles and basic glyphs ship with the starter map. Other areas, zoom levels, tile updates, additional glyphs, raster layers, the deck.gl overlay and online place search need internet access. Tests run offline. The [optional environment setting](.env.example) is for authoring equations with a custom KaTeX installation.

## Project structure

| Directory | Contents |
| --- | --- |
| [web/](web/) | Planner HTML, legacy research redirect and the public benchmark snapshot |
| [web/styles/](web/styles/) | Theme and shared controls, map, planner, sky, equations and responsive layouts |
| [js/ui/](js/ui/) | Application setup, navigation, place search, map, controls, workers and results |
| [js/model/](js/model/) | Lighting, astronomy and scene calculations |
| [js/research/](js/research/) | Experimental models for the analysis CLI |
| [js/vendor/](js/vendor/) | Bundled dependencies and licenses |
| [data/catalogues/](data/catalogues/) | Astronomy inputs and lamp intensity table |
| [data/mit/](data/mit/) | Starter map tiles, glyphs and font license |
| [scripts/cli/](scripts/cli/) | Scene replay, analysis and field tools |
| [scripts/site/](scripts/site/) | Development server and static build |
| [scripts/checks/](scripts/checks/) | Syntax checks, test discovery, numerical benchmarks and field CSV validation |
| [scripts/maths/](scripts/maths/) | Equation rendering and synchronization |
| [tests/](tests/) | Automated tests and shared fixtures |
| [docs/](docs/) | Methods, protocols and runnable examples |

## Run the checks

```sh
npm run lint
npm test
npm run build
```

- **Syntax** checks JavaScript with Node. The test runner discovers `tests/**/test_*.mjs` and checks that the equations are synchronized.
- **Browser** checks run separately. With the development server running, open the [WebGL test page](http://localhost:8765/tests/ui/facade-webgl.html). Check the map, sky and lamp example in a narrow viewport as well as on desktop.
- **Model changes** require a review of the [mathematical reference](docs/maths/README.md). Check the equations against the implementation before updating fingerprints.
- **Benchmarks** cover numerical consistency. The build checks case errors, tolerances and source hashes. Run `npm run benchmarks:check` to recompute the snapshot exactly. For intentional model changes, review the results before running `npm run benchmarks:update`.

[CI](.github/workflows/ci.yml) runs syntax checks, tests and builds on Node 20, 22 and 24. Exact benchmark replay uses Node 24 on macOS because floating-point results can vary across platforms.

## Reproduce an example

All of these inputs are synthetic. The first pair compares the planner’s result with an independent sum along the same sightline. The remaining commands replay a historical lighting comparison, analyze paired exposures and model sky radiance and detector response.

```sh
npm run replay -- docs/examples/one-lamp.json
node tests/model/test_one_lamp_sum.mjs
npm run replay -- docs/examples/synthetic-reflection.json
npm run field -- docs/examples/synthetic-session.json
npm run analysis -- demo transport
```

See the [analysis guide](docs/ANALYSIS.md), [field protocol](docs/field/README.md) and [direct-light pilot](docs/field/GROUND-PILOT.md). The historical November examples used invented values. See the [scientific corrections](docs/methods/SCIENTIFIC_CORRECTIONS.md). Keep private field records, working files and unpublished manuscripts out of commits.

## Preview and publish

Run `npm run build` and then `npm run preview`. Preview serves `dist/` on the same port as development, so stop the development server first. Check the [map](http://localhost:8765/) and [interactive example](http://localhost:8765/#methods) from the build.

GitHub Pages serves the root of `gh-pages`. Keep source changes on `main` and publish only the reviewed static build on `gh-pages`. Retain `.nojekyll`, licenses and attributions. Omit the local `asset-sizes.json` report and the `.br` and `.gz` variants. Those variants are for hosts that negotiate compression.
