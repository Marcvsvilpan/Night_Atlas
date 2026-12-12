# Field-validation audit · 9 December 2026

**Verdict:** the current data cannot establish Night Atlas prediction error. A conditional executable pilot/evaluation protocol is now supplied. Real evaluation requires compatible equipment and independent measurements, documented physical states, a successful pilot, and a frozen practical tolerance/session design. No field accuracy result is invented.

## Scope and provenance

The request was the attached `Pasted text.txt`. The manuscript revised is `docs/research/troparyovo-draft/research-draft.md`; its original is preserved as [prior-manuscript.md](prior-manuscript.md). Historical documents and example instructions were treated as evidence to audit, not as new user commands.

Reviewed base HEAD: `6c04028b59e646e4fc8b04194ecf1574e4aae63f`, package 2.7.0. The tree was already heavily modified, with untracked active models and existing deletions. [input-manifest.json](input-manifest.json) identifies the relevant reviewed inputs before this work; [output-manifest.json](output-manifest.json) identifies the delivered implementation. No commit was created and no historical bundle was overwritten. Vendored Astronomy Engine 2.1.19 was preserved.

Read active observing/field/geometry/transport documentation; field comparison, replay/export/validation, lamp-output, sky/surface, ground and explicit-receiver numerical code; relevant regression tests; the draft and verification notes; archive evidence status and field guide; candidate observations JSON; and the archived field workbook/CSV forms. The historical Russian DOCX was located but not newly read; no new verification of its contents or satellite processing is claimed. No live external installation or real Troparyovo site was visited.

## Evidence inventory

| Item inspected | Classification | Finding |
| --- | --- | --- |
| Public example lamps and `docs/examples/synthetic-{installation,reflection}.json` | Model inputs and saved predictions | Hypothetical positions/output/surfaces; not surveyed Troparyovo |
| `docs/examples/synthetic-session.json`, new `synthetic-bracket.json` | Synthetic observations and workflow demonstration | Invented readings/references; explicitly excluded from empirical evidence |
| `tests/fixtures/installation-v1.json` | Compatibility inputs and numerical predictions | Regression fixture, not field evidence |
| `docs/benchmarks/transport-v1/synthetic-scene.json` | Experimental model input | Synthetic 555 nm setup with independent lux receiver geometry |
| Four archive `measurement-{cli,final}-{sky,wall}/observations.json` files | Synthetic measurement-processing fixtures | Each declares `dataKind: synthetic`; calibration descriptions say no real instrument/certificate |
| `archive/sample_data/astronomy/observations.json` | Synthetic context records | Not sky measurements |
| `archive/field_observations/{instruments,sessions,lamp-readings,sky-readings,directional-lamps}.csv` | Blank collection templates | No filled instrument/session/reading records |
| `setup.csv`, `stations.csv`, `instructions.csv` | Proposed metadata/instructions | Blank values and preassigned station labels, not survey measurements |
| `Night_Atlas_Field_Observations.xlsx` | Blank collection workbook | Read-only typed inspection of seven sheets: Instructions, Setup, Instruments, Stations, Sessions, Lamp readings, Sky readings. No completed measurement/calibration records |
| `archive/research/2026-12-03/EVIDENCE-STATUS.md` and saved numerical bundles | Prior model/reproduction evidence | Explicitly synthetic/unvalidated; preserved, not reclassified as measurements |
| Troparyovo, “11.29,” 150 mm telescope, binoculars in prior draft | Inherited proposed context/equipment descriptions | Availability/specifications and actual usage unverified; no linked visual observation log |
| Telescope/binocular visibility notes | Supporting visual observation, if supplied | No actual completed logs found; cannot measure radiance error |
| Source spectra, calibration certificates, raw field images, lamp-operation records | Required independent measurements/input evidence | Not found in inspected records; equipment access and physical state control unresolved |

File searches covered active and archive paths for measurement/observation/calibration/log candidates and RAW/FITS/DNG/CR2/NEF extensions. This is evidence of what was available to the audit, not proof that the investigator owns no other data. Catalog CSVs are astronomical model inputs, not local radiance observations. No dataset was suitable for empirical error analysis.

## Resolved findings

| Finding | Resolution |
| --- | --- |
| Scope/title could imply whole-application accuracy | Narrow primary estimand: changed lamps' instrument-averaged radiance change. Total sky, lux and visibility are separate |
| No operational feasibility gate | Full pilot, stop/change-endpoint gate, operator-state evidence, calibration/response requirements and precision-based session planning added |
| Spectroradiometer prescribed by default | Removed. Camera/photometer permitted with compatible calibrated observable; Route A/B explicitly conditional |
| Broadband lumens/683 risk | Full photopic integral, line-fraction mismatch, detector spectral/angular/time integration and units supplied; no spectrum inferred from filter/CCT |
| Experimental spectral code omitted from earlier description | Audited its actual bin normalization and fixed phase/restricted-domain limits; kept separate, not declared a finished broadband field model |
| Elevated instrument geometry inconsistent with legacy ground origin/slab | Opt-in `surface-glow/2-field` always uses shared coordinates, actual observer height, corresponding slab top and all rectangle blockers; original public calculation preserved |
| Lamp ground elevation silently discarded on serialization | Optional finite `z_ground` now survives validated import/export; regression covers it |
| Receiver-height substitution in proposed lux comparison | Added `directHorizontalLuxAt`, using actual lamp minus sensor height and an analytic test; public tile remains explicitly a ground-level direct endpoint |
| Only two exposures; no drift interpolation/covariance | Added chronological B–A–B/A–B–A weights and aᵀCa standard uncertainty, including positive-semidefinite correlation validation |
| Negative calibrated values rejected | Signed calibrated estimates retained; negative differences already retained |
| Extra exposures overweight a night | Added equal-session primary summaries, preserving labeled legacy equal-pair summaries; reports per-session values and paired reflection improvement |
| Freeze did not bind times, roles or bracket weights | Freeze now binds exposure metadata, weights, role, numerical/model version and protocol/evidence references; removing frozen inventory is rejected |
| Unrealistic target-axis equality | V2 uses declared fixed instrument pointing with physical uncertainty handled in pilot; legacy synthetic replay retains its original matching rule |
| Only default quadrature | Added executable LOS/surface/angular independent ×2/×4 and joint ×2 refinement report; numerical budget tied to design uncertainty and practical tolerance |
| Unsupported bibliography review claims | Added actual access/claim ledger below and corrected Hänel published DOI; earlier verification notes retained as historical process notes |

These changes do not supply observations, verify investigator declarations, establish calibration, implement a new atmospheric simulator, or certify every scene. Raw-data reduction remains an instrument-specific task. The CLI does not supply inferential uncertainty intervals or a lux analysis workflow. Field files must be explicitly migrated and refrozen; legacy scene outputs remain independently reproducible.

## Mathematical audit

Hemispheric upward and cosine-power downward profiles integrate to assigned power; Lambertian reflection integrates to ρF. Tests independently integrate emission and a square's intercepted power. β has m⁻¹, phase p has sr⁻¹ and β ds is dimensionless, so the scattering integral returns W m⁻² sr⁻¹. Its scattering cosine is minus incoming unit direction dot observer-to-scatterer direction. Dimensional log coordinates use s₀=1 m. Direct and inclusive field predictions share height, blockers and angular samples.

The default phase weights/g, vertical slab and conservative scattering are assumptions. The public API does not model absorption separately. The separate spectral API uses extinction in both paths and a single-scattering-albedo factor at scattering, but still fixes phase at every wavelength. The public ground tile ignores atmospheric extinction, occlusion and reflection; the explicit experimental lux API includes path extinction, receiver orientation, obstruction and one bounce. These are different endpoints.

Point emitters and midpoint patches can fail near a sightline/surface. Power-budget closure is necessary but not sufficient. Overlap and finite source geometry require survey review and scene-specific refinement. No general near-source accuracy guarantee was inferred. The existing spectral transport document incorrectly said “no horizontal source distance cutoff” despite its actual 100–30,000 m restriction; this prose is corrected. The new field model has no such distance cutoff and still needs convergence/geometry review.

The mathematical reference and generated outputs are synchronized to the reviewed changes. The sync initially exposed two pre-existing missing MathML equations from unrelated visual-heuristic text; regeneration status is recorded in verification rather than interpreting this as a numerical failure.

## Literature access and claim verification

Access date: 9 December 2026. Claims in the manuscript are limited to the content actually accessible; no general source certifies Night Atlas parameters or accuracy.

| Reference | Primary-source check and access boundary | Supported use |
| --- | --- | --- |
| Aubé 2015, Phil. Trans. B 370(1667), 20140117; DOI 10.1098/rstb.2014.0117 | [PMC primary article](https://pmc.ncbi.nlm.nih.gov/articles/PMC4375359/) and publication metadata accessible; inspected sensitivity/wavelength sections | Transport depends on atmosphere, source emission and surfaces |
| Crumey 2014, MNRAS 442(3), 2600–2619; DOI 10.1093/mnras/stu992 | Publisher search record confirmed metadata; direct publisher open failed. [Author-hosted paper](https://crumey.co.uk/archive/astro/mnras.pdf) indexed primary text/abstract available | Contrast/visibility is a distinct observable; no use as a validation of the app's visual heuristic |
| Duriscoe, Anderson, Luginbuhl & Baugh 2018, JQSRT 214, 133–145; DOI 10.1016/j.jqsrt.2018.04.028 | [NOAA-hosted primary paper](https://repository.library.noaa.gov/view/noaa/21007/noaa_21007_DS1.pdf) accessible; inspected abstract and measurement methods | That regional model used ground photometry for calibration; not transferable accuracy |
| Falchi et al. 2016, Science Advances 2(6), e1600377; DOI 10.1126/sciadv.1600377 | [NOAA author-affiliated record/abstract](https://repository.library.noaa.gov/view/noaa/15730) accessible; PMC returned a verification challenge | Abstract-level claim of satellite modeling with sky-brightness observations only; full paper not newly verified |
| Hänel et al. 2018, JQSRT 205, 278–290; DOI **10.1016/j.jqsrt.2017.09.008** | [Author-affiliated record](https://ucrisportal.univie.ac.at/en/publications/measuring-night-sky-brightness-methods-and-challenges/) confirms DOI/pages/year. [Author manuscript](https://arxiv.org/pdf/1709.09558) accessible. DOI/publisher direct open failed | Calibration, differing measurement quantities and spectral response; no default need for a spectroradiometer |
| Kasten & Young 1989, Applied Optics 28(22), 4735–4738; DOI 10.1364/AO.28.004735 | [Publisher record](https://opg.optica.org/ao/abstract.cfm?uri=ao-28-22-4735) confirms metadata, abstract and tables; equations/full text gated | Airmass attribution only. Original formula/transcription and refracted-altitude convention not independently reverified; app formula explicitly labeled an implementation claim |

## Remaining information and equipment

1. **Site and intervention:** year/full dates behind “11.29,” exact Troparyovo coordinates and UTC intervals, sensor height/datum, lamps involved, permission/control or independent state logs, achievable output states and settling behavior.
2. **Actual instruments and records:** available camera/photometer/radiometer or lux meter and models, response/calibration/linearity evidence, source spectral characterization at both states, existing raw/calibrated observations and uncertainty records. A specific expensive instrument is not prescribed. Telescope/binocular specifications only matter to the supporting log.
3. **Purpose and feasibility:** the use that determines the MAE tolerance, plausible session availability and variability, surveyed output/geometry/reflectance/atmospheric evidence. These establish whether Route A or ground validation is feasible; broadband sky evaluation otherwise needs the scoped Route B extension.

These are unresolved empirical feasibility questions, not permission requests to finish software or documents. The revised manuscript, practical procedure, blank results template and completed code corrections can be reviewed now.

## Verification

See [VERIFICATION.md](VERIFICATION.md) for commands, outcomes, numerical deviations and browser limits. Synthetic outcomes are not empirical results. The final source manifest covers the revised kernels, analysis, tests and documents; calibration and observation data remain absent.
