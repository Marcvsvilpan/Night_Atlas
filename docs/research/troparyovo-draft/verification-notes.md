# Verification and editorial notes

**Historical drafting record.** The manuscript was subsequently revised with code corrections and fresh checks. Current status is in [the 9 December field-validation audit](../2026-12-09-field-validation/AUDIT.md); statements below about pending access or no code changes refer to the earlier drafting session.

Prepared on 9 December 2026. The literature-informed outline was saved before the manuscript. This folder contains new documentation only; the earlier Troparyovo outline, application files, existing edits and deletions have been preserved.

## Scope

The manuscript contains the nine requested academic sections, principal equations and units, and five blank data tables focused on independent validation and supporting visual observations. The supplied study entries are Troparyovo, the original date notation and its provisional interpretation, and the 150 mm telescope aperture. The year, coordinates, times, equipment specifications and findings remain blank. Numerical constants in the methods are application settings; proposed durations and repetition counts in the procedure are recommendations, not completed observations.

## Literature access

Consensus tools were unavailable in the session inventory. The Life Science Research research router and NCBI Entrez skill were consulted. The supplied Entrez script was used to attempt a PubMed search for the Falchi paper. The request returned a network name-resolution error and no publication records. The network-enabled retry was not executed: automatic approval review failed with HTTP 422 and a response-format error. This was a review-service failure, not a determination that the request was unsafe. No alternate route was used to bypass that review.

The [existing project literature review](../../../archive/research/2026-12-03/LITERATURE.md) reports earlier publication checks. Those reports are local supporting material, not live verification by this drafting session. No new database results or full-text readings are claimed.

| Paper | Evidence available for this draft | Remaining check |
| --- | --- | --- |
| Aubé (2015) | Local review records a PubMed abstract and indexed primary-text check; title and DOI retained. | Reopen publication and confirm cited scope. |
| Falchi et al. (2016) | Local review records an earlier primary-article check; title and DOI retained. | Reopen publication and confirm cited scope. |
| Duriscoe et al. (2018) | Local review records a NOAA abstract/metadata check; title and DOI retained. | Reopen publication and confirm cited scope. |
| Hänel et al. (2018) | Local review records an author-repository check; manuscript link retained. | Reconfirm final publication metadata against the author manuscript. |
| Kasten and Young (1989) | Attribution occurs in active methods; the implemented formula was inspected. | Verify publication metadata and formula against the original article. |
| Crumey (2014) | Candidate reference and DOI occur in the earlier Troparyovo outline; broad contrast discussion only. | Verify primary text and publication metadata. |

The bibliography remains provisional pending these checks. Papers with four or more authors use the first author followed by “et al.” consistently. No numerical claim about Troparyovo is drawn from these papers.

## Implementation findings

- The interface code presents three independent planning statuses. Export/replay includes the compatibility score from 0 to 3. Some methods prose describes the aggregate without this interface distinction.
- Saved building geometry can add occlusion. Buildings do not automatically add reflecting surfaces. Imagery and transient tiles do not constitute saved survey geometry.
- The interface includes a separate provisional naked-eye estimate and regional-background input. These are distinct from local lamp radiance and do not establish telescope or binocular visibility.
- Selected UTC instants lie on a ten-minute grid. Actual field times and application time differences are recorded separately.
- Reference illuminance is direct open-ground illumination at the first lamp's ground position. Preview reflections and shadows are separate results.
- Surface transport uses mounting height; the historical direct-only reference places lamps at ground level.

## Verification scope

Application source was read without modification. Document checks cover section order, requested vocabulary exclusions, blank collection rows, equation delimiters, table structure and local link destinations. External links can be checked for structure only; remote availability remains unverified. No browser checks or numerical tests are required for these documentation-only additions. Existing test descriptions are repository evidence, not newly executed checks.

## Implementation fingerprint

The working tree contains existing modifications and untracked active code. A Git commit alone does not identify the reviewed implementation. The following SHA-256 values identify relevant files at preparation time. They are provenance records, not field measurements.

Git HEAD: 6c04028b59e646e4fc8b04194ecf1574e4aae63f

| Reviewed file | SHA-256 |
| --- | --- |
| [js/model/installation.js](../../../js/model/installation.js) | dd75b6a36dbfbc0f31dff4757e6d2aba8877636ce4d2f1685d98647c639f9228 |
| [js/model/lamp-output.js](../../../js/model/lamp-output.js) | 7c969f42bb19b7bce2da5a12258b3c677df20c78bd2b13a198c16e4c50668dc0 |
| [js/model/observing-model.js](../../../js/model/observing-model.js) | b6bd887e0c65fb9dec597bc9d5dd6e4c59593dc42ea0dbb8786ea6e47b2041ce |
| [js/model/observation-astronomy.js](../../../js/model/observation-astronomy.js) | 295d691eb51bddff8f2246868cfe082ea8c3bbd3629bb00c1a9525b594a90654 |
| [js/model/surface-sky.js](../../../js/model/surface-sky.js) | 82629bc267ca3ddfc09e2ea6e67d2dc3144fca9d8b993f80dba786cd7437bbf8 |
| [js/model/ground-photometry.js](../../../js/model/ground-photometry.js) | 710aef939df590abe0d4daacee00906fcd988c2b67ae6ecc8547ac32388d99b2 |
| [js/model/scene-geometry-adapters.js](../../../js/model/scene-geometry-adapters.js) | 79e2c45d7d0b47f45c4d56d8f501dfe62de64d55f39418e32d407ac71327aa4d |
| [js/model/research-visual-limit.js](../../../js/model/research-visual-limit.js) | b6fe90de385e40aeb1e2327f308682e8270fe2330c6ef6e1716f61611d9deccd |
| [js/ui/site-results.js](../../../js/ui/site-results.js) | e48884c6dcec9e741ecb41aef5f6d10600b55342db99559c6a4b660bb8456e42 |
| [js/ui/observing-map.js](../../../js/ui/observing-map.js) | b931bb05eb017803d093ec19a0b7cbe81d6c35ed6edd4c2661ec360be8de06b8 |
| [docs/methods/OBSERVING-MAP.md](../../../docs/methods/OBSERVING-MAP.md) | e9a5747a9cef4831367b1e29e6d7567d26ae76b994da506c5e4548fa1a46c4ec |
| [docs/methods/SCENE-GEOMETRY.md](../../../docs/methods/SCENE-GEOMETRY.md) | 03ab41ef3970dd8bb5938180c928ac68d557140f7c413510433f4c26a7abcb52 |
| [js/vendor/README.md](../../../js/vendor/README.md) | d721817c9b0c74b5d4b54024b9eb576b2282365464adcce72da8620a9068ee6f |

## Editorial refinement

Applied the Apple Design principles of clarity, hierarchy and restraint to the manuscript. Shortened repeated explanations and captions, grouped planning thresholds, and preserved all eleven display equations, original data-table rows, references and blank study entries. The edit changes documentation only; literature verification status remains unchanged.

## Accuracy-study revision

The user clarified that this is an applied validation study. The objective now quantifies error in predicted lamp-radiance changes, with ground illuminance evaluated separately when compatible measurements exist. The manuscript removes duplicate equipment, lamp and surface inventory tables, retaining five essential collection tables and scene-file provenance. DOI and manuscript identifiers replace hyperlinks.

The field protocol and CLI were inspected. The draft explicitly addresses 555 nm source compatibility, physical state differences, stable backgrounds, instrument averaging, prediction freezing, session separation, residuals, bias, MAE, paired error correlation and conditional ground validation. Confidence intervals and practical tolerances are proposed study analyses, not claimed existing CLI outputs. The manuscript does not promise that visual records or ordinary broadband readings can validate the present radiance calculation.

The earlier statement that every original table row was preserved describes the preceding editorial pass; this revision deliberately removes redundant tables at the user's request. No study measurements or findings have been added. No network retry or application-source modification was performed.

Additional inspected files (SHA-256):

docs/field/README.md: ac7a5a2f791bd97568fd1df6909424121810bdaeb9aaaa756effdfef0113a641

scripts/field-comparison.mjs: 345440309181f1a3bfb414b072c64d50a6cd04246528ccac5884f8f7d6d04b47
