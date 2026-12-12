# Scientific corrections

## Historical Moscow report

The Russian-language DOCX is preserved as a historical record. It describes a winter 2022–23 comparison of five district polygons and a qualitative park-edge to interior pattern. Its reported district means and hotspot values are withdrawn from the current project's quantitative findings until the underlying observations can be reproduced. The document gives no georeferenced line or sampling intervals for a reproducible transect. [Historical report](../../archive/Вильпан%20Марк.docx)

| Location in the report | Correction |
| --- | --- |
| Methods §§2.1–2.3 and Results §3 | Five to seven scenes are described without granule identifiers, platform and acquisition timestamps, definitive import and projection settings, quality masks, background regions, district polygons or mosaic weights. Verification requires these files and steps plus per-scene and district statistics with sample counts. |
| Figure 1 | The screenshot shows Saxony-Anhalt selected and a 2024 Bortle panel. It should not be used to document the Moscow granules or their calibration. |
| Figure 2 and §2.3 | The legend uses zenith sky brightness in magnitude per square arcsecond. DNB records upward radiance in nW cm⁻² sr⁻¹. The 5, 15 and 50 radiance cutoffs may at most describe numeric classes if their inclusion rules and source data are documented. They do not determine natural darkness, horizon glow, newspaper readability or glare. |
| Figure 3 and §2.4 | The regional image and visual comparisons offer context. Reproduction requires computation from archived rasters and masks. Validation requires calibrated observations of the relevant quantity. |
| Results §3 and conclusions | Claims assigning hotspots or district differences to glass, lamp designs, traffic or particular facilities are hypotheses. DNB radiance alone cannot establish dominant external skyglow at the park, lighting at an organism, ecological damage, or the effectiveness of a lighting policy. |

The §2.3 title *A simplified model of all-sky artificial sky glow derived from VIIRS Day/Night Band data* belongs to Duriscoe et al. (2018). The paper uses an atmospheric model calibrated with ground-based sky photometry. Falchi et al. (2016) estimated the prevalence of light-polluted skies using a separate model. The annual trends quoted in §1.2 should instead be sourced to Kyba et al. (2017), who measured 2.2% annual growth in lit area and 1.8% annual growth in total DNB radiance from 2012 to 2016. [Duriscoe et al.](https://repository.library.noaa.gov/view/noaa/21007) · [Falchi et al.](https://pmc.ncbi.nlm.nih.gov/articles/PMC4928945/) · [Kyba et al.](https://repository.library.noaa.gov/view/noaa/24734)

The Kholodov et al. (2019) bird-lighting reference gives pages belonging to I. V. Mekhanikova's Lake Baikal amphipod paper in the cited issue. The bird-lighting statements need a verified replacement source. This correction is specific to the given reference. A comprehensive bibliography check is still needed. [Publisher issue](https://sciencejournals.ru/view-issue/?j=zool&n=9&v=98&y=2019)

## Interpretation of the paired simulation

The bundled corridor tests a fixed synthetic scene. Its building comparison distinguishes direct occlusion from diffuse reflection across all enabled surfaces. Its seasonal comparison changes a single gray ground-reflectance parameter throughout the domain. Field measurements are required for ground illuminance and directional escape. Satellite screening can help select field sites and characterize footprint-scale radiance patterns.

Before comparing snow and snow-free VIIRS observations, pin the platform, collection, product and layer. Distinguish actual retrievals from gap-filled values. Check quality flags, view direction, footprint support, cloud and lunar conditions, aerosol, snow coverage and lamp schedules. Use nighttime radiance computed with the observation's spectral response, viewing geometry, footprint and atmospheric treatment. The current cone total is in lumens, integrated over a finite plane and angle range. Snow may change the reflected artificial signal even after a product corrects reflected lunar light. Snow-to-bare ratios cancel only shared multiplicative factors and retain effects from additive backgrounds, changing transmission or source mixtures, and footprint differences. [NASA Black Marble Collection 2 guide](https://landweb.modaps.eosdis.nasa.gov/data/userguide/BlackMarbleUserGuide_Collection2.0_20241203.pdf)
