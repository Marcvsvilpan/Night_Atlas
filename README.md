# Night Atlas

**Mark Vilpan** · [Live site](https://marcvsvilpan.github.io/Night_Atlas/) · [Equations](https://marcvsvilpan.github.io/Night_Atlas/#methods) · [Ecology (PDF in Russian)](docs/ecology.pdf)

Night Atlas is a browser-based planner for urban astronomy. Place an observer and lamps on a map, select a target and UTC time, and estimate ground illuminance and sky radiance toward the target. Results cover the configured lamps only. Independent field accuracy remains unverified.

## Quick start

Use **Node.js 20+ with npm** and a modern WebGL-capable browser. No Python, backend, API key or environment setup is required. The starter map includes nine vector tiles around MIT and basic label glyphs. Internet access is needed for other areas and zoom levels, tile updates, additional glyphs, raster layers, the deck.gl overlay and online place search. Numerical tests run offline. The application and CLI share the vendored Astronomy Engine 2.1.19 module with its license retained.

Run these commands from the repository root.

    npm ci
    npm run dev

Open http://127.0.0.1:8765. Stop the server with Ctrl+C. It binds only to your computer; append -- --port 8766 if the default port is occupied.

## Using the planner

The planner opens in an angled view of MIT with the panel collapsed. Select **2D** for an overhead view or **3D** to tilt back. Press **⌘ K** or **Ctrl K** to focus search. Search for a place in the floating panel, choose a local preset, or press Enter to search online. Select the site name to edit coordinates or place the observer on the map. The blue arrow control returns to your observing site. On a phone, drag the panel handle or tap it to cycle between the site, predictions and full planner.

Expand **Astronomy** and select the target name to search the catalogue, or select a Messier point in the sky plot. The gold sightline indicates the target bearing above the horizon. Select the star or the timeline target to open Astronomy. **Sky** opens the full sky chart with selectable Messier objects. The arrows step ten minutes at a time. Press Escape to return. Drag the timeline at the bottom of the map or use the arrow keys to move in ten-minute steps. **Alt** shows the target’s altitude in degrees at the selected time. Negative values mean the target is below the horizon. Use Play to advance through the selected interval. Scrubbing pauses playback. Expand the timeline to set playback speed and the start date of the noon-to-noon UTC interval. Midnight is selected initially.

For planets, enter apparent magnitude, right ascension in decimal hours, or declination in degrees. Coordinates use the equator of date. Clear a field to restore its automatic value or choose **Reset** for all three. Scene exports include the selected planet’s manual values.

Choose **Place lamp** and click on the map to open the inspector. Click a lamp to edit it, drag to move it, or select empty map space to return to the planner. **At observer** shows direct horizontal illuminance at the observing site and sky radiance toward the selected target. The planner shows totals for all lamps. The inspector shows the selected lamp’s contribution and horizontal distance from the observer. **Lighting** lists each lamp’s share of the modeled lamp radiance and controls scene output. **Scene** imports and exports JSON. **Layers and tools** controls the basemap, ground preview, buildings and field overlays.

With a lamp near a building, press **View façades** to tilt and zoom toward a wall. Amber shows diffuse wall luminance. The blue **Street** dots show total, direct or reflected illuminance. **2+ bounces** isolates the part of reflected light that reached the ground after two to eight diffuse wall reflections. The map adds all active lamps. The inspector shows the selected lamp’s mean over the indicated disk, including blocked areas. The interactive shader requires WebGL 2.

To compare nearby positions, close the lamp inspector, open **Darker spots**, choose 100, 250 or 500 m and select **Scan**. Select a numbered pin or row to preview its coordinates and target forecast. **Use spot** moves the observer and **Undo move** undoes the move. Changes to lighting, target, time or site clear the search.

The finder ranks up to three separated samples by modeled lamp radiance toward the selected target. Percentages compare with the current site when it passes the checks. The search uses saved scene geometry when present. Otherwise, 3D mode checks loaded building footprints and available heights. Loaded water polygons and buffers around roads and railways help screen locations. Tile coverage varies. Check access and conditions before visiting. The search cannot establish total sky brightness or guarantee a visible target.

For a lamp with a measured direct contribution, select **Settings → Calibration**. Enter background-subtracted horizontal lux at full output, the horizontal distance and the lamp’s height above the meter. The simplified model assumes uniform intensity below the lamp and preserves nominal upward output. Remove the reading to return to the assumed beam. Check the prediction at a second distance. The **Catalogue** comparison uses [lamp intensity data](data/catalogues/README.md#lamp-intensity) when a lamp has no direct calibration.

Open **Equations** for the mathematical reference. Section 21 covers the experimental models available through the [analysis CLI](docs/ANALYSIS.md).

**Ecology** opens the archived study of winter night lighting across five Moscow districts. See the [methodology notes](docs/methods/SCIENTIFIC_CORRECTIONS.md#historical-moscow-report) for limits on interpreting the satellite data.

## Examples

    npm run replay -- docs/examples/synthetic-reflection.json
    npm run field -- docs/examples/synthetic-session.json
    npm run analysis -- demo transport

These commands replay a lighting comparison, analyze paired exposures and model sky radiance and detector response. All three use synthetic inputs. See the [field protocol](docs/field/README.md) and [direct-light pilot](docs/field/GROUND-PILOT.md) for recording real observations.

## Models and data

The sky calculation represents direct upward lamp emission, one diffuse reflection from saved ground or facade surfaces, and single scattering in a homogeneous atmosphere. It uses a monochromatic approximation. Ground illuminance is reported in lux and sky radiance in W m⁻² sr⁻¹. The [visual forecast](docs/methods/OBSERVING-MAP.md#visual-forecast) combines lamp light, atmospheric extinction, scattered moonlight and an assumed natural background. It compares Polaris and planets with an ideal stellar limit. Messier targets show photometry only. The mathematical reference specifies these assumptions and their parameter values. Planning conditions are reported individually. Map buildings provide preview context, while reproducible calculations use saved scene geometry.

Astronomy Engine supplies celestial geometry. The derived Messier catalogue uses the supplied OpenNGC extract. Original CSV inputs are in `data/catalogues/`. The original OpenNGC values remain intact. The planner credits SEDS for seven supplementary magnitudes and treats the disputed M102 as a coordinate reference only. Esri and OpenStreetMap supply satellite and street tiles, OpenFreeMap supplies the dark vector map, fonts and building tiles, NASA GIBS supplies the VIIRS overlay, and Nominatim supplies place search. The planner displays VIIRS imagery for context and excludes it from the lamp calculation.

See the [observing map](docs/methods/OBSERVING-MAP.md), [mathematical reference](docs/maths/REFERENCE.md), [catalogue sources](docs/catalogues/README.md) and [historical corrections](docs/methods/SCIENTIFIC_CORRECTIONS.md). The November Troparyovo and Leninsky examples used invented values and cannot establish field accuracy.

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

## Development

    npm run lint
    npm test
    npm run build
    npm run preview

The development server serves the HTML pages and benchmark snapshot at the site root. Stylesheets and modules use their repository paths. Preview serves the generated `dist/` directory on the same port, so stop the development server first. For static hosting, deploy the contents of `dist/`. The build also creates an asset size report and gzip and Brotli variants.

Tests run offline. Add `test_*.mjs` files under `tests/` for automatic discovery. For the GPU checks, run `npm run dev` and open [the WebGL test page](http://127.0.0.1:8765/tests/ui/facade-webgl.html). Follow the [maths maintenance guide](docs/maths/README.md) after changing model code or equations. [Environment settings](.env.example) are optional and only needed for a custom KaTeX location.

The build validates the [benchmark snapshot](web/benchmarks.json), including case errors, tolerances and source hashes. Run `npm run benchmarks:check` to recompute the cases and compare them exactly. CI uses Node 24 on macOS for this check because floating-point results can vary across platforms. After reviewing an intentional model change, run `npm run benchmarks:update` to regenerate the snapshot. CI also runs lint, tests and build on Node 20, 22 and 24.

## License and publication

See the [citation metadata](CITATION.cff) and [MIT license](LICENSE). The [third-party notices](THIRD_PARTY_NOTICES.md) cover bundled dependencies and data, including the OpenNGC catalogue’s CC BY-SA 4.0 terms.

GitHub Pages serves the root of `gh-pages`. Build with `npm run build` and review the static assets before publishing. Retain `.nojekyll` and omit local compression sidecars, build reports, private field records and working files. The source branch and the deployed site have separate release histories.
