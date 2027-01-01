# Third-party notices

Night Atlas original code is covered by [MIT](LICENSE). Third-party code and data retain their own licenses.

## OpenNGC catalogue

The astronomy CSV inputs in `data/catalogues/` and the derived data in `js/model/messier-catalogue.js` originate from [OpenNGC by Mattia Verga and contributors](https://github.com/mattiaverga/OpenNGC), licensed under [Creative Commons Attribution-ShareAlike 4.0 International](https://creativecommons.org/licenses/by-sa/4.0/). The derived catalogue data is distributed under that same license.

Night Atlas extracts Messier targets, converts coordinates, adds application identifiers and labels, and preserves missing values and the supplied disputed M102 designation. See [provenance and transformations](docs/catalogues/README.md). The supplied inputs do not identify an upstream revision; no revision is asserted here. Preserve attribution, the license link, and an indication of changes when redistributing or adapting this data.

The eyepiece orientation table in `data/catalogues/position-angles.js` contains the nonempty PosAng fields keyed by catalogue name from the OpenNGC Messier extract under the same license.

## HYG star catalogue

The horizon view uses [HYG 4.1 by David Nash / Astronexus](https://github.com/astronexus/HYG-Database/blob/main/hyg/README.md). The [source CSV](https://github.com/astronexus/HYG-Database/blob/main/hyg/CURRENT/hygdata_v41.csv) and derived `data/catalogues/hyg-stars.js` are distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The extract excludes the Sun, retains magnitude 6.5 and brighter, sorts by magnitude and rounds J2000 right ascension to five decimal hours, declination to four decimal degrees and B−V to two decimals. Missing color defaults to 0.5. Names are retained for stars brighter than 2.1. The view omits proper motion.

The repository cover (`docs/images/night-atlas.svg`) projects HYG positions around the north celestial pole. It adapts star sizes and colours, adds constellation lines and places the chart above an illustrated skyline. The cover is available under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The horizon screenshot also uses HYG data.

## Astronomy Engine

[Astronomy Engine](https://github.com/cosinekitty/astronomy), version 2.1.19, is distributed under MIT. Its copyright and full license are retained in `js/vendor/astronomy-engine.js`.

## MapLibre

[MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js) 4.7.1 renderer, stylesheet and notices are in `js/vendor/maplibre/`. See [the bundled license](js/vendor/maplibre/LICENSE.txt) for its BSD and third-party terms.

## Online services

The map uses OpenFreeMap vector tiles, Esri satellite imagery, OpenStreetMap street tiles and NASA GIBS VIIRS imagery. Nominatim provides online place search. The map screenshot includes OpenFreeMap, © [OpenMapTiles](https://www.openmaptiles.org/), data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Each provider retains its own terms.

## CIE visual response tables

`js/research/vision.js` contains a reformatted 380–780 nm subset of CIE 2019, CIE spectral luminous efficiency for [photopic vision](https://doi.org/10.25039/CIE.DS.dktna2s3) and [scotopic vision](https://doi.org/10.25039/CIE.DS.gr6w4b5g), International Commission on Illumination (CIE), Vienna, AT. The data and this adaptation are licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The original CSV MD5 digests are f389958555461a7d9a7562145e8ca9c0 and 3e45714a429d02e5d1f2a752226d7698 respectively.

## MIT starter map

The nine unmodified zoom-14 vector tiles in `data/mit` (x 4955–4957, y 6058–6060) come from [OpenFreeMap](https://openfreemap.org/), release `20261220_080001_pt`, © [OpenMapTiles](https://www.openmaptiles.org/), data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The map retains the provider attribution.

The Noto Sans Regular and Bold glyph ranges 0–255 and Regular 8192–8447 from OpenFreeMap are © The Noto Project Authors under the [SIL Open Font License 1.1](data/mit/OFL.txt).
