# Maintaining the mathematical reference

Edit REFERENCE.md, the canonical source. Run npm run maths:sync to regenerate latex/main.tex and SOURCES.md. Do not edit generated TeX directly: regeneration replaces it. Synchronization is one-way and reproducible, not bidirectional.

The converter supports headings, plain prose, source-path lines and display equations between standalone $$ delimiters. Equations are copied unchanged. It is not a general Markdown converter.

npm run maths:check is offline and included in npm test. It checks exact generated output, source existence, coverage of all js/model modules and SHA-256 source-review fingerprints. After code changes, review the mathematics, update REFERENCE.md, then run npm run maths:reviewed. Hashes flag review needs; they do not prove mathematical equivalence.

Archive and vendor internals are indexed rather than fully transcribed. Dated snapshots remain untouched. The public Methods panel is generated from REFERENCE.md, with native MathML and no runtime CDN dependency.

A local compiler check on 2026-12-09 found Tectonic 0.17.0. Its smoke compile failed because cache directory creation was denied. No TeX Live/MacTeX bin directory or TEXMFROOT was found. Required tools latexmk, pdflatex, kpsewhich and recommended xelatex, lualatex, biber were missing. No TeX Live smoke compile ran.



Website equations are cached in equations-mathml.json, keyed by their exact LaTeX source. Ordinary synchronization and tests need no renderer dependency. After changing an equation, run npm run maths:render with KaTeX installed, or set KATEX_MODULE to an absolute path to a local KaTeX ESM module, then run npm run maths:sync. The initial cache was generated with locally bundled KaTeX 0.16.47. The sync fails on missing equation renders; it never silently publishes stale equations. web/index.html between the maths-reference markers is generated and checked alongside main.tex. Prose and source links are escaped; rendering uses strict parsing and trust:false.
