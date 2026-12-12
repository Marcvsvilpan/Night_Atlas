# Third-party notices

Night Atlas original code is covered by [MIT](LICENSE). Third-party code and data retain their own licenses.

## OpenNGC catalogue

The catalogue inputs in `data/catalogues/` and the derived data in `js/model/messier-catalogue.js` originate from [OpenNGC by Mattia Verga and contributors](https://github.com/mattiaverga/OpenNGC), licensed under [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/). The derived catalogue data is distributed under that same license.

Night Atlas extracts Messier targets, converts coordinates, adds application identifiers and labels, and preserves missing values and the supplied disputed M102 designation. See [provenance and transformations](docs/catalogues/README.md). The supplied inputs do not identify an upstream revision; no revision is asserted here. Preserve attribution, the license link, and an indication of changes when redistributing or adapting this data.

## Astronomy Engine

[Astronomy Engine](https://github.com/cosinekitty/astronomy), version 2.1.19, is distributed under MIT. Its copyright and full license are retained in `js/vendor/astronomy-engine.js`.

## MapLibre

[MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js) stylesheet and notices are in `js/vendor/maplibre/`. See [the bundled license](js/vendor/maplibre/LICENSE.txt) for its BSD and third-party terms. The application loads the rendering script from a CDN.

## Online services

Map imagery, building tiles, and place search are provided by the services named in the README and application attribution. They are external services, not assets relicensed under the project's MIT license.
