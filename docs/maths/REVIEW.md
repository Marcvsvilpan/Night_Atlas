# Which equations does Night Atlas need?

**For a short presentation, show how a reading becomes a prediction, how direction changes that prediction and how the error was scored.** Leave the rest available for questions. A working map, a lamp calibration experiment and a sky brightness estimate need different mathematics.

The [full reference](REFERENCE.md) gives a decision and a plain-language explanation beside each of the 91 numbered displays. A number can cover several related expressions. These priorities assume the [streetlamp placement study](../research/2026-12-18-calibration/README.md) is the research focus. The two papers have their own equation numbers.

| Priority | Blocks | Recommendation |
| --- | ---: | --- |
| Core | 4 | Explain 3, 5, 70 and 85. Include interpolation and normalization from the study below. |
| Model | 42 | Keep with the feature that uses it. Include a formula in a talk only when making the corresponding claim. |
| Detail | 42 | Keep for replication or theory. Expand on demand. |
| Legacy | 3 | Omit 55–57 from explanations of current predictions. Retain them for historical interpretation. |

## A three-step explanation of the experiment

**1. Predict a reading from the geometry.** Suppose a level meter reads 10 lx directly under a lamp 3 m above it. Walk 4 m sideways. The straight line to the lamp grows from 3 to 5 m. Distance alone leaves 10 × (3/5)² = 3.6 lx. The slant of the incoming light introduces another factor of 3/5, leaving **2.16 lx**. This assumes direct light from a point source with the same intensity toward both positions. The slant distance matters, even when the horizontal distance starts at zero.

**2. Let direction matter.** Suppose two adjacent stations on the same circle read 10 and 6 lx. Halfway between them, the study estimates 8 lx. A quarter of the way from the first to the second gives 9 lx. Do this across the last-to-first gap too. Then apply the distance rule along the chosen direction. A single station forces every direction to start with the same reading.

**3. Score predictions against the same targets.** If the predicted values are 5 and 7 lx and the reference values are 4 and 8 lx, the errors are +1 and −1 lx. Bias is zero, MAE is 1 lx and normalized MAE is 100 × 1/6 = **16.7%**. That is an error relative to mean target lux. It is not a detection probability or an accuracy percentage.

These numbers are teaching examples. In the actual simulation, each profile uses both the 8 and 12 m target circles, 72 bearings per circle and the tested rotations. Average the absolute errors before dividing by mean target lux. Average the resulting percentages within each optical group and then across the 12 groups. The 51 files include related optics. The simulated targets cannot establish field accuracy or total sky brightness.

## Which formulas belong in each paper?

### [Streetlamp placement study](../research/2026-12-18-calibration/paper.tex)

| Expression | Decision | Short form and reason |
| --- | --- | --- |
| Slant distance and beam angle | Keep | R is the hypotenuse of the height and horizontal distance. The angle from downward vertical is arctan(r/h). These identify the table entry. |
| Direct illuminance | Keep | E = I × h / R³. The manufacturer's candela in that particular direction supplies the simulated reference. |
| Angular interpolation | Make explicit | At fraction t along a gap from readings A to B, use A + t(B − A). This is the assumption linking the few stations to all other bearings. |
| Radial transfer | Simplify | For the main model at fixed height, predicted lux = interpolated lux × (old R / new R)³. The exponent 4.7 belongs in the alternative beam test. |
| Normalized error | Keep beside the result | 100 × MAE / mean target lux per profile. Use the same targets, weighting and units for every layout. |
| Grouping by similarity | Methods | Divide each 5 m profile by its own mean. The root mean square difference below 0.02 is one of three linking rules. Shared test or distribution identifiers also link files. |
| Gap recurrence | Appendix unless explaining optimization | To place k gaps across j angular steps, try every legal last gap g. Add its cost C(g) to the best cost for the previous k−1 gaps across j−g steps. Keep the smallest sum. This relies on uniform rotation and additive gap costs. |
| Search check and sensitivity | Keep in methods | Check the minimum by enumerating the layouts. Keep each test group out of the cost fit. Explain that radius selection was exploratory and the noise scenarios used assumed bounds. |

### [Directional study](../research/2026-12-15-directional-calibration/paper.md)

| Paper equation | Decision | Short form and reason |
| --- | --- | --- |
| 1 | Keep | Intensity toward the meter × incidence cosine / distance². This gives the same direct lux as reference 3. |
| 2 | Simplify | Use the cubed distance ratio at fixed height for the uniform model. Keep 3 + n when comparing beam shapes. |
| 3 | Keep | One shared prediction must miss two different readings by at least half their gap on average. For 4 and 8 lx, every shared prediction from 4 through 8 has MAE 2 lx. This explains a limit that adding decimal places cannot fix. |
| 4 | Simplify | Gain = error after swapping directions − error with matched directions. Positive favours matching. Keep the interval-overlap proof in the derivation. A reversal can tie if the two intervals do not overlap. |

### [Direct-light pilot](../field/GROUND-PILOT.md)

| Calculation | Decision | Reason |
| --- | --- | --- |
| Open, shaded, open | Keep | Subtract the shaded reading from the open value interpolated to the same time. Simple averaging requires equal spacing. |
| A, nominal lamp | Keep as baseline | Use the manufacturer's or documented assumed output and the original beam. This tests what happens with no meter reading. |
| B, scaled beam | Keep as control | Multiply the original prediction by measured reference / predicted reference. This isolates a change of scale. |
| C, uniform intensity | Keep as comparison | Apply equation 5 at full output. Keep the height ratio when the meter elevation changes. |
| Scoring | Keep MAE and bias first | Compare identical held-out positions. Report RMSE, tolerance, uncertainty and exclusions alongside them. Average positions within session and sessions within site before weighting sites equally. |

## Where to go beyond the core

| Question | Reference blocks | Why keep them? |
| --- | --- | --- |
| What powers the lamp and what changes after calibration? | 1–2, 4, 6 | Establish the default beam and how the reference affects upward and downward flux. |
| Where are the observer and obstacles? | 7–15 | Reproduce the map coordinates, sightlines and skyline. |
| When is the target observable? | 16–20, 42, 46–50, 58, 60–64 | Separate geometry, equipment, assumptions and planning rules. |
| How can light reach the sky or a receiver? | 21–33 | Explain the single-scattering model, one reflection and missing backgrounds. |
| How is the map drawn? | 34–41 | Explain the preview disk, shadow areas and approximate wall sampling. |
| What would a detector measure? | 43–45, 51–54 | Keep camera noise, instrument averaging and paired field contrasts separate from a direct lux reading. |
| How stable are the estimates? | 59, 65–69, 86–87, 91 | Separate numerical convergence, simulated input uncertainty and evaluation on observations. |
| What extra assumptions does the calculator use? | 71–84 | Document spectrum, detector, atmosphere, foliage, multiple scattering and sky integration. |
| Can we recover lamp strengths or choose a design? | 88–90 | Fit only identifiable parameters or state the prior. Check the chosen design on fresh draws. |

The review covers the current mathematical reference and these study methods. It preserves the solver, historical manuscripts and vendor libraries. Numerical checks test the calculations under stated assumptions. Independent field measurements are still needed to evaluate those assumptions.
