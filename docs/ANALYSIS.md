# Night Atlas maths calculator

Open **More → Maths → Try the equations**. Choose **Try example**, then **Calculate**. Switch modes to reuse the same study. The example uses simulated measurements. Its default intervals, detector settings and design constraints illustrate the workflow. They carry no claim of field accuracy.

**Use map scene** copies the current lamps, saved geometry, observer, target and UTC instant. The first horizontal receiver is at the observer, even if the planner shows lux beneath a lamp. Map tiles and preview shadows do not supply surveyed geometry. A study stays separate until replaced. Export it before changing scenes or closing the page.

Use **Advanced study JSON** to edit the loaded snapshot. Choose **Apply edits**, then run. Download **Export study** for inputs only or **Export run** for a replayable result with those inputs. The raw numerical output includes additional diagnostics.

## Replay

Run from the repository root with Node 20 or later.

    node scripts/research/analysis.mjs demo transport > example.json
    node scripts/research/analysis.mjs example.json
    node scripts/research/analysis.mjs example.json field
    node scripts/research/analysis.mjs my-scene.json uncertainty

The five mode names are `transport`, `uncertainty`, `optimize`, `field` and `benchmark`. Inputs may be a planner export, study, or run. When changing a saved run by hand, extract the inner `study` object first. Replay checks SHA-256 of the serialized study and the reviewed model revision. Same-mode CLI replay also compares serialized results exactly. A different math library or browser can produce rounding differences. Examine numerical tolerances before interpreting a mismatch. Preserve original manufacturer and instrument files alongside the export. File hashes refer to the bytes at import.

## Light and geometry

Use metres in the local east, north, up frame of `scene.geometry.frame`. Specify `origin`, horizontal `receivers` and lamp positions `p` as triples. For `directions`, give azimuth clockwise from north and altitude above the horizon in degrees. Each direction may include a nonnegative `weight`. Below-horizon or obstructed directions have null radiance.

* Default light uses electrical watts times efficacy times dimming. An imported table replaces the nominal angular pattern and full flux. Dimming still applies. Verify rated input watts separately for power comparisons. Supported files are Type C LM-63 with TILT=NONE and [relative EULUMDAT](https://evo.support-en.dial.de/support/solutions/articles/9000074164-description-of-the-eulumdat-format) with one lamp set, zero photometric tilt and uniform C planes starting at 0°. C0 points east at zero yaw. Yaw rotates toward north. Positive tilt swings nadir toward the rotated C0 direction. Check the ratio of sampled to integrated flux for narrow beams.
* An imported shared CSV replaces lamp-specific weights. Supply one row per integer wavelength in ascending order from within 380–780 nm, with header `nm,weight,filter,qe`. The weight gives relative radiant energy **in the bin**. Multiply spectral densities by bin widths first. Filter throughput and quantum efficiency are fractions. Optional lamp `weights` and patch `spectralReflectance.values` must match the bins. The detector uses aperture `areaM2`, exposure `seconds`, cone half-angle `coneDeg` around the first direction and `rings`. Its signal omits noise and external backgrounds.
* Add extruded solids to `scene.terrain` using the building schema. For example, `{"id":"ridge","footprint":[[20,0],[30,0],[30,10],[20,10]],"baseM":0,"heightM":8,"heightProvenance":"measured","source":"example only"}`. Use a consistent datum. Missing solid heights stop the study. A footprint is opaque. Reflective surfaces require explicit rectangular patches with orthogonal unit vectors, area dimensions and diffuse reflectance.
* A foliage entry such as `{"min":[2,-1,0],"max":[6,1,10],"density":0.2,"k":0.6}` attenuates paths through that box. Density is leaf area per cubic metre. Change it between seasons. A cloud layer such as `{"base":500,"depth":200,"extinction":0.001}` belongs in `scene.atmosphere.clouds`. Extinction is per metre. The 555 nm molecular and aerosol vertical depths start at 60% and 40% of the map setting. Heights and the aerosol exponent can be edited.
* The model uses a point source and isotropic scattering. Primary sky rays stop at `grid.top` or `maxRange`. For higher orders, `airSteps` divides each side of a cube of side twice `radius`, starting at observer height. `patchSteps` divides each rectangular side. `orders` limits exchange. The power budget is a diagnostic of sampled transfers. Coarse cells, small source distances and strong scattering can give unreliable values. Refine spatial cells, path steps, sky rings, sectors and spectral bins separately. The current limit is 600 transport nodes. Receiver lux excludes diffuse sky light.

## Uncertainty and designs

Replace the illustrative `ranges` with documented bounds. Named groups are independent. Keys in one group share a single uniform percentile per draw. Use additive metre offsets for lamp `heightM` and observer `eastM`, `northM`, `upM`. Use multipliers for `efficacy`, `upward`, atmospheric `depth`, patch `reflectance` and `building` height. Nominal efficacy and upward fraction have no effect on a measured angular table. Describe the assumptions in `assumptions`.

The report summarizes valid first-receiver lux and first-direction radiance. Check rejected draws, bootstrap ranges and batch endpoints. Raise `samples` and change `seed` to test stability. Set `alternative` to a second complete scene with matching outputs for paired differences, alternative minus baseline. Use the same receiver, direction, time and band.

Each `designs` entry has a name and either one dimming factor per lamp in `factors` or a complete replacement array of `lamps`. Set `limits` to one [minimum, maximum] lux pair per receiver. Set `epsilon` to the allowed fraction of draws violating any bound. The selected design must pass the search sample and a separate audit. Only the best search candidate is audited. A failed audit leaves no selection. Reported watts assume linear dimming. The search covers only the supplied designs at the fixed study instant.

## Calibration and independent checks

Use the example's `measurement` and `observations` as a template. Supply instrument, calibration identifier, response, UTC, datum and units. Match these on every row. Use `lx` with response `CIE photopic, horizontal` or `W m^-2 sr^-1` with a documented radiance response and the same `band` as the scene. The analysis represents a single fixed scene and time. Split studies when conditions change. Verify spectral, spatial and timing equivalence independently.

* Use one summary per distinct independent session. Set `session`, `role` (calibration or evaluation), zero-based receiver or direction `index`, `measured`, positive standard uncertainty `sigma` and `quantity`. An `exclude` reason logs a skipped row.
* For `local`, supply the lamp contribution. For `total`, include `background` and `backgroundSource`. For `contrast`, supply exposure-weighted dimming vectors `a` and `b`, one fraction per lamp, and measure A minus B.
* Calibration fits nonnegative lamp flux multipliers. Optional `covariance` follows calibration row order. Otherwise the variance is sigma squared on the diagonal. A prior has `mean` and positive definite `covariance` in lamp order. Examine rank and singular values. A prior can determine an otherwise ambiguous result.
* Only evaluation sessions contribute to error metrics. Positive residuals indicate overprediction. For residual uncertainty, supply `modelSigma` and `crossCovariance` if known. Both default to zero. Coverage requires an independently constructed predictive `interval` pair and `intervalSource` per scored session. Include measurement noise and model discrepancy. Bootstrap summaries assume independent sessions.

Numerical checks accept optional `references` with `source`, `quantity` (lux or radiance), zero-based `index`, `value`, and nonnegative `absolute` and `relative` tolerances. Match geometry, response and units before comparison. Passing analytic checks does not establish accuracy on real observations.
