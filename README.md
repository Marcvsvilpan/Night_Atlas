# Night Atlas — Urban light spill and upward escape

Holding streetlights constant, how much do 3D urban building geometry and surface reflectance, including diffuse facades and winter snow versus bare asphalt, change ecological light spill onto adjacent vegetated ground and upward light escaping within 0–15° of nadir?

**Phase 1** began with the original December–January Moscow VIIRS study of the Presnensky → Losiny Ostrov urban-to-park radiance gradient. Those satellite observations motivated a controlled simulation of how lamp light is redirected by buildings and winter surfaces. **Phase 2** holds lamps fixed and models direct occlusion and diffuse reflection in three arms. The near-nadir directional flux is the physical link to overhead observations. It is reported in lumens at a local plane. Comparing it quantitatively to VIIRS radiance requires the sensor’s spectral response, footprint and view angle, and atmospheric transmission.

The solver measures **elevation above the horizon**. Its 0–15° elevation band is low-angle escape. **0–15° off nadir** for an overhead observer corresponds to the solver’s **75–90° elevation** bin. Both are reported in the seasonal comparison.

## Reference synthetic corridor result

The bundled corridor has three lamps spaced 20 m apart and two matching buildings, each 4 m wide, 30 m long, and 12 m tall. Both buildings use 40% facade reflectance and 20% roof reflectance. The three arms share a 20 m reporting plane. The default run uses solver v2, seed 1000, 150,000 rays per lamp, 2 m cells, 2 × 2 direct samples per cell, and up to five reflections.

| Outcome | Flat | 3D occlusion only | 3D with reflection |
| --- | ---: | ---: | ---: |
| Mean vegetation illuminance (lx) | 1.058 | 0.510 | 0.521 |
| Upward flux through the plane (lm) | 5,458 | 1,726 | 4,612 |
| 0–15° elevation flux (lm) | 501 | 162 | 404 |

At the default 2 m grid spacing, 348 m² crossed below 1 lx from flat to reflective 3D. A 1 m grid raised that estimate to 395 m², exceeding the study’s 10 m² tolerance. All other tested numerical comparisons met their stated tolerances. These results describe the bundled geometry and lamp profiles. Field validation is pending.

## Run the paired study

Node 20 or newer. The solver and tests run offline with no package installs.

```sh
npm test
npm run study
npm run study -- --seasonal
npm run study -- --convergence --out /tmp/night-atlas-results
npm run study -- --scene corridor.json --settings settings.json --out /tmp/corridor-results
```

Serve the repository over HTTP (for example, `python3 -m http.server 8765`). Open **Paired Study** to run the synthetic corridor in a worker or load the batch runner's `study.json`. Ground and angular CSV downloads are available.
The browser example and CLI use the same default settings. The convergence report compares eight consecutive seeds at each of two ray budgets and records each numerical variant, its absolute tolerance, and its pass status. The reflectance stress test reports changes separately from numerical tolerances. For surveyed boundary comparisons, prepare separate scene snapshots and run them with matching settings.

## Bare asphalt vs. winter snow

Run `npm run study -- --seasonal` or choose **Compare asphalt and snow** in **Paired Study**. Add `--out /tmp/night-atlas-seasonal` after `--seasonal` to write `seasonal.json`. Each run sets the background and every explicit ground patch uniformly to 0.14 for asphalt or 0.70 for snow. This idealized experiment holds lamp settings, building geometry, facade and roof reflectance, the vegetated receiver mask, and the solver settings fixed. The original reference corridor keeps its heterogeneous materials.

| Ground cover | Arm | Mean vegetation (lx) | 0–15° elevation (lm) | 0–15° off nadir (lm) |
| --- | --- | ---: | ---: | ---: |
| Bare asphalt (0.14) | Flat | 1.058 | 518 | 343 |
| Bare asphalt (0.14) | 3D occlusion | 0.510 | 162 | 96 |
| Bare asphalt (0.14) | 3D + reflection | 0.521 | 419 | 316 |
| Winter snow (0.70) | Flat | 1.058 | 1,450 | 1,334 |
| Winter snow (0.70) | 3D occlusion | 0.510 | 162 | 96 |
| Winter snow (0.70) | 3D + reflection | 0.533 | 1,019 | 1,190 |

In the reflective 3D run, snow increased mean vegetation illuminance by 0.012 lx and flux within 15° of nadir by 874 lm. The occlusion-only arm absorbs surface hits, so changing ground reflectance leaves it unchanged.

## Atlas preview and benchmark

`js/study.js` is the reference radiative-transport solver. The web worker and batch runner both use it. The live Atlas uses a fast direct-light preview in `js/atlas-preview-physics.js` so moving and dimming fixtures stays interactive. It requires WebGL and access to live map assets. The bundled offline scene uses the same direct photometry in open space.

Both paths use the same normalized cosine-power distribution for synthetic optics and the same inverse-square and incidence-cosine law for horizontal illuminance. The preview assumes an untilted, rotationally symmetric source with estimated output from wattage × efficacy. Upward fraction sets the downward share of the emitted flux. The live preview uses the synthetic corridor’s default downward exponent of 1.7. Only the paired solver accepts measured candela grids and models reflections.

The live preview uses flat ground, a bounded polar mesh, and approximate local coordinates from map-tile footprints. Preview statistics average over a bounded disk whose radius grows with mounting height and upward fraction, from 62° to 75° off nadir and clamped to 4–120 m. That radius is a preview extent, not a physical cutoff. In 3D mode a fixture with no loaded footprints nearby still shows open-ground physics and reports that no footprints were used. Sampled upward visibility is a geometric diagnostic from 48 directions. It can reach zero and does not estimate escaping lumens. Run `npm run benchmark` for the direct-light wall comparison at a shared receiver radius, or add `-- --write-svg` to update the figure. Archived policy checks run separately with `npm run test:legacy`.

## Study inputs

[The synthetic scene](js/study-example.js) demonstrates the schema. For a field scene, prepare a pinned JSON file with these inputs.

| Field | Required contents |
| --- | --- |
| `id`, `kind`, `crs`, `provenance` | Stable ID, `synthetic` or `surveyed`, a projected metre-based CRS or synthetic local frame, and sources, dates and licensing for the snapshot. Use a single vertical datum with modeled ground at local z = 0. |
| `domain`, `receivers`, `planeM` | Two [west, south, east, north] boxes in metres, with receivers inside the transport domain, and a common plane height above roofs and lamps. Include a surveyed buffer. |
| `lamps` | `id`, `position` as [x, y, z] in metres, `lumens`, `dim` in [0,1], `yawDeg`, `tiltDeg`, and `photometry`. Yaw is measured counterclockwise from +x. Positive tilt leans the nadir lobe toward the bearing specified by yaw. |
| `photometry.candela` | For field scenes, preprocess measured angular photometry such as IES/LDT into a piecewise-constant candela grid. Rows run from nadir to zenith with equal steps in sine of elevation and an even row count. Columns run counterclockwise from +x with equal steps in azimuth. Use solid-angle averages and record the conversion. The solver normalizes the integral and applies the supplied lamp lumens and dimming. Direct installed ULOR is integrated from rotated output. |
| `buildings` | One polygon per verified extruded part, with `id`, `rings` (outer first, holes after), `baseM`, `topM`, `heightSource`, `facadeReflectance` and `roofReflectance`. Prepare nonintersecting solids from stitched footprints. Buildings have zero emission. |
| `vegetation`, `streetEdges` | Vegetated-ground polygons as arrays of rings, and street-edge polylines. Dissolve overlaps and shared boundaries within the mask. Exclude building ground footprints, pavement and water. |
| `ground`, `defaultReflectance` | Disjoint ground patches with `rings` and `reflectance` in [0,1], plus the background material. Record asphalt, vegetation, and other reflectances and uncertainty. |

The loader validates coordinates, ring topology, holes, core physical fields and the measurement requirement for surveyed lamp profiles, and it rejects building solids that overlap in footprint and height with `OVERLAPPING_SOLIDS`. The QGIS importer also requires `verticalDatum` as provenance; the solver does not read it. Reproject, stitch, and check source coverage in GIS before export. Live map tiles and the demo overlay do not feed the paired solver.

### QGIS preflight for surveyed scenes

1. Reproject every layer to the same projected metre-based CRS and record its identifier and any local origin used for export. Convert lamp, base, and roof heights to metres relative to the same local ground datum. Geographic coordinates need reprojection before export.
2. Fix polygon geometry and stitch tile fragments. Use a footprint intersection check between distinct building IDs. Resolve every pair with positive intersection area and overlapping vertical intervals, where the higher base is below the lower roof. The importer, validator, and solver reject remaining overlaps with `OVERLAPPING_SOLIDS`. Review touching boundaries and coincident faces when joining parts.
3. Verify lamp, building, vegetation, and ground coverage across the transport domain and its survey buffer. Record source dates, licenses, source identifiers, height methods, and any exclusions. Preserve the raw IES/LDT identifiers, the candela conversion method, and the independent installed-lumen and dimming assumptions with the scene.

## QGIS-to-CLI project workflow

The [park-edge project](sample_data/park_edge_project/) is a complete example with illustrative observations. It exercises the workflow with measured-format photometry. It does not contain field measurements.

1. In QGIS, reproject each layer to the same WGS 84 UTM CRS (`EPSG:32601–32660` or `EPSG:32701–32760`). Export XY GeoJSON with RFC 7946 mode disabled so coordinates stay in metres. The project manifest declares the CRS, and any CRS embedded in a layer must match. Coordinates from other projections or in degrees must be reprojected before import.
2. Copy the example `project.json` and point its `layers` keys (`buildings`, `vegetation`, `ground`, `streetEdges`) and `fixtures` to project-relative files. Set the transport domain and receiver extents as `[west, south, east, north]`, declare the vertical datum and data provenance, and give an explicit background reflectance and escape-plane height. Set `kind` to `synthetic` for illustrative inputs. The importer defaults to `surveyed`.
3. Use polygon layers for buildings, vegetation and ground. Building properties are `id`, `baseM`, `topM`, `heightSource`, `facadeReflectance`, and `roofReflectance`. Ground patches need `reflectance`. Use lines for street edges. Clip vegetation away from ground-level building footprints and dissolve shared edges within the vegetation and ground layers. Use a single vertical datum, keep buildings and lamps below the escape plane, and remove overlapping building volumes.
4. Export `fixtures.csv` with `id,x_m,y_m,height_m,lumens,dim,yaw_deg,tilt_deg,ies_file`. Supply explicit installed lumens, dimming and orientation. Use Type C LM-63 photometry with `TILT=NONE` and an IES path relative to the project. The importer applies the candela multiplier, expands horizontal symmetry, and integrates into a 72 × 72 equal-solid-angle grid. Photometric azimuth zero maps to local +x and positive azimuth maps counterclockwise from +x before lamp yaw and tilt are applied.
5. Use `site_id,x_m,y_m,sensor_height_m,lux,split` for observations. Keep a common sensor height and declare each observation as `tune` or `eval`. A site or coordinate cannot occur in both splits. The validator matches each reading to a receiver cell at the same height and counts repeated eval observations separately. Residuals are predicted minus observed **ground illuminance in lx**.

```sh
project=sample_data/park_edge_project
release=/tmp/night-atlas-release-check
npm run import -- --project "$project" --out "$release/import"
npm run study -- --scene "$release/import/scene.json" --settings "$project/settings.json" --out "$release/study"
npm run validate -- --study "$release/study/study.json" --measurements "$project/measurements.csv" --arm reflection --out "$release/validation"
npm run compare -- --scene "$release/import/scene.json" --settings "$project/settings.json" --override "$project/alternative.json" --out "$release/comparison"
```

Use a fresh import output directory on a rerun. A failed preflight writes `preflight.json` and exits nonzero before publishing `scene.json`. Successful preflight records SHA-256 hashes of the input files and IES conversion metadata.

`validate` also accepts `--scene scene.json [--settings settings.json]` in place of `--study`. It runs the model at the observed height and rejects a conflicting explicit receiver height. It exports `validation.json` and `residuals.csv`. Tune readings are counted and excluded from metrics. The command does not fit a model.

A comparison override sets a distinct `id` and may set a uniform `groundReflectance` across the background and explicit ground patches. The optional `fixtures` object is keyed by lamp ID. Each entry may set `dim` or replace measured optics with `iesFile` relative to the override file. `upwardFraction` applies to synthetic optics only. Outputs are `comparison.json` and `grid-diff.csv`, with alternative minus baseline deltas on identical grids. Optional `--convergence-report study.json` imports diagnostics from a matching baseline run exported with `--convergence`. Those diagnostics are separate from scenario deltas. Upward flux in lm is a simulated output, separate from ground validation.

Use **Load batch results** in **Paired Study** to view `study.json`, `validation.json`, or `comparison.json`.

## Methods and interpretation

- **Flat** preserves the lamps and surface materials without buildings and records both its direct and total channels. **3D occlusion only** uses the building solids and absorbs every surface hit. **3D with reflection** uses the same solids and traces multiple diffuse bounces. Built direct minus flat direct isolates occlusion. Built total minus built direct measures reflected addition, and built total minus flat total measures the net building effect under matched ground reflectance.
- Direct lux is evaluated with subcell samples and summed across lamps. Reflected lux is estimated from weighted paths crossing the receptor plane and averaged by receiver cell. Ground summaries use polygon–cell intersection areas; lux at partially vegetated cells is a cell-average approximation. Street-distance bands use cell centers. Refuges use four-neighbor cell connectivity and an approximate near-to-far span. Check sensitivity where narrow features or habitat boundaries matter. The full JSON includes an area-weighted exceedance curve, threshold transitions, distance bands, and signed, absolute and RMS model differences.
- Upward lumens are tallied where paths cross the fixed canopy plane inside the transport domain. Side exits, absorption, and energy left at the bounce limit are reported separately. The denominator is emitted lamp lumens. The angular file contains absolute flux and lumens per steradian by elevation above horizon and azimuth from +x. Per-azimuth reflected flux is the raw difference between the reflection and occlusion arms. Both arms launch identical paths, so it is nonnegative up to floating-point rounding. The reference output aggregates 0–15° and 60–90° elevation. For a 15° near-nadir cone, use the 75–90° elevation bin. Flux leaving the canopy is a source term for skyglow. Estimating sky brightness would require atmospheric transport.
- Settings include `cellM`, `receiverHeightM`, `subsamples`, `raysPerLamp`, `bounces`, `seed`, `thresholds` and `distanceBreaksM`. The JSON records inputs, solver version, and settings. Use independent seeds, more paths, finer receptors, additional bounces, and a larger verified buffer until the reported endpoints meet a study-specific tolerance. The convergence command expands the synthetic buffer automatically; extending a real scene requires a new verified geometry and lamp snapshot.

The solver currently models flat terrain and opaque extruded buildings with diffuse reflectance. It has no tree-canopy attenuation, wet or specular material model, spectral transport, or atmospheric scattering. Use a corresponding corridor, or quantify how these omissions affect the study before generalizing. The included demonstration has synthetic inputs. The default lux thresholds describe exposure and carry no species-specific interpretation. Validate with repeated held-out, calibrated ground readings at a fixed height and control for background lights, weather and lamp state. Independently measure directional escape if possible, or identify the canopy endpoint as field-unvalidated.

Measured candela grids launch paths in proportion to bin flux, with uniform solid-angle sampling inside each selected bin. These paths have equal lumen weights. The result reports launch-integration error separately from transport balance. Version 1 results remain viewable and predate the candela sampling correction.

The Moscow paper reports satellite-observed district-scale radiance and provides historical context for selecting habitat edges. Its district statistics require the original granules, processing settings, and analysis polygons to replay. Fixture-scale lux and sky brightness at an observer require separate evidence. [Original Moscow paper](Вильпан%20Марк.docx) · [Archived policy tools](legacy/README.md)
