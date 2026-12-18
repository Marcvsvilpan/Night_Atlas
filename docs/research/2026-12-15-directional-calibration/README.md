# When does calibration direction matter for streetlight illuminance?

Mark Vilpan, Night Atlas. Manuscript dated 16 December 2026.

The [editable manuscript](paper.md) uses two PNG figures in this directory. The paper separates two November field sessions from a computational case study of one Signify DigiStreet lamp. The fixture in the simulation has no established connection to either installation in Moscow.

## Repeat the analysis

With Node.js 20 or later, open a terminal in this directory and run the following command. It needs no packages or network connection.

    node reproduce.mjs > replay.json

Compare replay.json with [results.json](results.json). The reported precision and counts should agree. Small differences in the last decimal places may occur with different math libraries. The program checks the overlap identity for each radius, orientation and beam model, tests special cases and checks the lower bound. It exits with an error on an assertion failure.

| Paper | Source or output | Interpretation |
| --- | --- | --- |
| Table 1 | [observations.json](observations.json), field | Each pair is ordered from 5 to 20 m. The two sites measure different quantities. |
| Table 2 | transfer | Subtract the Troparyovo far mean from each 20 m prediction for signed error. The default flux equals 120 × 130 × (1 − 0.14) lumens. |
| Figure 1 and Table 3 | uniform.example | The targets use the 0° and 90° planes at 8 and 12 m. Each prediction uses a single 5 m value. |
| Table 4 | uniform.byRadius, uniform.joint, cosine.joint | Mean errors and gains are in lux. Equal weighting across radii and directions defines the joint estimates. |
| Figure 2 | uniform.allGains, cosine.allGains | Element i starts at 2.5 × i degrees, with i from 0 to 143. Repeat element zero at 360° for display only. |
| Section 6 | uniform.joint.randomReference and improvementOverRandom | The two mutually exclusive choices of reference receive equal probability. |

## Check the sources

The field subset comes from Tables 1 and 3b of the Night Atlas record, entered as a transcription. In the full Night Atlas repository, run `node reproduce.mjs --check-source` from this directory to check the original record’s SHA-256 digest and all 12 illuminance values. The standalone archive has the extracted observations and does not require the full record. This check cannot establish meter calibration or the original method of isolating direct light.

[profile.json](profile.json) contains derived direct illuminances at 5, 8 and 12 m for 144 azimuths. Each row represents one direction. The angular reference comes from the [Signify product family](https://www.signify.com/global/prof/outdoor-luminaires/road-and-street/signify-digistreet/LP_CF_BGP760_EU/family), product 910925866496, test LVE1603230. The original source file remains with the manufacturer. To verify the derivation, unzip the [photometry download](https://api.microservices.signify.com/api/configurator/v2/getPhotometricAssets/ies?id=910925866496&locale=en_AA) and run the following command with the path to the extracted file.

    node reproduce.mjs --ies "/path/to/fixture.ies" > source-replay.json

The script checks the product description and test ID, reads the native intensity table, checks the repeated 360° plane and compares all 432 derived illuminances with the snapshot to within 10⁻⁹ lx. A file digest warning can arise if the manufacturer changes the export metadata. A change to the derived values beyond tolerance stops the run. The parser is specific to this photometry file.

## Scope

The distances, axes, sensitivity model and angular sweep are exploratory. Each pair uses two references to compare assignments, with one reference per prediction. The 144 pairs reuse directions and belong to one lamp design. They cannot be treated as independent field trials. No new Moscow measurements or inferred light readings were inserted into the record.
