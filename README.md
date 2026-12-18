# Night Atlas

Night Atlas aims to help urban astronomers explore how nearby lighting affects their observing sites. It grew from Mark Vilpan's ecology project on satellite imagery and light pollution. The project develops an interactive JavaScript model of user-configured lamps, atmospheric scattering and surface reflection, with Astronomy Engine supplying celestial geometry. Its long-term goal is accessible, openly available software for urban observing worldwide.

Night Atlas is a browser-based observing-site and lamp-light planner. Place an observer and hypothetical lamps on an interactive map, choose a celestial target and UTC time, and estimate the included lamps’ ground illuminance and sky radiance along that sightline. The application documents its assumptions and supports reproducible calculations. Its outputs estimate the contribution of the configured lighting scene and do not represent calibrated measurements of total urban sky brightness.

## Quick start

Prerequisites: **Node.js 20+ with npm**, and a modern WebGL-capable browser. No Python, backend, API key or environment setup is required. Internet access is needed for map/rendering CDN scripts, map tiles and place search. Numerical tests run offline. The application and CLI share the vendored Astronomy Engine 2.1.19 module with its license retained.

From the repository root:

    npm ci
    npm run dev

Open http://127.0.0.1:8765. Stop the server with Ctrl+C. It binds only to your computer; append -- --port 8766 if the default port is occupied.

**Initial exploration:** close the welcome dialog and place a lamp on the initial MIT map. Select it and change its output in the inspector. Open **Targets** to set an observing site, target, UTC time and equipment. Read ground illuminance (lux) and target-direction sky radiance (W m⁻² sr⁻¹). Export and import study JSON to reproduce a scene. Moscow presets and place search are also available.

Verify the project, stopping the dev server before starting preview:

    npm run lint
    npm test
    npm run build
    npm run preview

Preview serves dist/ at the same URL. Lint checks JavaScript syntax, not style or types. Tests check numerical behavior and workflow boundaries, not empirical field accuracy. The build preserves native modules and writes dist/asset-sizes.json plus gzip/Brotli alternatives. Local preview serves originals; production hosting must negotiate compressed alternatives with Content-Encoding and Vary: Accept-Encoding.

## Key capabilities

- Place, select, move, enable, dim and edit lamp fixtures; adjust all lamps together.
- Inspect modeled ground illumination, building shadows and facade reflection; compare open-space and building previews.
- Choose targets including 110 Messier entries; inspect altitude, direction, Moon separation and observing conditions at a UTC instant.
- Configure eye, binocular or telescope viewing estimates with displayed model assumptions.
- Switch map backgrounds, toggle VIIRS imagery and import a GeoJSON overlay.
- Export/import study JSON, replay saved studies and compare paired field exposures using offline tools.

## Methodology and data sources

The preceding project, *Using satellite imagery to analyse light pollution in Moscow*, combined VIIRS nighttime imagery with district boundaries in QGIS to examine urban radiance patterns and differences between park edges and interiors. Night Atlas develops this regional approach through models of individual lighting configurations and astronomical observing conditions. The [earlier report](archive/Вильпан%20Марк.docx) provides historical context; its district statistics are excluded from calibration and validation because supporting imagery and processing records are incomplete.

The sky calculation represents direct upward lamp emission, one diffuse reflection from saved ground or facade surfaces, and single scattering in a homogeneous atmosphere. It uses a monochromatic approximation. Ground illuminance is reported in lux and sky radiance in W m⁻² sr⁻¹. Visual estimates combine the modeled lamp contribution, atmospheric extinction and an assumed natural background. The mathematical reference specifies these assumptions and their parameter values. Planning conditions are reported individually. Map buildings provide preview context, while reproducible calculations use saved scene geometry.

Astronomy Engine supplies celestial geometry. The derived Messier catalogue uses the supplied OpenNGC extract; original CSV inputs are in data/catalogues/. Missing V magnitudes remain missing and the supplied disputed M102 entry is labeled. Esri and OpenStreetMap supply base tiles, OpenFreeMap supplies building tiles, NASA GIBS supplies the VIIRS overlay, and Nominatim supplies place search. VIIRS is contextual imagery, not a calibrated background input to the lamp solver.

Run `npm run research:accuracy` to regenerate the numerical assessment and its supplement, or `npm run research:accuracy -- --check` to verify the saved results. The public research manuscript is edited separately. See the [current assessment](docs/research/2026-12-11-numerical-accuracy/REPORT.md) for analytic references, independent integration, convergence, field-table errors and geometry discrepancies.

Run `npm run research:field` to calculate predictions from the current model using the existing field records and explicitly documented defaults for missing lamp and scene inputs. The [conditional field report](docs/research/2026-12-11-field-engine/REPORT.md) separates these predictions from the historical prediction columns. Run `npm run research:check` to check both saved assessments against the current sources.

Independent field validation remains incomplete. Synthetic fixtures assess reproducibility and numerical behavior; comparisons with the supplied observation tables remain descriptive. See [model methods](docs/methods/OBSERVING-MAP.md), [scientific corrections](docs/methods/SCIENTIFIC_CORRECTIONS.md), [catalogue provenance](docs/catalogues/README.md), [field protocol](docs/field/README.md), and [mathematical reference](docs/maths/REFERENCE.md).

## Reproduce an example

    npm run replay -- docs/examples/synthetic-reflection.json
    npm run field -- docs/examples/synthetic-session.json

The first replays a synthetic lighting comparison; the second reports paired-exposure statistics and eligibility checks. Neither establishes empirical accuracy. Equation-authoring tools are separate from setup: see [maths maintenance](docs/maths/README.md). [.env.example](.env.example) documents the optional KATEX_MODULE override for that workflow; no .env file is loaded automatically.

## Project structure

Run commands from the repository root. Both `npm run dev` and the production build serve the files in [web/](web/) at the site root, so links such as `/research.html` keep working.

    web/                    HTML pages, stylesheets
    js/ui/                  Map, controls and result rendering
    js/model/               Scientific calculations and catalogues
    js/vendor/              Vendored dependencies and notices
    data/catalogues/        Original catalogue inputs
    scripts/site/           Development server and production build
    scripts/checks/         Syntax checks and test discovery
    scripts/field/          Field comparisons and convergence checks
    scripts/maths/          Equation rendering and synchronization
    scripts/research/       Study replay and numerical assessments
    tests/                  Astronomy, field, model, research and UI tests
    tests/fixtures/         Shared synthetic test inputs
    docs/                   Methods, examples, protocols and audit ledgers
    archive/                Historical workflows and research snapshots
    dist/                   Generated production output (gitignored)

Place new tests in the relevant subdirectory under `tests/` and name them `test_*.mjs`. The test runner discovers them automatically.

Historical snapshots intentionally retain their own manifests and reports; they are excluded from the active build and test suite. [Performance Ledger](docs/PERFORMANCE-LEDGER.md) · [Documentation & Hygiene Ledger](docs/DOCUMENTATION-HYGIENE-LEDGER.md) · [License](LICENSE) · [Citation metadata](CITATION.cff).

## Contributing

Use Node.js 20 or newer (`.nvmrc` selects Node 22). Run `npm ci`, then `npm run lint`, `npm test`, and `npm run build` before proposing a change. GitHub Actions runs these checks on Node 20, 22, and 24. For scientific model changes, include a reproducible example and document assumptions; follow the maths maintenance instructions when equations or tracked model sources change.

## License and publication

Original project code is MIT licensed. Bundled dependencies and catalogue data retain their own licenses; see [third-party notices](THIRD_PARTY_NOTICES.md), including the OpenNGC catalogue's CC BY-SA 4.0 terms.

To publish, create an empty GitHub repository, review and commit the working tree, then add its URL as the `origin` remote and push your branch. No remote is preconfigured. The `archive/` directory contains historical research, documents, and observation records and is included in a source publication. Generated `dist/`, local environment files, and dependencies are ignored.

For static hosting, run `npm run build` and publish the contents of `dist/`. The source repository and hosted site are separate publication steps; this project does not deploy automatically. The site still requires access to the external map and search services described above.
