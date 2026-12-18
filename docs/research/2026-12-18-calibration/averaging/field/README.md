# Two-path direct illuminance pilot

Use one [session plan](session.json) and one [blank sheet](readings.csv) per lamp and session. The pilot asks whether target error is smaller when each path keeps its own 5 m reading than when both readings are averaged. It has six positions, three open–shaded–open sequences per position and 54 raw lux values. The four target positions never enter calibration.

## Before measuring

1. Copy the two forms to a new directory. Keep the originals blank. Run the commands below from this field kit directory with Node.js 20 or later, replacing `run/` with the copy’s directory. Use distinct anonymized site, lamp and session IDs. Use `practice` for the first rehearsal, `pilot` for the six lamps across three sites and `evaluation` only for a later independent sample with a fixed protocol.
2. Select an accessible unobstructed lamp at stable output. Choose two straight paths before inspecting the light pattern. Record bearings clockwise from the same origin in degrees from 0 to less than 360. Set the allowed deviation from 90° in `perpendicular_tolerance_deg`. Use the same bearing along each path. Mark horizontal distances 5, 8 and 12 m from the pole. Enter actual radii and lamp and meter elevations in metres relative to one datum, accounting for slope. Use numbers in place of JSON nulls. If a location cannot be laid out, retain the reason in the recruitment log.
3. Record meter model, serial, specifications including range, resolution, response and uncertainty, calibration status or record location, conditions and screening checks. Document unavailable specifications explicitly. Use a level sensor, a fixed range when possible and a consistent settling time. Record lighting state, nearby sources, weather, obstacles, operator and files with geometry photographs. Synchronize clocks in UTC.
4. During practice, check whether a small matte screen shades the entire sensor from the selected lamp. Test different screen sizes and an offset screen. Document how much background is also removed. Choose an absolute limit for the difference between open readings in `max_open_drift_lx` before collecting data. The default `min_valid_repeats` is three. If a pilot justifies a different rule, specify it before a new session. Record other exclusion criteria and the target visit order in the plan. Extra JSON fields are preserved.
5. Preselect target order and reverse or randomize it across lamps. Keep the same meter position for each triplet. Keep people and equipment from casting additional shadows. A screen that also removes substantial background compromises this endpoint.

## Measure the references and freeze predictions

Fill only A05 and B05, three repeats each. For every repeat, record uncovered, shaded and uncovered readings with their separate UTC timestamps in increasing order. Use ISO UTC with seconds and optional milliseconds, such as `2026-12-18T18:24:01.250Z`. Use plain nonnegative decimal lux, a period as decimal separator and a raw data filename or record reference. Retain the original meter files. Record a reason for any excluded or missing triplet. Keep the four target sections entirely empty apart from the supplied station and repeat columns.

    node pilot.mjs freeze run/session.json run/readings.csv run/predictions.json

The tool interpolates the two open readings to the shaded time, subtracts the shaded reading and retains the signed result. It rejects overlapping usable sequences and excludes triplets above the drift limit. Each calibration mean must be positive with enough valid repeats. Each of the two reference means is transferred to every target using its actual geometry and the uniform-intensity model. For unequal reference geometry, averaging takes the mean of the transferred predictions. With identical geometry this is equivalent to averaging the two reference readings first.

Archive the plan, calibration-only sheet, code and prediction file before collecting targets. The command refuses to overwrite an existing prediction file. Its UTC timestamp, content hash and code fingerprint support auditing. They cannot prove that the targets were unseen. Preserve an independent time record if available.

## Collect targets and score

Leave the plan and all reference rows unchanged. After the freeze, fill A08, B08, A12 and B12 in the working copy. Record reasons for missing or invalid triplets without deleting rows. The sheet can be reordered. Save output under fresh names.

    node pilot.mjs score run/session.json run/readings.csv run/predictions.json > run/score.json
    node pilot.mjs summary run/score.json second/score.json > summary.json

The scorer checks the frozen inputs and code, and requires usable target timestamps after the freeze. It reports drift, direct estimates, exclusions, signed prediction errors, absolute errors and mean absolute errors in lux. The random comparator is the expected absolute error from choosing either reference with equal probability. Positive gain in lux means averaging had higher MAE than matching. Report both gains and losses.

Each position uses the mean of its valid triplets. Each target has equal weight. Missing positions yield a null score for any affected radius and for the complete four-target comparison. The summary lists incomplete sessions and averages complete sessions within lamp, lamps within site and sites equally. Keep practice, pilot and evaluation separate. Retain recruitment failures, rejected calibrations and incomplete records alongside the summary. Report the counts at each level.

These are descriptive scores. Review the position errors and signs against meter, screening and geometry uncertainty. Treat a sign that changes under plausible errors as unresolved. Repeats share calibration and environmental errors. Six lamps at three sites cannot establish performance across installations or validate a sky-brightness model.
