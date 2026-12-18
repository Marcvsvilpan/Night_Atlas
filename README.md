# Night Atlas

**Mark Vilpan** · Sole project contributor · [Live site](https://marcvsvilpan.github.io/Night_Atlas/) · [Research](https://marcvsvilpan.github.io/Night_Atlas/research.html)

The [author guide](docs/AUTHOR_RESEARCH_GUIDE.md) and manuscripts document AI assistance. Third-party software and datasets are credited in the [notices](THIRD_PARTY_NOTICES.md).

Night Atlas aims to help urban astronomers explore how nearby lighting affects their observing sites. It grew from Mark Vilpan's ecology project on satellite imagery and light pollution. The project develops an interactive JavaScript model of user-configured lamps, atmospheric scattering and surface reflection, with Astronomy Engine supplying celestial geometry. Its long-term goal is accessible, openly available software for urban observing worldwide.

Night Atlas is a browser-based observing-site and lamp-light planner. Place an observer and hypothetical lamps on an interactive map, choose a celestial target and UTC time, and estimate the included lamps’ ground illuminance and sky radiance along that sightline. The application documents its assumptions and supports reproducible calculations. Its outputs estimate the contribution of the configured lighting scene and do not represent calibrated measurements of total urban sky brightness.

## Quick start

Prerequisites: **Node.js 20+ with npm**, and a modern WebGL-capable browser. No Python, backend, API key or environment setup is required. Internet access is needed for map/rendering CDN scripts, map tiles and place search. Numerical tests run offline. The application and CLI share the vendored Astronomy Engine 2.1.19 module with its license retained.

From the repository root:

    npm ci
    npm run dev

Open http://127.0.0.1:8765. Stop the server with Ctrl+C. It binds only to your computer; append -- --port 8766 if the default port is occupied.

The planner opens on MIT. Search for a place in the floating panel, choose a local preset, or press Enter to search online. Select the site name to edit coordinates or place the observer on the map. The blue arrow control returns to your observing site. On a phone, drag the panel handle or tap it to cycle between the site, predictions and full planner.

Expand **Astronomy** and choose **Change** beside the target to search the catalogue, or select a Messier point in the sky plot. The map arrow shows the target bearing. Drag the timeline at the bottom of the map or use the arrow keys to move in ten-minute steps. **Alt** shows the target’s altitude in degrees at the selected time. Negative values mean the target is below the horizon. Expand the timeline to set the start date of the noon-to-noon UTC interval. Midnight is selected initially.

Choose **Place lamp** and click on the map to open the inspector. Click a lamp to edit it, drag to move it, or select empty map space to return to the planner. **Light at the observer** shows direct horizontal illuminance at the observing site and sky radiance toward the selected target. The planner shows totals for all lamps. The inspector shows the selected lamp’s contribution and horizontal distance from the observer. **Lighting** lists each lamp’s share of the modeled lamp radiance and controls scene output. **Scene files** imports and exports JSON. **Layers** controls the ground preview and map backgrounds. **Tools** contains the building model and field overlays.

Open **Research** for the [field comparison template](research/v1/validation.csv), numerical verification and previous paper. The comparison tool reads CSV files locally. Supply a session ID, environment (urban or park), role (calibration or validation), unit (lx or mag/arcsec²), horizontal distance in metres, prediction and measurement. Optional fields record measurement uncertainty and local conditions. Use position_id to distinguish stations and repeat for successive readings. The importer averages within each station and gives each session equal weight. Only validation rows enter the error metrics. Sky brightness comparisons require independently supplied predictions with matching background and instrument response.

For a lamp with a measured direct contribution, select **Lamp parameters → Use a direct lux reading**. Enter background-subtracted horizontal lux at full output, the horizontal distance and the lamp’s height above the meter. The simplified model assumes uniform intensity below the lamp and preserves nominal upward output. Remove the reading to return to the assumed beam. Check the prediction at a second distance. The [park comparison](docs/research/2026-12-11-field-engine/REPORT.md) shows why the simplified model is optional.

Open **Research → Advanced analysis** to calculate results for your map scene or a synthetic example. Explore an all-sky map, uncertainty and sensitivity, design constraints, calibration and numerical checks. The [study guide](docs/ANALYSIS.md) covers inputs, limitations and command-line replay. Section 21 of **Methods and equations** explains the experimental models.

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

Start with the [equation review](docs/maths/REVIEW.md) for a worked example and a guide to the two calibration papers. In **Methods and equations**, follow equations 3, 5, 70 and 85 for the streetlamp study. Expand individual derivations as needed.

The [v1 research package](research/v1/README.md) compares six calibration strategies on 133 files from four manufacturers. Start with the [audit](research/v1/AUDIT.md), [author guide](docs/AUTHOR_RESEARCH_GUIDE.md) and [field protocol](research/v1/FIELD.md). With Node.js 20+, Python 3.11 and the [pinned NumPy dependency](research/v1/requirements.txt), run `npm run research:all` for the offline computational replay. The [calibration ZIP](output/Night-Atlas-Research-v1.zip) includes the derived datasets, analysis, figures, checksums and blank forms.

The [calibration study](docs/research/2026-12-18-calibration/README.md) tests where to sample direct illuminance around one streetlamp. In a simulation using 51 manufacturer files grouped into 12 optical blocks, four evenly spaced readings at 9 m gave less average error than twelve at 5 m for targets at 8 and 12 m. With a single reading the move to 9 m increased average error. Read the [four-page paper](docs/research/2026-12-18-calibration/paper.pdf) or run `npm run research:calibration` offline to reproduce the experiment. Field validation remains open.

The preceding project, *Using satellite imagery to analyse light pollution in Moscow*, combined VIIRS nighttime imagery with district boundaries in QGIS to examine urban radiance patterns and differences between park edges and interiors. Night Atlas develops this regional approach through models of individual lighting configurations and astronomical observing conditions. The [earlier report](archive/Вильпан%20Марк.docx) provides historical context; its district statistics are excluded from calibration and validation because supporting imagery and processing records are incomplete.

The sky calculation represents direct upward lamp emission, one diffuse reflection from saved ground or facade surfaces, and single scattering in a homogeneous atmosphere. It uses a monochromatic approximation. Ground illuminance is reported in lux and sky radiance in W m⁻² sr⁻¹. Visual estimates combine the modeled lamp contribution, atmospheric extinction and an assumed natural background. The mathematical reference specifies these assumptions and their parameter values. Planning conditions are reported individually. Map buildings provide preview context, while reproducible calculations use saved scene geometry.

Astronomy Engine supplies celestial geometry. The derived Messier catalogue uses the supplied OpenNGC extract; original CSV inputs are in data/catalogues/. The original OpenNGC values remain intact. The planner credits SEDS for seven supplementary magnitudes and treats the disputed M102 as a coordinate reference only. Esri and OpenStreetMap supply satellite and street tiles, OpenFreeMap supplies the dark vector map, fonts and building tiles, NASA GIBS supplies the VIIRS overlay, and Nominatim supplies place search. VIIRS is contextual imagery, not a calibrated background input to the lamp solver.

Run `npm run research:accuracy` to regenerate the numerical assessment and its supplement, or `npm run research:accuracy -- --check` to verify the saved results. This also updates both public research views and web/benchmarks.json from the numerical cases. Edit scripts/site/public-research.mjs for the shared presentation. The build checks source hashes, case errors, tolerances and generated output. The [historical manuscript](docs/research/2026-12-12-manuscript/research.html), observation tables and presentation notes are preserved in the repository and excluded from the static site. See the [current assessment](docs/research/2026-12-11-numerical-accuracy/REPORT.md) for analytic references, independent integration, convergence, field-table errors and geometry discrepancies.

Run `npm run research:field` to calculate predictions from the current model using the existing field records and explicitly documented defaults for missing lamp and scene inputs. The [conditional field report](docs/research/2026-12-11-field-engine/REPORT.md) separates these predictions from the historical prediction columns. Run `npm run research:check` to check both saved assessments against the current sources.

Independent field validation remains incomplete. Synthetic fixtures assess reproducibility and numerical behavior; comparisons with the supplied observation tables remain descriptive. See [model methods](docs/methods/OBSERVING-MAP.md), [scientific corrections](docs/methods/SCIENTIFIC_CORRECTIONS.md), [catalogue provenance](docs/catalogues/README.md), [field protocol](docs/field/README.md), and [mathematical reference](docs/maths/REFERENCE.md).

The [directional calibration supplement](docs/research/2026-12-18-calibration/averaging/README.md) compares keeping two readings separate with averaging them. Run `npm run research:averaging` offline to replay this earlier comparison. For a new session use the [versioned two-path kit](research/v1/FIELD.md).

For the single-reference experiment, use the [direct-light pilot protocol](docs/field/GROUND-PILOT.md) and [blank recording sheet](docs/field/ground-pilot.csv). The pilot compares three predictions at locations excluded from calibration.

## Reproduce an example

    npm run replay -- docs/examples/synthetic-reflection.json
    npm run field -- docs/examples/synthetic-session.json

The first replays a synthetic lighting comparison; the second reports paired-exposure statistics and eligibility checks. Neither establishes empirical accuracy. Equation-authoring tools are separate from setup: see [maths maintenance](docs/maths/README.md). [.env.example](.env.example) documents the optional KATEX_MODULE override for that workflow; no .env file is loaded automatically.

## Project structure

Run commands from the repository root. Both `npm run dev` and the production build serve the files in [web/](web/) at the site root, so links such as `/research.html` keep working.

    web/                    HTML pages, stylesheets and public benchmarks
    js/ui/                  Map, controls and result rendering
    js/model/               Scientific calculations and catalogues
    js/research/            Analysis models and web worker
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
    research/v1/            Reproducible calibration study and field tools
    output/                 Research downloads used by the build
    archive/                Historical workflows and research snapshots
    dist/                   Generated production output (gitignored)

Place new tests in the relevant subdirectory under `tests/` and name them `test_*.mjs`. The test runner discovers them automatically.

Historical snapshots intentionally retain their own manifests and reports; they are excluded from the active build and test suite. [Performance Ledger](docs/PERFORMANCE-LEDGER.md) · [Documentation & Hygiene Ledger](docs/DOCUMENTATION-HYGIENE-LEDGER.md) · [License](LICENSE) · [Citation metadata](CITATION.cff).

## Contributing

Use Node.js 20 or newer (`.nvmrc` selects Node 22). Run `npm ci`, then `npm run lint`, `npm test`, and `npm run build` before proposing a change. GitHub Actions runs these checks on Node 20, 22, and 24. For scientific model changes, include a reproducible example and document assumptions; follow the maths maintenance instructions when equations or tracked model sources change.

## License and publication

Original project code is MIT licensed. Bundled dependencies and catalogue data retain their own licenses; see [third-party notices](THIRD_PARTY_NOTICES.md), including the OpenNGC catalogue's CC BY-SA 4.0 terms.

GitHub Pages serves the root of `gh-pages`. Build with `npm run build` and review the static assets before publishing. Retain `.nojekyll` and omit local compression sidecars, build reports, private field records and working files. The source branch and the deployed site have separate release histories.
