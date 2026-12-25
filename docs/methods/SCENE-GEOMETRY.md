# Shared scene geometry / 1

The pure modules are [scene-geometry.js](../../js/model/scene-geometry.js) and
[scene-geometry-adapters.js](../../js/model/scene-geometry-adapters.js).
The optional geometry record uses scene-geometry/1 within existing v2 scene envelopes.
Legacy paired v1/v2 imports preserve their selected state, UTC and background records.
geometryForScene(scene, observing) explicitly migrates rectangles; assign its returned
record to scene.geometry to persist it. Rectangles are not inferred closed buildings.
Exports recompute results; imported cached results are not trusted.

## Coordinates and persistence

The frame specifies longitudeDeg, latitudeDeg, originHeightM, verticalDatum and source.
toEnu converts WGS84 ECEF coordinates to East-North-Up. Extrusions use a local flat
vertical: ground/roof heights do not include ellipsoid curvature sag. Supported datums
are local_assumed and WGS84_ellipsoid. There is no geoid or terrain conversion.
observing.z_ground is datum-relative ground elevation; h_observer is instrument height
above it, both metres. Legacy defaults are zero for compatibility. Astronomical elevationM
remains separate; assumed local heights do not establish surveyed astronomical altitude.

Buildings contain stable id, footprint [eastM,northM] vertices, baseM relative to the
frame origin, heightM, heightProvenance, and source. Winding is irrelevant; closing
vertices are normalized. Holes, sloped roofs, overhangs and terrain are unsupported.
Height provenance is measured, osm_tagged, estimated_default or unknown. Unknown requires
null height; other categories require positive height. Defaults must be identified as
estimated_default. Legacy preview heights without provenance are treated as estimates,
never measurements. Missing heights are not filled with an arbitrary value.

## Handoff contract for Task 3

Validate records before querying. intersectRay normalizes direction and returns the
nearest wall, roof or base hit, or null. A ray rising from below a raised building can strike its underside. Ties use lexical building ID. intersectSegment excludes
endpoint contact and cannot hit geometry beyond the endpoint. Interior starts are flagged.
The deterministic tolerance is 1e-6 metres. Grazing contacts count as hits. Upward departure
from a roof does not self-block; inward boundary departure does. Parallel wall rays are
resolved through polygon edges. No refraction or curvature horizon correction is included.

targetObstruction returns status, blockerId, hitPoint and clearanceElevationDeg. Status
is unobstructed, building_blocked, below_horizon (altitude <=0) or unsupported. Interior
observers return unsupported with observerInside and a reason. Unknown heights make
queries unsupported conservatively even if their footprints lie in another direction.
Clearance means target altitude minus the skyline at its azimuth. It is not angular
separation from the nearest wall. Height edits require recomputation; there is no cache.

skylineProfile samples [0,360) uniformly, default 360 samples. Narrow obstacles between
samples can be missed; target queries use the exact azimuth. Angles are degrees above
horizon and clockwise from true north. Scene results expose obstruction separately from
planning scores. Task 3 can present this contract without changing planning/detection math.

## Adapters and limitations

Saved rectangles retain their source and reflection parameters. Buildings add opaque
occlusion, not new sky reflection physics. Sky calculations have no active-source distance cutoff
and >=10 degrees for sightlines. Positive lower elevations supported by obstruction
queries do not extend the radiance model. Historical runs retain old coordinate arithmetic.

The ground preview accepts shared records or legacy geographic rings. Point shadows
and perimeter hits use shared segments. For disk totals and upward visibility, the preview
projects footprint spans at 384 bearings, including raised bases. The ground plane is flat.
Only vertical facades contribute reflected light. Roofs and undersides absorb their share.
Missing heights set geometryStatus to unsupported and leave the preview incomplete. Imported geometry takes precedence over transient tiles. Browsing
map tiles never silently changes saved geometry. Tile coverage is not a building survey.
No new height editor or obstruction UI is included.

## Verification

Synthetic building spans 10–20 m north, width 10 m, height 12 m, observer 2 m. Tests use
1e-8 assertion tolerances and 1e-6 m geometry tolerance; no stochastic seeds. Cases cover
clear rays, wall/roof hits, height edits, boundaries, interior starts, finite segments,
skyline, unknown heights and legacy/new JSON export/reload recomputation. Numerical checks
do not establish empirical accuracy. Playwright is unavailable locally; browser export,
import, observer relocation and preview checks remain manual.
