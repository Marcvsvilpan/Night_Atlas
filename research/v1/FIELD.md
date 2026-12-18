# Two-path measurement and reporting workflow

Use the full repository or the unpacked calibration ZIP. No Python environment is needed for field entry. Use Node.js 20 or later. Store session directories outside the project, in a private location. Keep original instrument exports, field notes, timestamps, screen photographs, geometry and calibration certificates. The software stores references to external raw files. It does not copy those files. Review any exports before sharing.

### 1 · Practice and planning

Run the following from the root with a fresh directory name. Replace `../lamp01` and subsequent paths with your own directories.

    node research/v1/field.mjs init ../lamp01

Open session.json. Set the phase to practice for one rehearsal, pilot for two lamps at each of three sites and evaluation only for new lamps after protocol decisions. Use separate anonymized site, lamp and session IDs and a dataset version. Record the meter, serial, response, range, calibration record, uncertainty source, screen tests, weather, obstacles, lamp output state and planned order. Indicate the source of each geometry estimate. Record the fixture reference bearing clockwise in degrees and the signed tilt with the sign convention in orientation_notes. Leave unavailable fixture angles null and explain why. They describe the installation and are not fitted into the uniform transfer.

Choose two accessible, unobstructed paths about 90° apart before reading the pattern. Enter both bearings and your allowed deviation. Use horizontal radii 5, 8 and 12 m. Record actual distances and sensor and lamp elevations in metres in one datum. Check sensor leveling and full lamp visibility at every station. Plan exclusions before testing. Preserve failed recruitment and inaccessible cases in a separate log. Reverse or randomize target order between lamps.

During practice compare screen sizes, and repeat with the screen offset beside the lamp. Document lost background light, drift and settling time. Prespecify the permitted open-reading drift in lux and minimum usable repeats. The default is three. Each lamp requires 18 sequences or 54 raw readings. Six lamps require 108 sequences. Thirty lamps require 540. These counts do not measure replication across sites.

### 2 · Enter or import reference data

Use readings.csv directly in a spreadsheet or import a CSV with the exact same header and all 18 station and repeat keys. A terminal command can fill one empty row in a new copy. To continue, pass that output as the next input. Keep the chosen working version under the name readings.csv when freezing and scoring.

    node research/v1/field.mjs enter ../lamp01/readings.csv ../lamp01/revision-01.csv

Fill A05 and B05 only. Record each open, shaded, open sequence in order, at the same meter position. Use a small matte screen covering only the lamp direction. Do not shade the meter with your body. Log each reading and its UTC instant in ISO format ending in Z, with seconds or milliseconds. Use a synchronized clock, nonoverlapping sequences, plain decimal lux and a raw_file reference. Exclude a missing or unusable sequence with a specific reason. Retain all rows and signed differences. All test fields must remain blank except the prefilled IDs and repeat numbers.

### 3 · Freeze before measuring the four targets

    node research/v1/field.mjs freeze ../lamp01

Archive the timestamped predictions.json, calibration.csv, plan and exact code version before collecting targets. Use an independently witnessed time record if possible. Hash checks detect changes and do not establish that observations were unseen. The tool refuses to replace a prediction record. If the design changes, start a new session and document why.

The direct estimate uses the time-interpolated open reading minus the shaded reading. Drift beyond the prespecified limit excludes the repeat. A positive valid mean is needed at each reference. For each target the tool transfers each reference using its own h/R³ correction. Averaging uses the mean of those two predictions. With identical reference geometry this is equivalent to averaging the two readings first.

### 4 · Score and export

Enter the twelve target sequences without editing calibration rows or plan. Use a fresh destination for each score. The directory receives an HTML report, calibration and residual SVGs, the plan, CSV, predictions, a score, uncertainty output and a checksum file.

    node research/v1/field.mjs score ../lamp01 ../report01
    node research/v1/field.mjs summary ../report01/score.json ../report02/score.json > ../pilot-summary.json

The summary accepts any number of score files in one phase, rejects duplicates, records incompleteness and gives equal weight to sessions within lamps, lamps within sites and sites overall. A missing position removes a session from the complete comparison. Report exclusions and separate radius estimates too. Positive gain in lux favors matching. A single lamp or a small pilot yields descriptive results only. Review residuals with the actual light levels and the uncertainty intervals. No automatic decision certifies accuracy.

### Measurement propagation

Before freezing, enter standard uncertainties supported by evidence. Use raw_lx for independent noise on each meter reading, background_lx for common residual subtraction error in direct lux, gain_fraction for shared relative calibration uncertainty, horizontal_m for independent radial uncertainty, lamp_height_m for the common height error and meter_height_m for station elevation uncertainty. Zero means known exactly for the analysis. Keep missing entries null. The program reports missing uncertainty instead of inventing a value.

If w is the fractional shaded time, independent equal-variance reading errors contribute a variance multiplier (1−w)² + 1 + w². Sum the multipliers across valid triplets and divide by the squared repeat count for the station mean. The scorer propagates these terms and the other supplied standard uncertainties as independent Gaussian components, reusing shared components across positions and methods. It recomputes geometric transfer, predictions and four-position MAE for 16,384 draws with seed 18122026. Invalid calibration or geometry draws stop the interval and flag it unresolved. The central 95% range is conditional on those inputs. It omits unquantified screening bias, response errors, pointing and drift beyond the documented model. Check those separately. Do not add a repeatability term again if already represented in raw_lx.

The Research page imports a separate [paired validation template](validation.csv) for quick session summaries, not the raw triplet sheet. Set position_id for each path and station and repeat for independent readings at that position. Use the same frozen prediction for repeats. The importer averages repeated errors before taking absolute values, weights stations equally within sessions, then sessions equally within environments. It excludes calibration rows. Use the dedicated CLI for hierarchical site and lamp comparisons.
