# Maintaining the mathematical reference

The [equation review](REVIEW.md) explains the priorities and the separate numbering in the calibration papers. In REFERENCE.md, precede each display with one paragraph beginning with a bold label such as `**Core (3)**`. Use Core for the streetlamp study, Model for feature-specific formulas, Detail for implementation or theory and Legacy for historical estimates. The website folds Detail and Legacy displays. Direct links open the corresponding equation. The synchronizer checks that each assessment is present and numbered in order.

Edit REFERENCE.md, the canonical source. Run npm run maths:sync to regenerate latex/main.tex and SOURCES.md. Do not edit generated TeX directly: regeneration replaces it. Synchronization is one-way and reproducible, not bidirectional.

The converter supports headings, plain prose, source-path lines and display equations between standalone $$ delimiters. Equations are copied unchanged. It is not a general Markdown converter.

The final section, `## Research analysis models`, includes an interactive calculator. Edit calculator.html for its web controls. Use `###` for its topics. The website uses short captions from `scripts/maths/maths-html.mjs`, keyed by equation number. Check the captions whenever you add or reorder equations. The Markdown and LaTeX editions retain the full explanations, assumptions and citations. Check every topic against its code and tests before updating the source fingerprints.

npm run maths:check is offline and included in npm test. It checks exact generated output, source existence, coverage of js/model and js/research modules and SHA-256 source-review fingerprints. After code changes, review the mathematics, update REFERENCE.md, then run npm run maths:reviewed. This also generates js/research/revision.js for replay. Hashes flag changes for review. They cannot establish mathematical equivalence.

Archive and vendor internals are indexed rather than fully transcribed. Dated snapshots remain untouched. The public Maths panel is generated from REFERENCE.md, with native MathML and no runtime CDN dependency.

After synchronization, compile the complete reference with Tectonic using `tectonic -X compile --untrusted docs/maths/latex/main.tex`. The first run may need to download TeX packages. The current reference was checked with Tectonic on 18 December 2026.

Website equations are cached in equations-mathml.json, keyed by their exact LaTeX source. Ordinary synchronization and tests need no renderer dependency. After changing an equation, run npm run maths:render with KaTeX installed, or set KATEX_MODULE to an absolute path to a local KaTeX ESM module, then run npm run maths:sync. The initial cache was generated with locally bundled KaTeX 0.16.47. The sync fails on missing equation renders; it never silently publishes stale equations. web/index.html between the maths-reference markers is generated and checked alongside main.tex. Prose and source links are escaped; rendering uses strict parsing and trust:false.
