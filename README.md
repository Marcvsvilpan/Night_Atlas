# Night Atlas

**Mark Vilpan** · [Live site](https://marcvsvilpan.github.io/Night_Atlas/) · [Equations](https://marcvsvilpan.github.io/Night_Atlas/#methods)

Night Atlas is a browser-based planner for urban astronomy. Place an observer and lamps on a map, select a target and UTC time, and estimate ground illuminance and sky radiance toward the target. Results cover the configured lamps only. Independent field accuracy remains unverified.

## Follow one lamp

Open **Equations** and change the uplight slider while keeping the lamp at 15,600 lm. In the [saved example](docs/examples/one-lamp.json), reducing uplight from 14% to zero raises direct illuminance from 10.68 to 12.41 lx. The lamp contribution toward Polaris falls from 35.62 to 10.78 nW m⁻² sr⁻¹. The remaining light comes from the pavement. All inputs are synthetic. Choose **Export example** to save any setting, then use **Scene → Import** to try it on the map.

The [short guide](docs/maths/PLANNER.md) works through the example. A [standalone check](tests/model/test_one_lamp_sum.mjs) repeats it in one-metre steps without importing the planner. The [shared equations](js/model/planner-physics.js) cover emission, projection, reflection, scattering and the stellar limit. The [full reference](docs/maths/REFERENCE.md) preserves the derivations, citations, numerical methods and separate research models.

## Quick start

Use **Node.js 20+ with npm** and a modern WebGL-capable browser. No Python, backend, API key or environment setup is required. The starter map includes nine vector tiles around MIT and basic label glyphs. Internet access is needed for other areas and zoom levels, tile updates, additional glyphs, raster layers, the deck.gl overlay and online place search. Numerical tests run offline. The application and CLI share the vendored Astronomy Engine 2.1.19 module with its license retained.

Run these commands from the repository root.

    npm ci
    npm run dev

Open http://127.0.0.1:8765. Stop the server with Ctrl+C. It binds only to your computer; append -- --port 8766 if the default port is occupied.

## Using the planner

The planner opens in an angled view of MIT with the panel collapsed. Select **2D** for an overhead view or **3D** to tilt back. Press **⌘ K** or **Ctrl K** to focus search. Search for a place in the floating panel, choose a local preset, or press Enter to search online. Select the site name to edit coordinates or place the observer on the map. The blue arrow control returns to your observing site. On a phone, drag the panel handle or tap it to cycle between the site, predictions and full planner.

Expand **Astronomy** and select the target name to search the catalogue, or select a Messier point in the sky plot. The gold sightline indicates the target bearing above the horizon. Select the star or the timeline target to open Astronomy. **Sky** opens the observer view. Switch to **Sky chart** for selectable Messier objects. The arrows step ten minutes at a time. Press Escape to return. Drag the timeline at the bottom of the map or use the arrow keys to move in ten-minute steps. **Alt** shows the target’s altitude in degrees at the selected time. Negative values mean the target is below the horizon. Use Play to advance through the selected interval. Scrubbing pauses playback. Expand the timeline to set playback speed and the start date of the noon-to-noon UTC interval. Midnight is selected initially.

### Plan an observing window

Open **Sky** and choose a target and a 30, 60 or 120 minute session. The green band marks the best continuous set of ten-minute samples within the selected noon-to-noon UTC interval. **Go to best** moves the shared clock to the lowest-loss sample in that window. Drag the graph to compare times. Set the start date in the expanded map timeline.

The planner minimizes mean light loss from air and sky brightness under clear skies. It checks astronomical night, target altitude, Moon separation and obstructions at each sample. An empty lamp list contributes zero local light. Unmodeled city lights and clouds can change conditions. This ranks sky conditions even for extended objects such as M31, whose detection remains uncertain.

Drag the horizon or use arrow keys to look around. **Home** or **Center target** resumes tracking. The gold ring indicates the target direction even behind a wall. Map silhouettes use available height estimates when 3D buildings are enabled and saved geometry is absent. If the pin falls inside a mapped building, **Sky only** ranks conditions without map heights. Move to an outdoor point for the sightline check. In courtyards the planner checks the inner walls. Star brightness and lamp halos are illustrative. **Eyepiece** estimates the field diameter from 50° divided by telescope magnification, capped at 120°. The dashed outline uses catalogue axes when an orientation is available or the object is circular. The star catalogue stops at magnitude 6.5.

### Configure the scene

For planets, enter apparent magnitude, right ascension in decimal hours, or declination in degrees. Coordinates use the equator of date. Clear a field to restore its automatic value or choose **Reset** for all three. Scene exports include the selected planet’s manual values.

Choose **Place lamp** and click on the map to open the inspector. Click a lamp to edit it, drag to move it, or select empty map space to return to the planner. **At observer** shows direct horizontal illuminance at the observing site and sky radiance toward the selected target. The planner shows totals for all lamps. The inspector shows the selected lamp’s contribution and horizontal distance from the observer. **Lighting** lists each lamp’s share of the modeled lamp radiance and controls scene output. **Scene** imports and exports JSON. **Layers and tools** controls the basemap, ground preview, buildings and field overlays.

With a lamp near a building, press **View façades** to tilt and zoom toward a wall. Amber shows diffuse wall luminance. The blue **Street** dots show total, direct or reflected illuminance. The preview starts with one wall reflection. Enable **Layers and tools → Buildings → Include 2–8 wall reflections** to include later reflections and see them separately under **2+ bounces**. The map adds all active lamps. The inspector shows the selected lamp’s mean over the indicated disk, including blocked areas. The interactive shader requires WebGL 2.

To compare nearby positions, close the lamp inspector, open **Darker spots**, choose 100, 250 or 500 m and select **Scan**. Select a numbered pin or row to preview its coordinates and target forecast. **Use spot** moves the observer and **Undo move** undoes the move. Changes to lighting, target, time or site clear the search.

After a scan, choose **Compare** to check the window length selected in **Sky** at each shortlisted spot and at the current site if eligible. Apply the suggested spot and time together or undo both. The shortlist depends on the original scan time. Other sites and times can have better conditions.

The finder ranks up to three separated samples by modeled lamp radiance toward the selected target. Percentages compare with the current site when it passes the checks. The search uses saved scene geometry when present. Otherwise, 3D mode checks loaded building footprints and available heights. Loaded water polygons and buffers around roads and railways help screen locations. Tile coverage varies. Check access and conditions before visiting. The search cannot establish total sky brightness or guarantee a visible target.

For a lamp with a measured direct contribution, select **Settings → Calibration**. Enter background-subtracted horizontal lux at full output, the horizontal distance and the lamp’s height above the meter. The simplified model assumes uniform intensity below the lamp and preserves nominal upward output. Remove the reading to return to the assumed beam. Check the prediction at a second distance. The **Catalogue** comparison uses [lamp intensity data](data/catalogues/README.md#lamp-intensity) when a lamp has no direct calibration.

Expand **How the light adds up** to see the distance law and the three contributions to sky radiance. Open the astronomy forecast to inspect the equipment gain, sky penalty and extra extinction. **Equations → Full equations and sources** includes the experimental models available through the [analysis CLI](docs/ANALYSIS.md).

## Examples

    npm run replay -- docs/examples/one-lamp.json
    node tests/model/test_one_lamp_sum.mjs
    npm run replay -- docs/examples/synthetic-reflection.json
    npm run field -- docs/examples/synthetic-session.json
    npm run analysis -- demo transport

These commands replay and check the one-lamp forecast, replay a historical lighting comparison, analyze paired exposures and model sky radiance and detector response. All use synthetic inputs. See the [field protocol](docs/field/README.md) and [direct-light pilot](docs/field/GROUND-PILOT.md) for recording real observations.

## Models and data

New scenes use `surface-glow/5-rayleigh` and `direct-ground/3`. The assumed downward beam follows a cosine. Direct calibration sets constant downward intensity. A normalized Rayleigh pattern describes scattering from local lamps. Opening an older scene preserves its calculation settings. Its map preview uses the same three-height display radius as new scenes.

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
