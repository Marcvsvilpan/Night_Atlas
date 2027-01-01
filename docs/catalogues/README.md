# Imported Messier targets

The [OpenNGC extract](../../data/catalogues/openngc_messier.csv) contains 110 Messier entries. Two entries share the coordinates of M101 (NGC5457). The selector labels the duplicate M102 designation as disputed and preserves the supplied coordinates.

The importer converts right ascension to decimal hours and signed declination to decimal degrees at epoch J2000. IDs m1–m110 are sorted numerically. The andromeda, orion and pleiades IDs retain their earlier coordinates for saved scenes.

Git normalizes the original line endings. Both files contain the same rows and values.

| CSV line endings | SHA-256 |
| --- | --- |
| LF (Git) | `6cb4fb001d7810d2b39cab728d7ed99ff6ad43862c6c6bd7f6907adaa5151255` |
| CRLF (original) | `c64d15ae2222ebeefe2254d01859b199c48c84396fb6d5c59d2da798b923ade0` |

Object types and angular axes now come from Type, MajAx and MinAx. Missing axes remain null. Mean V surface brightness uses a uniform ellipse of area 900 × pi × major × minor square arcseconds; it is a diagnostic, not a validated visual detection criterion.

The searchable target picker includes all 110 Messier IDs, common names and NGC/IC identifiers. `magnitudeV` copies the extract's integrated `V-Mag` column without extinction or equipment adjustments. Missing V magnitudes remain null (M22, M35, M62, M69, M70, M71, M102 and M107); no other passband is substituted. These catalogue magnitudes are not surface brightnesses or visibility classifications.

For planning only, the picker and forecast use [SEDS apparent visual magnitudes](https://messier.lamost.org/seds/seds.org/messier/en/dataMag.html) for M22 (5.1), M35 (5.3), M62 (6.5), M69 (7.6), M70 (7.9), M71 (8.2) and M107 (7.9). See also the [right ascension table](https://messier.lamost.org/seds/seds.org/messier/en/dataRA.html). M102 has no forecast. Planet magnitudes use Astronomy Engine at the selected UTC instant. The planning supplement leaves the OpenNGC extract and the strict research comparison unchanged.
