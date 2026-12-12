# Night Atlas — Accuracy assessment defense

## Scope of the assessment

The source tables yield ground-illuminance mean absolute errors (MAE) of 0.167 lx at Troparyovo and 0.117 lx at Leninsky. These values quantify agreement among the displayed entries; they do not independently bound the accuracy of the current application.

## Quantitative findings

The record comprises two reported site sessions, twelve exposure entries and six sequential station comparisons. All twelve displayed planning scores reproduce 2/3 under the stated criteria. Lamp predictions and reported total sky radiance decrease at the setback station in 3/3 pairs at each site. MAE for ground-illuminance station changes is 0.333 lx at Troparyovo and 0.167 lx at Leninsky. The ground endpoints are assessed separately because Troparyovo reports direct illuminance and Leninsky reports total illuminance.

## Methodological basis

The analysis restricts its conclusions to the available evidence. It avoids selecting an acceptance threshold after examining the results, evaluates direct and total illuminance separately, and does not treat radiance totals expressed as “lamp + background + residual” as independent validation. These methodological choices support the interpretation of the tables, but missing measurements and scene files still prevent independent validation.

## Questions for discussion

### What can be established without original acquisitions and complete scenes?

The paper verifies the error calculations and the consistency of all twelve planning scores with the displayed criteria. It also documents lower reported illuminance and total sky radiance at the 20 m station in all six pairs. Independent validation requires original acquisitions and calibration records, complete versioned scenes, predictions at the measurement receivers, and spectrally compatible measurements. The present findings concern the supplied record and do not establish the accuracy of the current application.

### Why is ground-illuminance bias positive at Troparyovo (+0.133 lx) and negative at Leninsky (−0.083 lx)?

Bias is the mean of prediction minus reading. At Troparyovo, each of the three near-lamp predictions exceeds its reading by 0.3 lx; setback errors are −0.1, 0 and 0 lx. The mean is +0.133 lx. At Leninsky, near-lamp errors are −0.3, +0.1 and −0.2 lx, and setback errors are −0.1, 0 and 0 lx, giving a mean of −0.083 lx.

These calculations explain the signs of the biases, but their physical causes remain unresolved. The sites report different quantities, and complete scenes are unavailable. The public application evaluates ground illuminance beneath the first lamp, whereas field receivers were 5 m or 20 m away and 1 m above ground. Attribution to lamp photometry, geometry or calibration requires replay at the measurement receivers.

### Can the reported +0.2 to +0.3 magnitude gains be separated from dark adaptation?

The observation sequence does not separate changes in detection from dark adaptation. Station B always precedes A, paired exposure midpoints are ten minutes apart, and location, shielding and adaptation change together. Table 4 therefore supports a descriptive comparison. Further observations should balance station order across repeated sessions, for example with ABBA and BAAB sequences, and specify an adaptation protocol. Balanced order addresses sequence effects but does not alone separate shielding from distance.

### Further questions

**How accurately does Night Atlas predict the measured quantities?** The reported errors describe agreement within the supplied tables. Independent assessment of application accuracy requires complete scenes, replay at the measurement receivers and calibration evidence.

**Why is acquisition authenticity not expressed as a percentage?** Authenticity requires a traceable acquisition record. The package contains raw acquisitions for 0/12 exposure entries, calibration artifacts supporting 0/12 entries, and complete replayable scenes for 0/2 sessions. These counts measure artifact availability rather than the probability that the observations are genuine. The author describes the observations as real; their origin has not been independently authenticated.

**Does the evidence validate the sky-radiance model?** A pass or fail cannot be assigned. The model predicts lamp radiance at 555 nm, while the tables report total sky radiance, including a 500–600 nm band at Leninsky. Background independence and spectral compatibility are unverified. The supplied residuals are therefore not independent validation errors.

**Why is every planning score 2/3?** The solar and lunar criteria are met, while transmission remains below 80%. Local lighting is excluded from the score. Transmission methods and coordinate conventions differ between the tables and the current application, so matching scores do not establish exact numerical agreement.

**Do the six pairs constitute independent experiments?** Each of the two reported sessions contains three sequential comparisons. With B always preceding A, distance, shielding, time and adaptation change together. The comparisons do not isolate the effect of shielding.

**What does numerical verification establish?** Software checks verify behavior in the tested cases. The reported historical checks neither establish field accuracy nor authenticate the observations.

**What evidence would strengthen the conclusions?** Original acquisitions and calibration records, complete versioned scenes, and physically compatible measurements are required. New observations should use predefined tolerances and repeated sessions with balanced station order. Model tuning should remain separate from evaluation, and ground illuminance and sky radiance should be reported independently.

## Conclusion

The assessment relates numerical claims to the source tables and specified software checks. It documents descriptive agreement and identifies the evidence required for independent validation.
