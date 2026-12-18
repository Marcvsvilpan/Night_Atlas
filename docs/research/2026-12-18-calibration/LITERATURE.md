# What can a few streetlight readings tell us?

Targeted evidence review · 18 December 2026 · Night Atlas

## What this study can contribute

Road lighting researchers already reconstruct illuminance from sparse readings and calibrate simulation models against field data. Night Atlas can ask a narrower question. **Given a fixed measurement budget around one lamp, how much does the choice of direction change the error at other locations?** A useful answer reports which beam patterns defeat a proposed rule, how often the rule loses on the tested profiles, and how much additional information a second reading buys.

The earlier Moscow observations motivate that question. Neither location sampled two directions. An angular sweep of manufacturer data tests a model under controlled assumptions. It cannot establish how common any pattern is on Moscow streets. Ground illuminance alone also leaves astronomical sky brightness unresolved.

## Closest comparisons

| Study and evidence examined | What the authors tested | Consequence for Night Atlas |
|---|---|---|
| [Yao, Wang, Uttley & Zhuang, 2018](https://doi.org/10.3390/app8091646), full text, figs. 9–11 and table 2 | Nine selected points between luminaires supplied longitudinal and transverse models. The authors compared reconstructed grids with simulated scenes and two measured roads in Shenzhen. | Sparse road reconstruction has precedent. Their grid, quantity of interest and error summaries differ from single-source transfer. Their percentages cannot rank our method. |
| [Ogando-Martínez et al., 2020](https://doi.org/10.3390/infrastructures5010002), full text, figs. 2 and 9 and tables 5–8 | A Spanish road case used a 6 × 20 illuminance grid and separate luminance data. Calibration addressed lamp maintenance and pavement reflection in stages. | Separate errors in source strength, angular pattern and surroundings. A single scale factor can match the reference while missing the beam elsewhere. |
| [Medina, Avrenli & Benekohal, 2013](https://doi.org/10.3141/2384-07), [institutional abstract](https://experts.illinois.edu/en/publications/field-and-software-evaluation-of-illuminance-from-led-luminaires-/) | They compared AGi32 predictions from manufacturer photometry with field measurements. Discrepancies varied by fixture and position. | Treat manufacturer values as a computational reference. Retain separate errors by direction and distance even when the average is small. No effect size was extracted from the abstract. |
| [Manohar, Brunton, Kutz & Brunton, 2018](https://doi.org/10.1109/MCS.2018.2810460), [author preprint](https://arxiv.org/abs/1701.07569) | The authors learned a low-dimensional basis and used pivoted QR factorization to place sensors for reconstruction in other domains. | Sensor optimization has precedent. A learned placement method should be trained on separate patterns, then compared with simple layouts at equal cost. Its benefit here remains an empirical question. |

### Why a directional reversal matters

Sorting two predictions and two targets into the same order minimizes the sum of absolute differences. This follows from the one-dimensional exchange argument for convex costs in [Peyré's course notes, §1.1](https://optimaltransport.github.io/slides-peyre/CourseOT.pdf#page=3). With absolute loss the optimum can be nonunique.

In the earlier Night Atlas derivation (equation 4), the size of the advantage is the length of overlap of the two intervals in lux. For example, predictions of 2 and 4 against targets of 5 and 6 give the same mean absolute error of 2.5 lx in either order. If the targets become 3 and 5, sorting saves 1 lx. Thus a change in which path is brighter can produce a loss **or a tie**. Counting reversals alone overstates the number of strict losses.

The exchange argument and triangle inequality are established mathematics. The application here is to explain why an angular calibration rule fails despite exact geometry. Sorting by the true target readings is a retrospective diagnostic. Those readings would be unknown when selecting a location.

## Sources of uncertainty

| Question | Evidence | Check or reporting rule |
|---|---|---|
| When is a point-source model credible? | [CIE S 017:2020, term 17-25-104](https://cie.co.at/eilvterm/17-25-104), note 1, and [Jacobs et al., 2015](https://tsapps.nist.gov/publication/get_pdf.cfm?pub_id=918711), §9. The distance required for a useful approximation depends on geometry, emission angle and beam width. | State the vertical gap and horizontal radius. Treat estimates for extended lamps as conditional, particularly near the fixture. |
| Can we interpolate angular tables? | [CIE 140:2019](https://doi.org/10.25039/TR.140.2019), public summary, accepts linear interpolation for intensity tables. [Dubnicka, Lipnicky & Gasparovsky, 2019](https://files.cie.co.at/x046_2019/x046-PO167.pdf#page=7), conclusions, found that local peaks and angular resolution influence errors. The CIE proceedings label this contribution as unreviewed. | Keep native angle spacing in the provenance. Interpolation creates more evaluation directions without adding independent observations. Test sensitivity to resolution before interpreting small gains. |
| What does simulation uncertainty cover? | [JCGM 101:2008](https://doi.org/10.59161/JCGM101-2008) explains how assumed input distributions propagate to an output. [EN 13201-4:2015, public excerpt](https://cdn.standards.iteh.ai/samples/30555/cf6a9c1c65f940bf8b8862aedad86bff/SIST-EN-13201-4-2016.pdf#page=14) identifies detector placement as an uncertainty source. | Model shared meter gain separately from reading noise and position errors. Report percentiles under assumed scenarios. Field coverage requires independently justified error distributions. |
| Which units should be held out? | [Roberts et al., 2017](https://doi.org/10.1111/ecog.02881) show how dependence undermines random splits and discuss matching blocks to the intended prediction task. This is general validation guidance from ecology. | For transfer to unfamiliar optics, group scaled copies and closely related profiles before splitting. Hold out entire groups. For transfer to unfamiliar sites, the appropriate unit is a site. |

## How to compare measurement budgets

1. Define the target set and loss before selecting reference positions. Keep the same targets across methods. Report absolute errors in lux and a scale-adjusted score when comparing lamps of different output.
2. Compare a proposed placement with a randomly chosen reference and a simple evenly spaced layout where applicable. Crossing two paths deliberately answers a different question from choosing a reference at random.
3. Give each method the same input information. Two references used to predict two paths cost two readings, even if each prediction uses only one. Report the cost of obtaining a manufacturer file or knowing fixture orientation as a separate information requirement.
4. Report the spread across distinct optics and identify cases where more readings hurt. A minimum reading count only has meaning for a stated target region, tolerance, model class and success rate.

## Search record and limits

On 18 December 2026 a targeted English-language web search followed the two road-lighting citations in the existing manuscript and searched for adjacent methods and counterexamples. Representative queries were `street lighting illuminance distribution reconstruction sparse samples measurement grid road lighting Yao`, `street lighting optimal sensor placement sparse reconstruction illuminance sensor locations positioning estimation streetlights`, `"data-driven sparse sensor placement" Manohar reconstruction QR SIAM`, `site:optimaltransport.github.io sorting 1D matching convex cost assignment Peyre`, `site:cie.co.at calculations road lighting interpolation 140`, and `field uncertainty evaluation road lighting influence measurement errors position illuminance street instrument uncertainties model`. Follow-up title and DOI searches checked metadata, validation guidance and public standards summaries.

Priority went to original studies, author copies, standards bodies and technical material with a visible method or claim. Indoor energy controls, traffic detection and luminaire placement address different objectives and were excluded from direct comparisons. The papers on sparse sensing and blocked validation support study design only. The review used the topic grouping and comparison rules in [PaperOrchestra's outline](https://github.com/google-research/paper-orchestra/blob/4e3c0c0a9a8407653d751ca9f44e77dd7498e01b/methods/prompts/outline_agent.py) and [literature prompts](https://github.com/google-research/paper-orchestra/blob/4e3c0c0a9a8407653d751ca9f44e77dd7498e01b/methods/prompts/literature_review_agent.py). Codex searched and checked sources directly. This was a targeted search with a single screening pass. It cannot establish priority, exhaustive coverage, standards compliance or superiority to any untested method.
