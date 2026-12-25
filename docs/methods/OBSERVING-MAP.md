# Observing map

The map starts with no lamps. A new lamp defaults to 120 W, 130 lm/W, 10 m mounting height and an upward fraction of 0.14. Replace these assumptions with local measurements when available.

The planner sums direct open-space horizontal illuminance at the observer. New scenes use local east and north offsets and the elevation difference between the lamp and the observer, including any saved observer height. Legacy paired comparisons retain the common ground point beneath the first baseline lamp. The separate street preview includes shadows and up to eight diffuse wall reflections. The point readout cannot establish area coverage or standards compliance.

### A direct reading for one lamp

Use a background-subtracted horizontal reading attributable to this lamp at full output. Enter lux, horizontal offset and vertical lamp-to-meter separation. The optional fixture field `directReference` stores these as `lux`, `radiusM` and `separationM`. The model assumes uniform lower-hemisphere intensity and infers candela from lux times squared distance divided by the incidence cosine. Downward lumens equal candela times 2π. Upward lumens keep the original nominal value. This changes reflected light and the effective upward fraction. Dimming scales both components. A single reading cannot characterize directional optics. Compare the prediction with a second reading at a different distance.

### Mounted lamps

New scenes record `skyModel` as `surface-glow/4-mounted`. Like version 3, they use observer-relative geometry and start the direct upward integral at the lamp-height crossing. The source distance at that crossing sets the logarithmic scale. The [numerical benchmark](../../web/benchmarks.json) compares with Simpson integration in metres. The lamp top shares the horizontal coordinates of its base in the local frame.

Version 4 places two Gauss samples in each pair of adjacent surface cells along each axis. The default 4 × 4 grid still evaluates 16 positions per rectangle. For an 8 m square under a 10 m lamp with 13,416 downward lumens and no extinction, independent angular integration gives 4.31808 W intercepted. Version 3 gives 4.36352 W (1.0525% error), and version 4 gives 4.31640 W (0.0387% error). The earlier integration methods remain available for saved scenes. These results concern one smooth synthetic case. Shadows and steep intensity changes may need finer sampling.

### Street and façade preview

The WebGL 2 layer tests the line from each lamp to the receiver against building footprints and heights. Direct illuminance equals luminous intensity times the incidence cosine divided by squared distance. Amber shows Lambertian wall luminance in cd/m², with half opacity at 0.32 cd/m². The renderer adds the wall’s direct and indirect luminous exitance before dividing by π. A change at lamp height can appear where the idealized downward beam meets the uniform upper hemisphere.

Blue dots show horizontal illuminance from all active lamps. **Total** and **Direct** use a logarithmic scale up to 100 lx. **Reflected** includes orders one through eight and spans 0 to 10 lx. **2+ bounces** isolates orders two through eight on a 0 to 1 lx scale. The inspector gives the selected lamp’s disk mean, including shadows and building footprints. It does not identify road boundaries. Moving the lamp updates direct lighting immediately. A worker computes reflections per lumen. Dimming scales the cached fields. Older WebGL contexts retain the sampled ground overlay when supported.

The solver projects building shadows and blocked sky onto 384 bearings. It traces eight equal-flux samples per blocked interval in each hemisphere. At the first exterior wall, it allocates reflected light to 64 upward and 64 downward directions. Each packet can strike another building before reaching ground or escaping, even if its initial direction points outside the disk. At each subsequent exterior wall it loses the absorbed fraction and continues in one cosine-weighted direction. Fixed samples keep the result repeatable. Wall reflectance defaults to 0.4. The preview assumes flat terrain and solid exterior rings. It omits specular, roof and ground reflections and atmospheric losses. Saved geometry takes priority over approximate map tiles. Transport includes buildings within the larger of 85 m and 1.6 times the disk radius. More distant buildings still contribute to sky obstruction.

For each reflection order, the solver records lumens reaching the disk. Each ground cell receives those lumens divided by its area. Wall grids store exitance from later reflections, targeting 2 m cells up to 64 columns and 48 rows. The budget tracks first-hit absorption, later absorption, ground flux inside and outside the disk, upward escape and surviving flux at the cutoff. Surviving flux bounds any further contribution to the disk for the sampled paths.

In a synthetic 10 m wide street with two 20 m walls, the default lamp at the centre gives 2.201 lx direct and 0.265 lx from the first reflection averaged over a 31.75 m radius. Later reflections add 0.067 lx for a total of 2.533 lx. A separate [parallel-wall test](../../tests/model/test_interreflections.mjs) compares all eight orders against an independent view-factor integral for an isotropic downward source. Each order agrees within 2% in that test.

A deterministic regression uses a 10 m lamp (120 W, 130 lm/W, full output, upward fraction 0.14), a 30 m high wall at 5 m with ρ = 0.4, and a 3 m ground disk. The preview yields 67.91 reflected lm against 67.13 lm from independent area integration (4% test tolerance). Truncating the wall at lamp height gives 64.26 lm against 63.51 lm. Combined lumen budgets close within 1e-8 lm in the single-wall tests. The sampling uses no random seed. These checks characterize numerical behavior for those scenes. Field accuracy remains unverified.

Legacy paired version 2 projects retain stable lamp IDs and positions, rated power and efficacy, a per-lamp output fraction and switch, and configuration-wide dimming. Effective lumens equal watts × lm/W × lamp fraction × configuration fraction while switched on, and zero otherwise. All calculations use that output once. A configured off lamp retains its specifications. With a supported pointing, an all-off configuration returns zero. An empty fixture list has unavailable sky radiance. The signed change is alternative minus baseline. Relative changes require a positive baseline.

Select a lamp to see its horizontal distance from the observer, direct illuminance and sky radiance toward the target. Each lamp’s sky contribution includes its upward emission and any modeled surface reflections scattered into the sightline. Each share divides that contribution by the sum from all lamps. Shares exclude natural and regional backgrounds and are omitted when the sum is zero or unavailable. Single-scene results store these values by lamp ID in `contributions`, with `skyFraction` expressed as a fraction of one.

The public map exports one fixture list and one all-lamps output fraction in a night-atlas-scene file. Importing an older paired project selects its saved active state. The CLI can replay either format. Export records the selected UTC instant, model versions, numerical settings, units and configuration provenance. Reload validates the inputs and recomputes. Version 1 imports assign full per-lamp output and preserve the configuration factor. Camera background observations and session identifiers occupy separate fields.

Place an observer on the map, or enter coordinates with the keyboard. Choose a catalogue object or planet and a UTC date. The slider covers noon on that date through noon on the next. The sky plot looks upward: north at top, east at left. Only bodies above the geometric horizon appear. The timeline samples every ten minutes and linearly interpolates the Sun and Moon altitude thresholds. Shaded boundaries are approximate.

Planets use automatic positions and magnitudes by default. Enter apparent magnitude, topocentric right ascension in decimal hours (0 ≤ RA < 24), or declination in degrees (−90 to +90) for the equator of date. Each manual value stays fixed as time changes. Clear an input to restore its automatic value or use **Reset to auto** to clear all three. Scene files store the selected planet’s manual entries in `observing.planetOverride` as `magnitude`, `raHours` and `decDeg`.

Astronomy Engine rotates approximate J2000 catalog directions to the equator of date, then computes horizon coordinates. Proper motion, stellar parallax and refraction are omitted. Sun and Moon use topocentric ephemerides. Observer elevation defaults to sea level. Airmass uses Kasten–Young (1989); transmission is exp(-opticalDepth * airmass), shown at or above 10 degrees. This is atmospheric target attenuation, not a visibility probability.

### Visual forecast

The planner uses the [Krisciunas and Schaefer lunar scattering model](https://articles.adsabs.harvard.edu/pdf/1991PASP..103.1033K#page=6) during astronomical night. It adds moonlight, configured lamps and any separate regional artificial background in linear units against an assumed 21.7 mag/arcsec² sky. The estimate excludes twilight, targets below 10°, and separations below 10° from a risen Moon. A saved opaque façade blocks the target even when only foreground scatter reaches the observer.

Polaris and planets use an ideal stellar limit with a provisional ±0.5 mag margin. For Messier objects the planner shows catalogue photometry only. See [equations 92–94](../maths/REFERENCE.md#moonlight-in-the-planner) for assumptions. The exported scene stores this estimate in `results.forecast`. The separate research comparison remains moonless.

## Directional light pollution

The historical reference (directional-glow/1) gives each lamp uniform upward intensity I = wattage * efficacy * upwardFraction * dim / (2π * 683) W/sr, under the explicit delta-line 555 nm assumption. Sources are approximated at ground level. For viewing unit vector v, scattering points lie at s*v, with source distance r and incoming direction d. The integral is:

L = ∫ I/r² * β * p(-d·v) * exp[-β(r+s)] ds

β = opticalDepth / 8000 m. Integration ends at an 8 km altitude. The normalized phase function is 0.7 Rayleigh + 0.3 Henyey–Greenstein with g=0.6. Two-node Gauss quadrature in log(1+s) uses 256 subdivisions. All scattering is conservative. Local equirectangular distances use the observer latitude; sources have no distance eligibility restriction and viewing elevations must be at least 10 degrees. Lamp sky radiance is the app’s modeled light-pollution measure; ground illuminance remains a separate local lighting quantity.

### Surface transport (surface-glow/1)

The public example supplies two assumed finite rectangles. They keep their geographic positions as the observer, camera and lamps move. Other ground and walls have zero modeled reflection. The ground-lux tile preview has independent geometry. Survey a new site and supply its rectangles in the installation JSON before interpreting its reflection estimate. An absent surfaces field preserves the historical direct-only calculation for older projects. An empty array explicitly models open space without reflectors. The replay includes individual paths, their total and the historical ground-level reference. To isolate reflection, compare the total to its direct component at the same mounting height and with identical opaque walls.

Coordinates are local east, north and up in metres. The observer is at the origin. Azimuth and bearing are clockwise from true north and elevation is above the horizon. Each surface has a geographic centre (lon, lat), widthM, lengthM, bearingDeg, reflectance at 555 nm and a source description. Ground is horizontal at z=0, with length along its bearing. A façade extends from z=0 to lengthM and its outward normal points along the bearing. Supply finite, disjoint surface interiors and resolve small distances to lamps with suitably sized rectangles. Each rectangle blocks light from either side and reflects from its front only. Straight segment intersection tests cover lamp to cell, emitter to scatterer, and scatterer to observer. Unrepresented objects, terrain and interreflection are omitted.

Lamp radiant power Q = P η d / 683 W. Upper hemisphere intensity is Q u / (2π) W/sr. Lower hemisphere intensity is Q(1−u)(n+1)cosⁿθ/(2π), where n=1.7 and θ is measured from nadir. Both profiles integrate to their allocated power. CCT is descriptive. For each of 4 × 4 equal-area cell midpoints on a rectangle, let l point from lamp to cell, R be their separation, and N the unit surface normal. The incident power is F = I(l) max(0,−N·l) A exp(−βR)/R² W for a visible segment. The cell absorbs (1−ρ)F and emits ρF with Lambertian intensity J(ω) = ρF max(0,N·ω)/π W/sr. Integrate each cell as a point emitter using the same scattering integral as the direct term above. The upper-slab or first opaque sightline intersection sets the upper integration limit. Conserve units by summing the three resulting radiances in W m⁻² sr⁻¹. Escaping light outside the finite patches remains unmodeled for reflection. Large, close, overlapping or poorly resolved patches can give inaccurate intercepted power. The calculation withholds a result when the sampled intercepted power exceeds a lamp’s total emission.

### Worked synthetic scene

Replay from the repository root with `npm run replay -- docs/examples/synthetic-reflection.json`. All inputs are assumed. At 2026-12-06 01:00 UTC, the site at 55.862° N, 37.765° E looks toward Polaris at altitude 55.95626°, azimuth 358.90168°. One 120 W, 130 lm/W lamp at 37.775° E, 55.862° N stands 10 m above an 8 m square of pavement. Shielding sets u=0 and baseline output is 100%. At τ=0.05, 15,600 lm correspond to 22.84041 W downward. The 16 cells intercept 5.07353 W and reflect 1.01471 W for ρ=0.20. The direct and façade terms are zero. Scattering the ground term gives 1.77666 × 10⁻¹⁰ W m⁻² sr⁻¹. Switching the lamp off gives zero and a signed change of −1.77666 × 10⁻¹⁰ W m⁻² sr⁻¹.

The intercepted power differs by 1.046% from independent angular integration over the square without short-path extinction (tolerance 1.1%). Reflected power matches ρ times intercepted power within 10⁻¹² W. Refining 4 × 4 to 16 × 16 cells changes the radiance by 0.987% relative to the finer result (tolerance 1.1%). Refining 256 to 1,024 sightline intervals gives relative deviation 2.51 × 10⁻¹¹ (tolerance 10⁻⁵). No random seed applies. These scene-specific checks measure discretization effects. Measured lamp spectra, surface properties and atmospheric observations are still needed for physical accuracy.

### Historical satellite classes

The [historical Moscow study](SCIENTIFIC_CORRECTIONS.md#historical-moscow-report) attributes its four thresholds to Falchi et al. (2016). The report itself is the source for these intervals. In nW cm⁻² sr⁻¹ the printed classes are Low (Низкий) <5, Medium (Средний) 5–15, High (Высокий) 15–50, and Extreme (Экстремальный) >50. The report includes 15 twice. Night Atlas assigns exactly 15 to High and exactly 50 to High. The existing field overlay accepts GeoJSON footprints with properties `{"sensor":"VIIRS DNB","units":"nW cm⁻² sr⁻¹","valid":true,"radiance":15}`. Apply product quality flags, scale and offset before export and save product, date and processing provenance. Missing, masked and negative values in declared VIIRS data are gray. A valid zero is Low. Rendered Black Marble pixels retain their native colors. The satellite classes describe upward radiance at the satellite. The lamp estimate describes an observer’s target sightline.

## Planning preferences

Planning score v1 gives one point each for Sun altitude ≤ −18°, target transmission ≥ 0.80 and either Moon altitude < 0° or target–Moon separation ≥ 60°. At or below the geometric horizon the target is below the horizon. Between 0° and 10° the transmission model is unavailable. Both cases withhold the aggregate. Lamp output is independent of the score.

## Independent field evaluation

The [field protocol](../field/README.md) uses opt-in `surface-glow/2-field` and
`field-comparison/2`. Legacy public predictions above remain available. The field
kernel uses actual observer height, the corresponding slab-top distance and all
saved rectangle blockers. Optional lamp ground elevations survive serialization.
The beam is a declared fixed horizontal instrument direction. Time-weighted
B–A–B/A–B–A contrasts propagate within-contrast covariance; primary summaries
weight independent sessions equally. Neither field accuracy nor broadband spectral
compatibility follows from these corrections. The separate `directHorizontalLuxAt`
helper uses actual lamp minus receiver height. The planner reports direct
horizontal illuminance at the observer.

## Verification

Run `npm test` on Node 20+. The deterministic v1 compatibility fixture covers two lamps, both configurations, a Polaris sightline and a UTC date rollover. Relative endpoint tolerance is 1e−12 and geometry tolerance is 1e−9°. Nine sky quadrature cases span source distances 100, 1,250 and 30,000 m and elevation/azimuth pairs (10°, 0°), (45°, 90°), (90°, 180°); additional cases confirm near and distant sources are accepted. Relative agreement between 256 and 1,024 subdivisions must be within 0.5%. There is no random seed. Other groups cover the analytic ground law, the facade test described above, source additivity, output and scattering limits, score boundaries, schema migration, configuration isolation, independent backgrounds and synthetic field eligibility. These cases characterize numerical behavior. Physical-model uncertainty and field accuracy remain unassessed.
