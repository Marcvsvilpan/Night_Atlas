# Imported Messier targets

Source: user-supplied [openngc_messier.csv](../../data/catalogues/openngc_messier.csv), an OpenNGC extract preserved in data/catalogues/. Its 110 rows contain two M101 designations: NGC5457 and the disputed M102 duplicate. M102 retains the supplied duplicate coordinates and is explicitly labeled disputed in the selector. No NGC5866 substitution was made.

RA h:m:s converts to hours; signed declination d:m:s converts to degrees. Epoch: J2000. Imported IDs m1–m110 are sorted numerically. Existing andromeda/orion/pleiades IDs retain their former coordinates for saved scenes.

Input SHA-256: c64d15ae2222ebeefe2254d01859b199c48c84396fb6d5c59d2da798b923ade0

Object types and angular axes now come from Type, MajAx and MinAx. Missing axes remain null. Mean V surface brightness uses a uniform ellipse of area 900 × pi × major × minor square arcseconds; it is a diagnostic, not a validated visual detection criterion.

The searchable target picker includes all 110 Messier IDs, common names and NGC/IC identifiers. `magnitudeV` copies the extract's integrated `V-Mag` column without extinction or equipment adjustments. Missing V magnitudes remain null (M22, M35, M62, M69, M70, M71, M102 and M107); no other passband is substituted. These catalogue magnitudes are not surface brightnesses or visibility classifications.
