# Building transport and background accounting / 2

This additive numerical API reuses [shared geometry](SCENE-GEOMETRY.md) and the
existing [surface kernel](OBSERVING-MAP.md). It is not wired into the public UI or its legacy
installation serializer. Run the new regression separately:

    node tests/model/test_building_transport.mjs
    npm test
    npm run test:astronomy

## Contract for Task 4

Import buildingLightTransport, exportTransportScene and readTransportScene from
[js/model/building-light-transport.js](../../js/model/building-light-transport.js).
Input has geometry (scene-geometry/1), fixtures in the existing geographic lamp
schema, observing, altitudeDeg, azimuthDeg, optional dim, band, explicit receiver
{positionM: [east,north,up], normal: [east,north,up]}, UTC and contextId. Receiver
position includes its physical height relative to the shared frame. The unit normal
is normalized internally. The receiver and astronomical observing site are independent.

Call buildingLightTransport(input, {cells:8, subdivisions:256}). Read status before
using numbers. A supported result contains radianceWm2sr, observerLux, direct and
reflected components, per-wavelength bins, power budgets, units, model version,
settings and the complete input provenance. empiricalAccuracy remains unassessed.
inputSensitivity and calibratedPredictionInterval are separate null fields; this
release supplies neither a sensitivity envelope nor a calibrated interval.

exportTransportScene creates a separate night-atlas-transport/1 JSON envelope;
readTransportScene validates inputs. Recompute after loading. The fixture preserves
UTC and provenance exactly. Do not pass this envelope to the legacy UI importer.
The local scene contextId and every external component contextId must match. Task 4
must derive a fresh context key from UTC, observer, pointing and scene revision when
any of those change; a stale key is not independently detectable by this API.

## Radiometry and illuminance

Lamp effective lumens are watts times efficacy times both dimming factors, once.
555nm uses Q=lumens/683. Spectral mode uses caller-supplied radiant bin fractions f,
Q=lumens/(683 sum(f V)), and bin power Q f. Fractions sum to one. These are integrated
bin energies, not W/nm samples; converting measured spectra requires integration
including bin widths before calling. Wavelengths must be ordered in 380–780 nm.
The caller supplies photopic response V, filter transmission, optical depth and
single-scattering albedo at the same bins. Band provenance is mandatory. Spectral
surface reflectance requires matching bins and provenance. The synthetic spectrum
is tagged template; gray surfaces are assumed. CCT never selects a measured spectrum.

Version 2 passes radiant watts for each band directly to the shared surface calculation.
It starts direct sky integration at the lamp-height crossing. The sky and lux calculations
use the same surface positions, incident powers and visibility tests in observer-relative
coordinates. Even grids use two Gauss points per pair of adjacent cells in each dimension.
Odd grids retain midpoint sampling. The scene file format remains version 1.

The kernel computes each bin with extinction beta=tau/8000 and scales scattering
by the single-scattering albedo. The phase function remains the existing normalized
0.7 Rayleigh + 0.3 HG(g=.6) mixture. Radiance sums bin radiance times filter transmission.
Observer lux sums 683 V times incident irradiance, without the filter transmission.
It includes direct and one diffuse reflected contribution with receiver cosine and
path extinction. It is independent of glare, adaptation and detection.

Buildings are opaque shared extrusions. Saved rectangle reflectors use the existing
front-facing Lambertian convention. Buildings do not automatically acquire reflective
facades or roofs; supply finite saved rectangles for surfaces being assessed. The sky
kernel includes upward direct light and one bounce, with lamp-to-surface,
lamp/emitter-to-atmosphere and sightline occlusion. The lux solver also checks saved
rectangles on receiver paths. No extra bounce is enabled.

The budget lists emitted, intercepted, reflected and surface-absorbed watts. The
residual combines unintercepted power with lamp-path atmospheric absorption; it is
not a measured escape flux. Interception above source power is rejected. Overlapping
or poorly resolved reflectors can remain inaccurate even if this bound passes.

## Supported domain and verification

This experimental API supports >=10 degree sightlines and horizontal source
distances from 100 through 30,000 m in its shared frame, tau<=.3, an 8 km
homogeneous slab and observer at frame z=0. These explicit restrictions differ
from the public directional/surface kernels, which have no source-distance cutoff.
Arbitrary sky observer heights are explicitly unsupported in this release. Receiver
lux has an independent height/orientation; point-lamp separation below 1 m is rejected.
Unknown building heights and sources/receivers inside solids are unsupported.
Near-source cases at 1, 10, 50, 99 and 99.99 m are explicitly rejected as
unsupported_near_source. No near-field extension is claimed. Point emitters close
to a sightline or reflector still require scene-specific refinement; supported is a
model-domain status, not a convergence or empirical-accuracy certificate.

The [synthetic fixture](../../tests/fixtures/transport-v1.json) uses a
120 W, 130 lm/W lamp at 10 m, upward fraction .14, an 8 m square at reflectance .2,
tau=.05, and a 60 degree northward sightline. No seed is used.
The 8 × 8 grid with 256 intervals gives 1.947908636e-9 W m^-2 sr^-1.
The 16 × 16 grid with 1,024 intervals gives 1.947919333e-9, a relative
difference of 0.000549% (limit 0.001%).
Emitted, intercepted and reflected powers are 22.8404099561 W,
4.3176893510 W and 0.8635378702 W. Reflection and budget identities use 1e-10 relative tolerance.
Independent angular hemisphere flux integrates to .14 and .86 within 1e-9 relative.
In vacuum, the 32 × 32 result agrees with independent angular integration of the square to within 0.00002%.
Tests cover analytic inverse-square receiver illuminance, receiver reversal, building
shadows, source additivity, all-off and zero-scattering limits, monochromatic/spectral
equivalence, three-bin photopic normalization, filter attenuation and JSON recomputation.

## Total sky accounting and field-data inventory

[total-sky-background.js](../../js/model/total-sky-background.js) sums local direct
and reflected radiance with five mandatory external records: regional, airglow,
starlight, lunar, twilight. Each must provide status, radianceWm2sr, units exactly
W m^-2 sr^-1, the complete matching band, contextId and provenance {kind, source,
component}. component must equal its exclusive component name. Regional additionally
requires includesLocalSources:false. true returns double_counting_rejected; omission
returns unassessed. Missing records return missing_component and no total. Explicit
zero is accepted only with the same provenance requirements. These are supplied
observed/modeled components, not invented natural or lunar brightness predictions.

Required field inputs remain: surveyed footprint coverage and heights; receiver and
lamp coordinates and elevations; fixture spectra and angular photometry at actual
operating settings; surface spectral reflectance/BRDF; atmospheric spectral extinction,
single-scattering albedo and phase measurements; calibrated directional sky spectra;
regional estimates with documented exclusion of local lamps and other components;
airglow/starlight/lunar/twilight estimates matched in UTC, direction and passband;
filter response and calibration uncertainties; paired exposures with instrument and
weather metadata. Independent held-out observations are required before estimating
prediction intervals. Numerical convergence does not supply physical uncertainty.
