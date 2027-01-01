# Maintaining the mathematical reference

## Which calculations run together

The [reference](REFERENCE.md) groups 94 numbered entries into 65 displays. Each number still works as a link. A prediction uses only the calculations for the requested output and the selected model version.

Start with the [one-lamp walkthrough](PLANNER.md). New scenes use the functions in [planner-physics.js](../../js/model/planner-physics.js). The [worked example](../examples/one-lamp.json) supplies the inputs to the interactive Equations page. Its replay, limiting cases, geometry and version checks run in [test_planner_physics.mjs](../../tests/model/test_planner_physics.mjs).

| Entries | Purpose | What can be shared or skipped |
| --- | --- | --- |
| 1–6 | Lamp output and ground lux | Calibration and nominal beams use the same distance law. Keep the measured and assumed beam profiles distinct. |
| 7–15 | Coordinates and obstruction | Group the coordinate transforms and wall tests. Keep the skyline and the actual ray hit separate because an elevated structure can leave a gap. |
| 16–20 | Astronomy and planning | Reuse the transmission check when counting conditions. Darker spots need visibility forecasts only for the baseline and final choices. |
| 21–30 | Scattering and diffuse light | Current replays and live predictions use Rayleigh scattering. Only earlier replays retain the historical comparison. The direct, ground and facade terms sum to the lamp contribution. |
| 31–33 | Spectrum and background | Share the power normalization with 72–73. Keep receiver lux and directional sky radiance separate because they use different angular and spectral weights. |
| 34–41 | Ground and facade preview | The disk extends to three mounting heights for ordinary lamps. One reflection runs by default. The optional extra orders affect only the preview. |
| 42–48 | Optics and detection | Group the noise calculation with its detection limit. Use one interval rule for all three outcomes and for 64. |
| 49–54 | Comparisons and field observations | Skip historical radiance in the version 2 field cone. Keep exposure weights, covariance and equal session weighting. |
| 55–60 | Historical estimates, verification and calibration | Group the old heuristic for interpreting earlier results. Retain catalogue surface brightness, convergence checks and observed-star calibration. |
| 61–64, 92–94 | Stellar limit and moonlight | Reuse fixed dark-sky and zenith values. Keep lunar scattering air mass separate from direct transmission in 18. |
| 65–71 | Uncertainty, sensitivity and measured beams | Group quantiles with summaries and sensitivity definitions with estimates. Reuse mounting angles across directions. |
| 72–79 | Spectral response, air and shielding | Reuse 31–32 and the skyline in 15. Preserve detector response, molecular and aerosol profiles, cloud layers and canopy attenuation. |
| 80–84 | Multiple scattering and all-sky integration | One exchange pass supplies both the final surface sum and the preceding air sum. The sightline integral supplies the last air scattering event. |
| 85–91 | Field evaluation, fitting, design and benchmarks | Reuse each lamp and output setting across receivers in one study. Retain independent evaluation, fresh design checks and numerical tolerances. |

## Editing and synchronization

In [REFERENCE.md](REFERENCE.md), precede each display with one paragraph beginning with a bold label such as `**Core (3)**`. Group consecutive steps of one calculation with an inclusive range such as `**Detail (46–48)**`. Use an en dash and preserve earlier numbers so that existing links reach the combined display. Use Core for lamp calibration, Model for feature-specific formulas, Detail for implementation or theory and Legacy for historical estimates. The website folds Detail and Legacy displays. Direct links open the corresponding equation. The synchronizer checks that each assessment is present and numbered in order.

Follow each display with one origin paragraph on a single line. It appears directly below the formula on the website and in LaTeX. Choose the label that best describes the formula.

- `**Source**` cites a published formula, definition or documented implementation.
- `**Adaptation**` cites the underlying method and explains what Night Atlas changes.
- `**Derivation**` explains how the result follows from earlier equations or a mathematical identity.
- `**Night Atlas**` identifies a model assumption, default or project rule.

For sources and adaptations, include a Markdown link to an HTTPS source. Give an equation number, table or section when available. Use “equation 3” for internal references, which become links on the website. Reserve “eq. 3” for an equation in a cited work. Keep implementation paths on the separate `Sources:` lines.

Edit REFERENCE.md, the canonical source. Run npm run maths:sync to regenerate latex/main.tex and SOURCES.md. Do not edit generated TeX directly: regeneration replaces it. Synchronization is one-way and reproducible, not bidirectional.

The converter supports headings, plain prose, source-path lines and display equations between standalone $$ delimiters. Equations are copied unchanged. It is not a general Markdown converter.

Use `###` for topics within `## Research analysis models`. The website uses short captions from `scripts/maths/maths-html.mjs`, keyed by the exact equation number or range. Check the captions whenever you add or reorder equations. The Markdown and LaTeX editions retain the full explanations, assumptions and citations. Check every topic against its code and tests before updating the source fingerprints.

npm run maths:check is offline and included in npm test. It checks exact generated output, source existence, coverage of js/model and js/research modules and SHA-256 source-review fingerprints. After code changes, review the mathematics, update REFERENCE.md, then run npm run maths:reviewed. This also generates js/research/revision.js for replay. Hashes flag changes for review. They cannot establish mathematical equivalence.

The public Maths panel is generated from REFERENCE.md, with native MathML and no runtime CDN dependency.

After synchronization, compile the complete reference with Tectonic using `tectonic -X compile --untrusted docs/maths/latex/main.tex`. The first run may need to download TeX packages. The current reference was checked with Tectonic on 18 December 2026.

Website equations are cached in equations-mathml.json, keyed by their exact LaTeX source. Ordinary synchronization and tests need no renderer dependency. After changing an equation, run npm run maths:render with KaTeX installed, or set KATEX_MODULE to an absolute path to a local KaTeX ESM module, then run npm run maths:sync. The initial cache was generated with locally bundled KaTeX 0.16.47. The sync fails on missing equation renders; it never silently publishes stale equations. web/index.html between the maths-reference markers is generated and checked alongside main.tex. Prose and source links are escaped; rendering uses strict parsing and trust:false.
