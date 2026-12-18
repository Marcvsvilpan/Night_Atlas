# Third-party notices

Night Atlas original code is covered by [MIT](LICENSE). Third-party code and data retain their own licenses.

## OpenNGC catalogue

The catalogue inputs in `data/catalogues/` and the derived data in `js/model/messier-catalogue.js` originate from [OpenNGC by Mattia Verga and contributors](https://github.com/mattiaverga/OpenNGC), licensed under [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/). The derived catalogue data is distributed under that same license.

Night Atlas extracts Messier targets, converts coordinates, adds application identifiers and labels, and preserves missing values and the supplied disputed M102 designation. See [provenance and transformations](docs/catalogues/README.md). The supplied inputs do not identify an upstream revision; no revision is asserted here. Preserve attribution, the license link, and an indication of changes when redistributing or adapting this data.

## Astronomy Engine

[Astronomy Engine](https://github.com/cosinekitty/astronomy), version 2.1.19, is distributed under MIT. Its copyright and full license are retained in `js/vendor/astronomy-engine.js`.

## MapLibre

[MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js) 4.7.1 renderer, stylesheet and notices are in `js/vendor/maplibre/`. See [the bundled license](js/vendor/maplibre/LICENSE.txt) for its BSD and third-party terms.

## Online services

Map imagery, building tiles, and place search are provided by the services named in the README and application attribution. They are external services, not assets relicensed under the project's MIT license.

## CIE visual response tables

`js/research/vision.js` contains a reformatted 380–780 nm subset of CIE 2019, CIE spectral luminous efficiency for [photopic vision](https://doi.org/10.25039/CIE.DS.dktna2s3) and [scotopic vision](https://doi.org/10.25039/CIE.DS.gr6w4b5g), International Commission on Illumination (CIE), Vienna, AT. The data and this adaptation are licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The original CSV MD5 digests are f389958555461a7d9a7562145e8ca9c0 and 3e45714a429d02e5d1f2a752226d7698 respectively.
