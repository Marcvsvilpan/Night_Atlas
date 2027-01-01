# Catalogue inputs

## Messier targets

Preserved user-supplied OpenNGC data: NGC.csv, addendum.csv, and openngc_messier.csv.
The app imports the derived js/model/messier-catalogue.js module; it does not fetch these CSV files.
See [catalogue provenance and caveats](../../docs/catalogues/README.md), including the Messier extract checksum and disputed M102 entry.

OpenNGC by Mattia Verga and contributors is licensed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The derived catalogue data retains that license. See [third-party notices](../../THIRD_PARTY_NOTICES.md).

## Lamp intensity

`lamp-intensity.js` supplies the optional **Catalogue** comparison for an uncalibrated lamp at full output. The table summarizes 133 profiles in 58 optical groups from four manufacturers. Each manufacturer has equal weight, with equal weights for groups within each manufacturer, files within groups and 144 bearings per file.

The planner interpolates the 10th, 50th and 90th percentiles of candela at angles from 2° to 85° off the downward vertical. It multiplies each intensity by the vertical separation divided by the cubed slant distance to obtain horizontal lux. The range describes variation among sampled products. This comparison leaves the configured lamp, sky calculation and exported results unchanged.

## Horizon stars

The [HYG 4.1 extract](hyg-stars.js) contains stars through visual magnitude 6.5. Each row gives J2000 right ascension in hours, declination in degrees, magnitude and B−V colour. The brightest entries also carry names. The [horizon renderer](../../js/ui/horizon.js) loads the extract when you open the sky.

The [position angles](position-angles.js) come from the OpenNGC Messier extract and orient the eyepiece outlines. See the [data credits and transformations](../../THIRD_PARTY_NOTICES.md) for both catalogues.
