# Night Atlas: Field Validation of Predicted Sky-Radiance Changes at Troparyovo

> Current observational research: [Troparyovo station case study](../2026-12-10-station-study/research.md). The document below is the earlier prospective controlled-installation protocol; its evidence inventory describes the earlier audit, not the current supplied station record.

**Prospective, conditional protocol · revised 9 December 2026.** No independent radiance or illuminance error estimate is available from the supplied records. The experiment may proceed only after the feasibility gates below are passed. The [audit](../2026-12-09-field-validation/AUDIT.md) identifies inspected artifacts, changes and unresolved evidence. The earlier manuscript is preserved in [prior-manuscript.md](../2026-12-09-field-validation/prior-manuscript.md).

## 1. Aim and scope

The primary estimand is the change in the contribution of specified changed lamps to directional sky radiance, averaged over a characterized instrument response and exposure interval, under the tested conditions at Troparyovo. The main outcome is the equal-session mean absolute prediction error in W m⁻² sr⁻¹; signed bias is reported alongside it. The proposed study evaluates the complete field prediction workflow using independently recorded inputs, including uncertain output and assumed emission profiles. It does not isolate transport physics unless a separately declared experiment accurately characterizes those inputs.

Four claims remain distinct:

| Question | Evidence required | Status here |
| --- | --- | --- |
| Accuracy of lighting-induced sky changes | Compatible calibrated measurements of documented physical A/B states | Conditional primary endpoint |
| Accuracy of absolute total sky brightness | Predictions and independent measurements including natural, lunar, twilight and other artificial components in the same observable | Outside this study |
| Ground-illuminance accuracy | Calibrated lux at matched position, receiver height and orientation, with compatible path contributions | Separate conditional endpoint |
| Practical visual observing usefulness | A separate visibility design, or clearly labeled supporting telescope/binocular notes | Supporting observations only |

No result for one row establishes another. In particular, total measured sky brightness is not the local-lamp model's absolute prediction.

## 2. Existing evidence and study feasibility

Troparyovo, the notation “11.29,” a 150 mm telescope aperture and unspecified binoculars occur in the earlier draft. They are inherited study details, not independently verified equipment records. The year, exact observing location, times, instrument models and actual observation logs are unavailable. Do not resolve “11.29” to a year or timezone without confirmation.

The inspected repository contains hypothetical lamp scenes, synthetic measurement demonstrations, numerical regression outputs and blank field collection forms. No usable independent Troparyovo radiance/lux readings, raw camera exposures, calibration certificates, measured source spectra or lamp-operation logs were found. The historical Moscow report is not a Troparyovo measurement dataset; its district results remain withdrawn. The workbook's instrument and reading forms are blank. A filename containing “measurement” does not make its synthetic contents empirical data.

Physical baseline B and alternative A have not been demonstrated. Before collection, obtain a documented means of switching/dimming authorized lamps, or independently verified operating changes with an adequate attribution design. Software dimming alone does not produce a field intervention. If public lamps cannot be controlled or their states established, use an authorized characterized source, change the study site/title, or stop this endpoint. Do not assume control of public lighting.

### Decision gate

Proceed to a **pilot**, not independent evaluation, only when all of the following are documented: actual site and sensor geometry; obtainable A/B states and logs; compatible source spectrum; calibrated detector response and raw-data retention; a preliminary practical tolerance and uncertainty budget. A calibrated camera or directional photometer is acceptable if its observable is reproducibly predicted. A spectroradiometer is one option, not a prerequisite.

Proceed from pilot to evaluation only if the pilot establishes resolvable lamp-induced changes at the intended scale, manageable drift and pointing uncertainty, numerical convergence, and an achievable precision for the planned sessions. If only compatible lux is feasible, replace the title with **“Night Atlas: Field Validation of Direct Horizontal Illuminance at Troparyovo”**, change the aim, units and success criterion, and make no sky-radiance claim. If neither endpoint is compatible, the available observations cannot estimate prediction error.

## 3. Physical model and observable

### 3.1 Versions, geometry and limits

The reviewed base commit is `6c04028b59e646e4fc8b04194ecf1574e4aae63f`, package 2.7.0, with substantial pre-existing uncommitted/untracked work. Commit identity alone is insufficient: the audit bundle supplies before/after SHA-256 manifests. This revision adds opt-in `surface-glow/2-field` and analysis `field-comparison/2`; the public `surface-glow/1` and historical `directional-glow/1` remain available. Do not silently relabel a new field prediction as a public legacy prediction.

Use east, north and up coordinates; altitude is degrees above the horizon, azimuth degrees clockwise from true north. Each lamp has a physical emitting-centre height above a declared ground datum. The field version places lamps and rectangles relative to the actual instrument height and stops integration at the 8 km slab top in that datum. Ground rectangles remain at z=0 and vertical façades extend upward from z=0; sloping or elevated reflecting surfaces require a different representation. Shared buildings are opaque extrusions; they do not automatically become reflectors. Only declared rectangles reflect. Unsaved geometry, terrain and additional bounces are omitted.

The CLI evaluates a fixed, recorded horizontal beam; it does not track a celestial object during an exposure. The entire cone must lie at altitude ≥10°. The public target/UTC geometry is context, not a substitute for measured pointing. The public exporter retains its ten-minute time grid; actual exposure times are stored separately and used for bracket weights. A steady fixed beam has a constant modeled time average, so a target-grid time offset does not itself require rejecting it. Tracking, variable output or changing atmosphere requires a time-dependent forward calculation, currently unavailable in this CLI.

### 3.2 Photometry and spectral compatibility

For an enabled lamp, effective luminous flux is

\[
\Phi_v=P\eta d_{lamp}d_{configuration}\quad[\mathrm{lm}],
\]

where electrical power P is in W and efficacy η is in lm W⁻¹. Each factor is applied once; a disabled lamp has zero output. Rated wattage × efficacy is an uncertain model input unless measured at the operating state.

The general photopic relation is

\[
\Phi_v=683\int V(\lambda)\Phi_{e,\lambda}\,d\lambda.
\]

With wavelength in nm, spectral radiant flux Φₑ,λ has units W nm⁻¹ and V is dimensionless. Only a delta source at 555 nm, where V=1, gives Q=Φᵥ/683 W. Dividing total broadband lumens by 683 does **not** give actual broadband radiant power. A narrow detector filter does not put all source power inside its passband; CCT does not specify a spectrum.

**Route A, conditional primary route:** retain the monochromatic model and independently characterize the source in both states. Establish that the lamp's photopic output outside the characterized 555 nm line and the associated transport/response mismatch produce an error below the allocated spectral budget, which must be smaller than the practical tolerance. The current model assigns all lumens to the line. If only a fraction f of photopic flux is in that line, its actual power is fΦᵥ/683, not Φᵥ/683. Do not feed total broadband output into the line model. Bound finite line-width effects on V, reflectance, extinction and detector response. The pilot must justify those bounds with measurements or defensible source characterization; this gate is not presently passed.

A calibrated line-sensitive camera/photometer can supply line-integrated radiance after documented response calibration, dark/offset correction, linearity checks and any continuum subtraction. Preserve raw signal and propagated continuum-subtraction uncertainty. Do not subtract the model's own prediction from observations to establish compatibility. A noisy calibrated estimate can be negative; retain it and its uncertainty.

**Route B, proposed if A fails:** implement and validate wavelength-dependent source emission, atmospheric extinction and scattering, reflection, and detector response. Existing `building-light-transport/1` is a separate experimental API: it accepts radiant bin fractions, V, spectral optical depth, single-scattering albedo, filter transmission and spectral reflectance. Its bin-power formula Qₖ=Φᵥfₖ/(683ΣfⱼVⱼ) is dimensionally correct for bin-integrated fractions. It still fixes the phase mixture with wavelength, has restricted source distances/heights, lacks the field exposure adapter and does not establish broadband empirical compatibility. It is not a completed Route B. A future version needs wavelength-dependent phase parameters (or independently justified bounds on fixing them), response calibration including detector quantum efficiency where relevant, spectral resolution convergence, geometry consistency and an exposure adapter. Changing only lumens-to-watts is insufficient. Preserve the monochromatic version and use a separate model/versioned scene envelope for any extension.

The general predicted measurement is

\[
P={1\over T}\int_{t_0}^{t_1}\int_\Omega w(\omega,t)\int R(\lambda)L_\lambda(\omega,t)\,d\lambda\,d\Omega\,dt,
\quad \int_\Omega w\,d\Omega=1.
\]

For dimensionless energy response R and normalized angular weight w (sr⁻¹), P is W m⁻² sr⁻¹. An electron-count observable instead needs collecting area, throughput, quantum efficiency and λ/(hc); it must be declared in electrons or rate, not mislabeled radiance. Do not convert SQM magnitudes using an assumed zero point. The current CLI only accepts calibration to the 555 nm line with a uniform circular response. It averages equal-solid-angle midpoint samples (default 4 rings ×16 sectors); response departures require bounded mismatch or a new adapter. Exposure duration T and timestamps are actual readings, not nominal app time.

### 3.3 Emission, reflection and scattering

For radiant power Q, upward fraction u, nadir angle θ and n=1.7,

\[
I_\uparrow={Qu\over2\pi},\qquad I_\downarrow={Q(1-u)(n+1)\over2\pi}\cos^n\theta.
\]

Integrating I dΩ gives Qu and Q(1−u): the downward integral uses ∫₀¹ μⁿdμ=1/(n+1). These synthetic angular profiles are not measured fixture photometry.

A cell of area A at lamp distance R receives and reflects

\[
F=I(\hat\ell)\max(0,-N\cdot\hat\ell){A\over R^2}e^{-\beta R},\qquad
J(\hat\omega)={\rho F\over\pi}\max(0,N\cdot\hat\omega).
\]

Here ℓ points lamp-to-cell, N is the front normal, F is W and J is W sr⁻¹. Since the hemispheric cosine integral is π, reflected power is ρF. Absorption is (1−ρ)F. Saved rectangles block both faces and reflect their front only. Summed midpoint interception above lamp power is rejected, but passing that bound alone does not prove resolved or nonoverlapping geometry.

With β=τ/8000 m⁻¹ and unit view vector v,

\[
L=\int_0^{s_{max}}{I_e(\hat d)\over r^2}\,\beta p(-\hat d\cdot v)\,
 e^{-\beta(r+s)}\,V_{path}\,ds.
\]

The emitter-to-scatterer vector is d, distance r, and light scatters toward the observer along −v. `V_path` is a binary visibility factor, unrelated to the photopic V(λ). I/r² is incident irradiance; β ds is dimensionless; normalized p is sr⁻¹, yielding W m⁻² sr⁻¹. The phase function is

\[
p(\mu)=0.7{3(1+\mu^2)\over16\pi}+0.3{1-g^2\over4\pi(1+g^2-2g\mu)^{3/2}},\quad g=0.6.
\]

Each component integrates to one over 4π. The 70/30 mixture, g, homogeneous 8 km slab and conservative scattering (no separate absorption) are model assumptions, not measured Troparyovo values or literature-validated constants. The public presets τ=0.05/0.10 remain workflow inputs; mismatch with actual atmospheric conditions is part of workflow error. The field CLI requires matching preset metadata and cannot infer atmospheric properties from the residual.

The output sums direct **upward** lamp emission scattered once and single ground/façade reflections scattered once. It omits downward lamp light scattering below the emitter, multiple scattering, interreflection, unsaved regional sources and natural/lunar/twilight sky. Compare the inclusive sum with its own blocked direct component at identical lamp heights, surfaces and averaging. The ground-level historical reference is unsuitable for isolating reflection.

### 3.4 Numerical eligibility

Two-node Gaussian quadrature uses uniform intervals in log(1+s/s₀), s₀=1 m, with its Jacobian; the default is 256 intervals. Surfaces default to 4×4 equal-area cells. The [convergence command](../../field/README.md) varies line-of-sight, surface and angular resolutions independently at ×2 and ×4, plus a joint ×2 run. Compare both state values and the signed contrast, for direct and inclusive predictions; cancellation can hide state-level error.

Before evaluation choose an absolute numerical budget b_num ≤0.1 min(u_design, ε), where u_design is the pilot's design standard uncertainty for a contrast and ε is the chosen MAE tolerance. This 10% allocation is a protocol choice, not a universal accuracy constant. Require successive refinement changes to remain below b_num without an unresolved trend, including state values, contrasts and pointing perturbations. If they fail, refine further within supported limits, subdivide actual geometry into resolved disjoint patches, or declare the geometry unresolved. Preserve every attempted result. Settings are frozen for evaluation.

Inspect emitter-to-beam and lamp-to-surface distances relative to fixture size and cell size. Exclude beams containing directly visible lamps from this sky-only experiment. Point-source/point-cell singularities, occlusion edges, overlapping patches and finite lamp size require explicit geometric review; close agreement of two quadratures can miss a narrow peak. There is no general source-distance eligibility cutoff in the public or new field kernel. The experimental spectral API separately restricts horizontal distances to 100–30,000 m; do not confuse its domain with the public model. Synthetic convergence is mathematical evidence only.

## 4. Pilot and independent evaluation

### 4.1 Pilot procedure

1. Confirm coordinates, date/year, vertical datum and safe access; survey changed lamps and relevant reflectors/blockers. Record input provenance and uncertainty. Establish both physical states and actual output/settling behavior from logs or independent monitoring. Decide which lamps belong to the changed-source estimand.
2. Characterize the available detector, spectrum and angular response. Check calibration traceability, wavelength/line response, linearity, saturation, dark/flat behavior, stray light, repeatability, timing and pointing. Specify raw-to-calibrated processing before evaluation. A certificate's expanded uncertainty is not a standard uncertainty until its coverage factor and definition are established.
3. Measure repeated no-change intervals and controlled transitions at trial exposure durations and settling times. Test for saturation, instability, signal size, drift curvature and movement. Use trial B–A–B and A–B–A sequences; choose durations and pauses from these observations rather than an invented fixed schedule. The pilot must show that measurement and background uncertainty permit discrimination at ε, not merely a visually detectable change.
4. Observe an optional simultaneous control direction and record its own predicted lamp response. A control can contain changed-lamp light and need not track the target background. Use it diagnostically unless a prespecified, pilot-supported transfer rule predicts both its signal and covariance. Do not automatically subtract control changes.
5. Run numerical refinement and input sensitivity. Bound plausible perturbations in pointing/height, lamp output and dimming, upward fraction, emission shape, reflectance, optical depth, occlusion and surface extent. Derive ranges/correlations from survey, calibration or repeated records. Where no probability model is defensible, report bounded scenarios, not arbitrary uniform/normal distributions. Hold shared calibration and geometry perturbations common across A/B; vary state-specific terms separately. Emission-shape and phase/vertical-atmosphere sensitivity are structural alternatives requiring an explicitly versioned research calculation; the CLI does not expose or estimate them.
6. Freeze the eligibility rule, nominal prediction settings, raw processing, intended applicability range, numerical/spectral/background budgets, ε, planned precision and session design. Keep all pilot/tuning sessions separate from independent evaluation. Failure to find a workable design is a pilot outcome, not an accuracy result.

### 4.2 Brackets and eligibility

For a simple pair, ΔPᵢ=P_A,i−P_B,i and ΔYᵢ=Y_A,i−Y_B,i. For a chronological B₁–A₂–B₃ bracket, use exposure midpoints t₁<t₂<t₃ and w=(t₃−t₂)/(t₃−t₁):

\[
\Delta Y=Y_2-wY_1-(1-w)Y_3,\qquad
\Delta P=P_2-wP_1-(1-w)P_3.
\]

A–B–A uses weights (w,−1,1−w), retaining alternative-minus-baseline sign. Predict each exposure using its actual state and the same weights. For steady identical baseline states P_B is constant; interpolation still matters for observed background. This removes a linear common background drift, not curvature or an unrelated contemporaneous step. Finite constant exposures of a linear drift are represented by their midpoints. Unequal durations are allowed if calibration reports time means and the pilot supports this approximation.

Alternate bracket order according to a schedule frozen in the pilot. Use nonoverlapping exposures and documented settling periods. Independent weather/operating/pointing diagnostics determine eligibility: valid states, no saturation, instrument consistency, supported geometry, and drift bounds determined in the pilot. Do not exclude evaluation data because ΔY is small, negative, uncertain, has large residuals or disagrees with a model. Report every attempted contrast, exclusion reason and missing record. If the pilot-selected design later produces an unresolvable signal, retain the observation and report an inconclusive outcome. The software checks declarations and references; it cannot authenticate field evidence or police undisclosed omissions.

### 4.3 Session scope and sample size

A session is an independent acquisition episode/night under the declared sampling design; repeated exposures or brackets are nested replicates. Distinct labels for one night do not create independence. Multiple sessions at one site do not establish between-site generality. Avoid reusing an exposure across brackets; if unavoidable, retain its ID and joint covariance in downstream analysis.

Use pilot session-to-session variability of signed and absolute errors to choose the number of evaluation sessions for a prespecified precision in bias and MAE. Plan by simulation or session-level variance estimates using the intended allocation of conditions and within-session repeats. With enough representative pilot sessions, a provisional precision calculation is J≈(q s_session/h)² for desired interval half-width h, refined for the actual small-sample distribution and MAE skewness. It is not a universal minimum. Account separately for systematic calibration floors, weather attrition and site scope. If pilot sessions cannot estimate variability credibly, collect further pilot sessions or restrict the eventual result to descriptive evidence; do not announce an inferential sample size.

## 5. Analysis and uncertainty

Define eᵢ=ΔPᵢ−ΔYᵢ. For J independent sessions and nⱼ eligible contrasts per session, the primary bias and MAE are

\[
\mathrm{bias}={1\over J}\sum_j{1\over n_j}\sum_i e_{ij},\qquad
\mathrm{MAE}={1\over J}\sum_j{1\over n_j}\sum_i|e_{ij}|.
\]

Equal session weight prevents a heavily repeated night dominating the study. Within each session contrasts have equal weight. Freeze condition allocation so that this estimand has an interpretable scope. Pair-weighted summaries remain descriptive secondary output. Do not inverse-uncertainty-weight after seeing results. Report lux and radiance separately in their own units. Retain negative changes; avoid percentage errors near zero. Low bias can conceal cancellation and is not evidence of low MAE.

Use **standard uncertainty** for uncertainty expressed as one standard deviation. Repeatability is one component; the standard error of a mean describes estimation variability and is not the instrument's complete uncertainty. For paired readings,

\[
u_\Delta^2=u_A^2+u_B^2-2r u_Au_B.
\]

For weights a and covariance C, u²=aᵀCa. The CLI validates a symmetric positive-semidefinite correlation matrix and computes this propagation for brackets. Include common calibration, zero offset, continuum subtraction, drift and alignment according to their actual dependence. A shared additive offset cancels for weights summing to zero; a shared multiplicative calibration error generally does not cancel from a nonzero difference. Preserve correlations between brackets and across sessions, not only within one bracket.

Report four separate contributions: measurement uncertainty; uncertain prediction inputs; numerical approximation error; structural discrepancy from omitted/misrepresented physics. The observed residual combines them and does not identify a unique cause. Report the nominal workflow residual as the primary result; sensitivity calculations do not tune away it. Do not subtract measurement uncertainty from MAE.

Before evaluation choose ε in endpoint units and state that it applies to the **equal-session MAE**, not every individual observation. Report all individual errors regardless. A success claim requires a justified upper uncertainty bound for this MAE below ε; a lower bound above ε indicates failure, and overlap or insufficient information is inconclusive. The target population, coverage and interval construction must be frozen. This protocol does not assign a numerical ε without the intended use and instrument capability.

When enough independent representative sessions support inference, resample entire sessions (including both model errors together) and propagate documented calibration parameters jointly across all affected sessions. Use a separate joint uncertainty propagation for measurement calibration and input sensitivity, preserving shared errors, and explain how it combines with sampling variability. Recompute absolute errors in each replicate; session resampling alone misses systematic calibration. Record algorithm, seed, replication count and sensitivity to individual sessions. Do not assign probability distributions without calibration evidence. If only bounded systematic errors are defensible, report a bounded sensitivity envelope alongside sampling intervals, not an invented 95% interval. With insufficient sessions report descriptive bias, MAE, session values and uncertainty limits; the CLI intentionally returns no confidence interval.

For the reflection comparison use exactly the same eligible observations, geometry and response:

\[
d_i=|e_{direct,i}|-|e_{reflection,i}|.
\]

Average within sessions and then across sessions. Positive mean d indicates lower predictive error for the inclusive model. Quantify uncertainty using paired session resampling and the same joint systematic propagation when justified. Improvement does not uniquely demonstrate reflection as its physical cause.

## 6. Separate ground and visual observations

The public ground result is direct open-space horizontal illuminance at the first lamp's ground position (first **baseline** lamp for paired replay), not the observing-site sensor. It ignores obstruction, reflection and atmospheric path loss. The map preview has independent building geometry and an optional diffuse bounce with assumed ρ=0.4; it is not the same endpoint.

For a horizontal receiver and vertically oriented cosine-power source,

\[
E_h={\Phi_v(1-u)(n+1)\over2\pi}\,{(H/R)^{n+1}\over R^2},\quad
H=z_{lamp}-z_{receiver}>0,\quad R^2=r_{horizontal}^2+H^2.
\]

E is lux; emitter and receiver heights use the same datum. The new `direct-ground/2-field` `directHorizontalLuxAt` helper evaluates this geometry without the preview's minimum-height clamp. Sum lamp contributions with each effective output applied once. For the public tile, H equals mounting height only because its receiver is at ground level. An instrument's sensitive surface above ground requires the actual separation; a nominally “ground” reading is not at z=0.

If testing the tile itself, match its actual location and z=0 geometry to a justified uncertainty tolerance. If testing the helper at a different physical sensor height/location, label it as a separate direct-ground model calculation, not a measurement of the tile. Use lamp ON/OFF bracketing to remove stable ambient illumination, but recognize that lamp reflections also change with lamp state. Either select geometry in which these are independently bounded below the budget, physically isolate direct light without altering it, or validate an independently specified reflection-inclusive prediction. Do not subtract modeled reflection from measured total light to validate that same reflection model. The existing experimental transport API supports explicit receiver height/orientation and one bounce, but using it changes the endpoint and requires its own freeze and convergence checks. The field radiance CLI does not process lux.

Keep telescope/binocular observations in a short supporting log: observation ID, UTC, equipment/magnification, target, adaptation, direct/averted vision, detection/detail and conditions. These records may motivate a separate visibility study; they are not radiance measurements, calibration data or validation of planning scores.

## 7. Reproducibility and executable procedure

Follow [docs/field/README.md](../../field/README.md) for the versioned input, freeze and evaluation commands. Archive the exact paired scenario, actual exposure metadata, state/survey/calibration/raw-processing evidence, uncertainty budget and pilot-frozen protocol. The public app exports a single scene; a paired installation must be assembled and validated explicitly for the CLI. Do not assume a single-scene export already contains both physical states.

Freeze predictions and metadata before unblinding independent readings, after exposure metadata are known. Use an externally timestamped archive and source checksums: local hashes alone do not prove blinding. If actual acquisition differs, document a prospective amendment and refreeze while readings remain blinded, or classify the affected observation under the frozen eligibility rule. Preserve the original. The CLI rejects changed frozen metadata and removed frozen inventory; it retains exclusions in output. Keep all pilot, tuning and evaluation session IDs unique and disjoint across the whole study, including multiple files.

Essential collection records are:

| Record | Necessary content |
| --- | --- |
| Scene | Lamp/state IDs, positions and heights, effective-output inputs, surfaces/blockers, atmosphere choice, measured/assumed provenance and input uncertainties; exact file and hash |
| Instrument/calibration | Instrument ID, response curves, calibration/processing version, standard-uncertainty components and correlations, source spectral characterization |
| Exposure | Unique ID, session/role/state, UTC start/end/duration, physical site and sensor height, beam direction/FOV, raw and calibrated file references, calibrated Y and standard uncertainty |
| Contrast | Exposure order, automatic interpolation weights, covariance/correlation evidence, state log, surface/atmosphere/background diagnostics, eligibility reason |
| Study | Pilot records, frozen applicability range, ε and numerical budget, session design and precision plan, code hashes, freeze timestamp, all attempted/excluded records |

Do not duplicate model inputs into large manuscript tables or collect irrelevant UI settings. Model output and visual observations remain labeled separately from measurements.

## 8. Results and interpretation templates

**No field results yet.** Synthetic examples exercise software only and must never fill these tables.

| Endpoint / scope | Independent sessions / sites | Attempted / eligible contrasts | Equal-session bias | Equal-session MAE | Uncertainty method and interval/envelope | ε / decision |
| --- | --- | --- | --- | --- | --- | --- |
| Sky change, W m⁻² sr⁻¹ | Pending | Pending | Pending | Pending | Pending | Pending |
| Ground, lx (if eligible) | Pending | Pending | Pending | Pending | Pending | Pending |

| Session / contrast | ΔP inclusive | ΔP direct | ΔY | uΔ | e inclusive | e direct | d | Eligibility |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Pending | | | | | | | | |

Report tested spectra, states, viewing geometry, conditions, uncertain inputs, numerical deviations and exclusions. The prospective conclusion is limited to prediction error for the specified endpoint and scope. Absolute total sky accuracy, ground accuracy and visual usefulness require their own evidence. The present verdict is **unable to establish the proposed error from current data; evaluation is conditional on a successful feasibility pilot and compatible measurements**.

## 9. References and supported claims

Aubé discusses sensitivity of artificial-light transport to source, atmospheric and surface properties; those dependencies motivate the input audit, not the values of Night Atlas constants. Aubé, M. (2015). *Physical behaviour of anthropogenic light propagation into the nocturnal environment*. Philosophical Transactions of the Royal Society B, 370(1667), 20140117. [Primary article](https://pmc.ncbi.nlm.nih.gov/articles/PMC4375359/), DOI 10.1098/rstb.2014.0117.

Crumey treats contrast thresholds and astronomical visibility; visibility is distinct from radiometric measurement. Crumey, A. (2014). *Human contrast threshold and astronomical visibility*. MNRAS, 442(3), 2600–2619. [Author-hosted article](https://crumey.co.uk/archive/astro/mnras.pdf), DOI 10.1093/mnras/stu992.

Duriscoe, D. M., Anderson, S. J., Luginbuhl, C. B., & Baugh, K. E. (2018). *A simplified model of all-sky artificial sky glow derived from VIIRS Day/Night band data*. JQSRT, 214, 133–145. Its ground-photometric calibration concerns that regional model, not Night Atlas. [Primary article](https://repository.library.noaa.gov/view/noaa/21007/noaa_21007_DS1.pdf), DOI 10.1016/j.jqsrt.2018.04.028.

Falchi, F., et al. (2016). *The new world atlas of artificial night sky brightness*. Science Advances, 2(6), e1600377. The author-affiliated repository abstract describes satellite modeling with ground sky-brightness measurements; it supplies no Night Atlas accuracy result. [NOAA publication record](https://repository.library.noaa.gov/view/noaa/15730), DOI 10.1126/sciadv.1600377.

Hänel, A., et al. (2018). *Measuring night sky brightness: methods and challenges*. JQSRT, 205, 278–290. It discusses instruments and spectral/measurement compatibility, including calibrated cameras. Published DOI **10.1016/j.jqsrt.2017.09.008**, confirmed against the [author-affiliated publication record](https://ucrisportal.univie.ac.at/en/publications/measuring-night-sky-brightness-methods-and-challenges/); [author manuscript](https://arxiv.org/abs/1709.09558) posted 2017.

Kasten, F., & Young, A. T. (1989). *Revised optical air mass tables and approximation formula*. Applied Optics, 28(22), 4735–4738. [Publisher metadata and abstract](https://opg.optica.org/ao/abstract.cfm?uri=ao-28-22-4735), DOI 10.1364/AO.28.004735. The public planning code uses X=[sin(h)+0.50572(h+6.07995)^−1.6364]⁻¹ and exp(−τX), with degrees in the empirical term and converted sine. This audit verified the code, but the publisher's original equations/full text were inaccessible; their transcription and refracted-altitude convention were not newly verified against the original. Planning transmission is not used as the line-of-sight scattering integral or as an experimental observable.

Access on 9 December 2026 is recorded in the audit; accessible abstracts are not represented as full-text reviews. None of these sources validates Night Atlas's 8 km, phase weights, g, reflectances or field accuracy.
