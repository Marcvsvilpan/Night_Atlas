# Night Atlas mathematical reference

Follow one lamp through equations 1–4 for direct lux, 28–30 for reflected light and 21–23 for the sky. Use equations 12–20 to find the target, then 61–64 and 92–94 for the observing forecast. A measured beam reference uses 5–6. The street preview and research experiments have their own calculations. The numbering preserves earlier links. Angles are in degrees at input and radians inside trigonometric functions. Symbols are local to each section. Each display names its source, derivation, adaptation or project assumption.

## Lamp output and angular photometry

Sources: js/model/planner-physics.js, js/ui/calculation.js, tests/model/test_planner_physics.mjs, js/model/lamp-output.js, js/model/ground-photometry.js, js/model/surface-sky.js, js/ui/atlas-inspector.js, tests/model/test_calibration.mjs.

The electrical power P times the efficacy eta gives luminous flux before dimming. The fixture and scene output fractions are d_l and d_c. The uplight fraction is u. Below the lamp, mu is the cosine of the angle from straight down. For lux, use lumens in place of Q in equation 2 to obtain intensity in candela. For sky radiance, divide lumens by 683 to obtain radiant watts under the single-wavelength assumption. A real lamp has a spectrum.

**Model (1–2)** Multiply lamp power by efficacy and dimming to get lumens. For the 555 nm model, convert to radiant watts and split the output into uniform uplight and a downward cosine beam.

$$
\begin{gathered}
d=d_l d_c\ \text{if enabled, else }0,\qquad \Phi=P\eta d,\qquad Q=\Phi/683\\
I_\uparrow=\frac{Qu}{2\pi},\quad I_\downarrow(\mu)=\frac{Q(1-u)(n+1)}{2\pi}\mu^n
\end{gathered}
$$

**Adaptation** The [BIPM candela definition](https://www.bipm.org/en/si-base-units/candela) fixes 683 lm/W at 540 THz. Night Atlas approximates the lamp by a 555 nm line. New scenes assume [Lambert’s cosine law](https://cie.co.at/eilvterm/17-24-062) below the lamp (n = 1), or constant intensity (n = 0) after a direct reading. Earlier scenes and the original pilot use n = 1.7 for nominal lamps. Integrating over [solid angle](https://cie.co.at/eilvterm/17-21-044) gives a hemisphere average of 1/(n+1) for the cosine power, so the two beams return the stated flux.

## Ground illuminance

Sources: js/model/ground-photometry.js, js/model/installation.js, scripts/cli/ground-pilot.mjs, tests/field/test_ground_pilot.mjs.

For a lamp above the receiver, let R be the slant distance and mu the incidence cosine. Use d from equation 1 for the output fraction. E is illuminance in lux, h the vertical separation between lamp and receiver, and r the horizontal offset. The planner sums direct light at the observer. New scenes use local east and north coordinates and subtract observer ground elevation and receiver height from each lamp elevation plus mounting height. Legacy scenes retain their flat offsets. Paired comparisons keep the ground receiver beneath the first baseline lamp. An upward-facing receiver records zero contribution from a lamp at or below its height. A coincident point source gives no estimate. This helper excludes shadows and reflection.

**Core (3)** At fixed intensity, a level meter receives less light when the lamp is farther away or more oblique. Here h is the lamp height above the meter. Use the intensity in candela aimed toward the meter. The extra factor h/R comes from the angle.

$$
R=\sqrt{r^2+h^2},\quad \mu=\frac{h}{R},\qquad E=\frac{I_v}{R^2}\,\mu=\frac{I_v h}{R^3}\quad (h>0)
$$

**Source** [CIE S 017:2020, 17-25-104](https://cie.co.at/eilvterm/17-25-104) gives the photometric distance law for a point source. On a horizontal meter the incidence cosine is h/R.

**Model (4)** For each lamp, divide the downward flux by the squared distance and apply the beam and meter angles together. The beam contributes n powers of the cosine and the meter contributes one.

$$
\begin{gathered}
E_l(r)=\frac{(n+1)\Phi(1-u)}{2\pi R^2}\mu^{n+1},\qquad E_{\rm scene}=\sum_l E_l\\
\frac{E_l(r)}{E_l(0)}=\left(\frac{h}{R}\right)^{n+3}
\end{gathered}
$$

**Derivation** Substitute equation 2 into equation 3. At fixed height, doubling the slant distance gives one sixteenth of the lux for n = 1 and one eighth for n = 0. These predictions distinguish the two assumptions at a second measurement point.

A lamp can instead use a direct illuminance reading at full output. Measure horizontal lux E_ref after subtracting background and excluding reflected light. Record the horizontal offset r_ref and the vertical distance h_ref from meter to lamp. The simpler model assumes constant intensity below the lamp, equivalent to n = 0. Use R_ref for the slant distance at the meter. It predicts illuminance elsewhere using only projection, distance and dimming. For example, take h = 3 m, r_ref = 0 m, r = 4 m and a direct reading of 10 lx. At full output R grows from 3 to 5 m, giving 10 times (3/5) cubed, or 2.16 lx. Directional beams can break this assumption.

**Core (5–6)** Infer constant downward intensity from a full-output reading. At equal height the new lux scales as the cube of the slant distance ratio. Preserve nominal upward lumens when recalculating the upward fraction.

$$
\begin{gathered}
I_0=\frac{E_{\rm ref} R_{\rm ref}^3}{h_{\rm ref}}\\
E=d\,E_{\rm ref}\frac{h}{h_{\rm ref}}\left(\frac{R_{\rm ref}}{R}\right)^3\\
\Phi_{\downarrow}=2\pi I_0,\quad \Phi_{\uparrow}=P\eta u,\quad u_{\rm eff}=\frac{\Phi_{\uparrow}}{\Phi_{\downarrow}+\Phi_{\uparrow}}
\end{gathered}
$$

**Derivation** Solve equation 3 for the reference intensity and reuse it at the new position. Integrating over the lower hemisphere gives downward lumens. The reading constrains only the downward beam.

The two fluxes here refer to full output. Calibration preserves nominal upward lumens and updates downward light, including light incident on reflecting surfaces. One reading cannot establish beam shape or sky radiance. Check this assumption at another position. Use measured angular tables for strongly directional fixtures.

The field pilot first predicts nominal lux from equation 4. It scales this prediction by the ratio of measured to nominal lux at the reference. It also predicts from equation 5 with uniform intensity. All three predictions are fixed before scoring the other positions. The original protocol uses n = 1.7 for the first two. The optional --planner setting selects n = 1 to match new scenes.

## Coordinates and geometry

Sources: js/model/scene-geometry.js, js/model/scene-geometry-adapters.js, js/model/study-geometry.js, js/model/atlas-utils.js.

For a zero-length segment, use the distance to its single endpoint. WGS84 coordinates are transformed to a local East-North-Up frame; C denotes metres per degree in the flat preview. In equations 7 and 8, phi is latitude, lambda is longitude and subscript 0 marks the origin. Here a is the equatorial radius and e the ellipsoid eccentricity. The building preview uses the shortest longitude difference across the antimeridian. Overlay centering averages vertex longitudes relative to the first vertex and constrains the center latitude to 85 degrees north or south.

**Detail (7–8)** Convert longitude, latitude and height to Earth-centred metres. Subtract the origin and rotate the differences to east, north and up. N is the prime vertical radius and b is the horizontal radius.

$$
\begin{gathered}
N=\frac{a}{\sqrt{1-e^2\sin^2\phi}},\quad b=(N+h)\cos\phi\\
x=b\cos\lambda,\quad y=b\sin\lambda,\quad z=[N(1-e^2)+h]\sin\phi\\
p=\Delta x\cos\lambda_0+\Delta y\sin\lambda_0,\quad E=-\Delta x\sin\lambda_0+\Delta y\cos\lambda_0\\
N_{\rm local}=\Delta z\cos\phi_0-p\sin\phi_0,\qquad U=\Delta z\sin\phi_0+p\cos\phi_0
\end{gathered}
$$

**Source** [ESA Navipedia, ellipsoidal coordinates, eqs. 1–2](https://gssc.esa.int/navipedia/index.php/Ellipsoidal_and_Cartesian_Coordinates_Conversion) with the [WGS 84 ellipsoid](https://proj.org/en/stable/usage/ellipsoids.html). The equatorial radius is 6,378,137 m. [ESA Navipedia, ECEF to ENU, eq. 6](https://gssc.esa.int/navipedia/index.php/Transformations_between_ECEF_and_ENU_coordinates) gives the rotation. Night Atlas uses ground elevation and receiver height for the observer’s vertical coordinate.

**Detail (9)** For the local map approximation, longitude spans less ground toward the poles. The overlay centre is a vertex average, so adding vertices can move it.

$$
x\simeq C\cos\phi_0\Delta\lambda_{deg},\quad y\simeq C\Delta\phi_{deg},\quad \bar{\mathbf{p}}=N^{-1}\sum_i\mathbf{p}_i
$$

**Adaptation** The preview uses a local [equidistant cylindrical projection](https://proj.org/en/stable/operations/projections/eqc.html) with 111,320 m per degree. The vertex average is a map centring rule.

**Detail (10)** Compute a footprint area by summing signed triangles around its boundary. Close the polygon by returning to the first vertex. Take the absolute value once at the end.

$$
A=\tfrac12\left|\sum_i(x_i y_{i+1}-y_i x_{i+1})\right|
$$

**Source** [Braden (1986), The Surveyor’s Area Formula](https://doi.org/10.1080/07468342.1986.11972974) derives the shoelace sum from signed triangle areas. Taking the absolute value removes the winding direction.

**Detail (11)** Project the point onto the line, then limit the result to the segment. A value of q outside the segment becomes 0 or 1, selecting the nearer endpoint.

$$
\begin{gathered}
\mathbf s=\mathbf b-\mathbf a,\qquad \mathbf w=\mathbf p-\mathbf a\\
q=\operatorname{clip}_{[0,1]}\frac{\mathbf w\cdot\mathbf s}{\mathbf s\cdot\mathbf s},\qquad d=\|\mathbf w-q\mathbf s\|
\end{gathered}
$$

**Derivation** The nearest point on the line has a perpendicular residual. Clamp the projection to the segment as in [JTS, Distance.pointToSegment](https://github.com/locationtech/jts/blob/master/modules/core/src/main/java/org/locationtech/jts/algorithm/Distance.java). If both endpoints coincide, use that point.

## Ray obstruction and skyline

Sources: js/model/scene-geometry.js, js/model/surface-sky.js.

a and A denote altitude and azimuth. The obstruction calculation requires a height for every building. A ray travelling up from below an elevated building can meet its base before reaching a wall or roof.

**Model (12)** Start at the observer and move t metres along a unit direction. Azimuth runs clockwise from north. The last coordinate gives the vertical rise per metre.

$$
\mathbf{v}=(\cos a\sin A,\cos a\cos A,\sin a),\quad \mathbf{r}(t)=\mathbf{o}+t\mathbf{v}
$$

**Source** [ESA Navipedia, local direction cosines, eq. 9](https://gssc.esa.int/navipedia/index.php/Transformations_between_ECEF_and_ENU_coordinates) gives the east, north and up components for azimuth measured clockwise from north.

**Detail (13–14)** Skip parallel cases. Keep the nearest forward hit within the wall length and height, allowing for numerical tolerance. Wall cross products are horizontal determinants.

$$
\begin{gathered}
t_{\rm plane}=\frac{(\mathbf c-\mathbf o)\cdot\mathbf n}{\mathbf v\cdot\mathbf n},\quad
\mathbf w=\mathbf a-\mathbf o,\quad D=\mathbf v\times\mathbf s\\
t_{\rm wall}=\frac{\mathbf w\times\mathbf s}{D},\quad
q_{\rm wall}=\frac{\mathbf w\times\mathbf v}{D},\quad 0\le q_{\rm wall}\le1
\end{gathered}
$$

**Derivation** Insert equation 12 into the plane constraint. For a wall, take determinants with the edge and the ray to find distance t and position q along the edge.

**Model (15)** Subtract the highest roof angle in the target direction from its altitude. The skyline starts at zero. An actual ray test determines obstruction.

$$
a_{\rm clear}=a-a_h,\qquad a_h=\max\bigl(0,\max_j\operatorname{atan2}(z_j-z_o,d_j)\bigr)
$$

**Night Atlas** The skyline uses the highest roof angle along the bearing. It starts at zero and reaches 90 degrees beneath a higher roof. A separate ray test checks actual obstruction.

## Astronomy and transmission

Sources: js/model/messier-catalogue.js, js/model/observation-astronomy.js, js/model/observing-model.js, js/vendor/astronomy-engine.js, js/vendor/README.md.

Fixed targets use J2000 coordinates. Planets default to topocentric equator-of-date ephemerides at the selected UTC. Manual right ascension in decimal hours and declination in degrees use the same frame. Each supplied coordinate stays fixed across the timeline. A manual apparent magnitude replaces the ephemeris magnitude in the forecast. The unit directions v_t and v_m point toward the target and Moon. Refraction is excluded. Transmission is evaluated at target altitudes of at least 10 degrees.

**Detail (16)** Rotate a fixed catalogue direction to the observing date. One hour of right ascension spans 15 degrees. Planet coordinates of date need no J2000 rotation.

$$
\mathbf{q}_{date}=R_{EQJ\to EQD}(t)\mathbf{q}_{J2000},\quad \alpha_{deg}=15\alpha_{hours}
$$

**Source** [Astronomy Engine 2.1.19](https://github.com/cosinekitty/astronomy/tree/master/source/js) supplies Rotation_EQJ_EQD for J2000 to true equator of date. A full turn is 24 hours or 360 degrees.

**Model (17)** The dot product of two unit directions gives the cosine of their separation. Take the inverse cosine to get the angle between the Moon and the target.

$$
\cos\gamma=\mathbf{v}_t\cdot\mathbf{v}_m
$$

**Derivation** The dot product of two unit vectors from equation 12 equals the cosine of the angle between them. The implementation clamps the dot product to the interval from −1 to 1 before taking the inverse cosine.

**Model (18)** A lower target usually means more air along the path. Calculate air mass X first, then the fraction T of light transmitted through optical depth tau.

$$
k=\frac{0.50572}{(a_{\rm deg}+6.07995)^{1.6364}},\qquad X=\frac{1}{\sin a+k},\quad T=e^{-\tau X}
$$

**Adaptation** The three fitted constants come from [Kasten and Young (1989)](https://doi.org/10.1364/AO.28.004735). The fit uses [apparent elevation](https://pvlib-python.readthedocs.io/en/stable/reference/generated/pvlib.atmosphere.get_relative_airmass.html). Night Atlas uses geometric elevation and applies the transmission law in equation 77.

## Planning and field geometry gates

Sources: js/model/observing-model.js, js/model/observation-astronomy.js, js/ui/observing-map.js, js/model/dark-spots.js, tests/model/test_dark_spots.mjs, js/model/observing-windows.js, tests/astronomy/test_observing_windows.mjs, js/ui/horizon.js, tests/ui/test_horizon.mjs.

Solar, transmission and lunar criteria are evaluated independently. Field thresholds are specified by the observing protocol. The thresholds below describe the planner. The separate field screen requires the Sun below -18.25 degrees and Moon below -1 degree to pass.

The darkest spot finder samples a disk of radius R (100, 250 or 500 m) in local east and north coordinates. It uses 111320 m per degree of latitude and scales longitude by the cosine of the initial latitude. It samples a square grid with spacing R/8 inside the disk and 48 evenly spaced perimeter points. Two further passes sample a 5 by 5 grid around each of up to three leading positions, with spacing R/24 then R/72. Each pass keeps centres at least R/2 apart. This finite search can miss narrow openings and local minima.

Each sample uses the same UTC instant, heights and lamp configuration. The finder recomputes target geometry and rejects altitudes below 10 degrees, obstructed sightlines and unavailable radiance estimates. It ranks the remaining points by increasing directional lamp radiance, breaking ties by distance. The visibility forecast is reported separately. When the current site passes the checks, the finder reports only improvements larger than one part in a billion, as 100 times the reduction divided by the current radiance. A zero baseline offers no reduction. If the current site fails the checks, the finder reports absolute values.

Map polygons screen out loaded water and, in building mode without saved geometry, building footprints. The ray must clear both outer and courtyard walls between the mapped base and roof. For a raised building, also test the point where the ray reaches the underside. Map geometry does not enter the radiance integral. The finder also excludes approximate strips around loaded transport lines, using half-widths of 12 m for motorways and trunk roads, 8 m for primary and secondary roads, rail and transit, 6 m for tertiary roads and 4 m for minor roads. These heuristic checks depend on tile coverage and cannot establish access.

For observing windows the planner samples every 10 minutes from noon to noon UTC. Each sample must have Sun altitude at most -18 degrees, target altitude at least 10 degrees, the Moon below the horizon or at least 10 degrees from the target, a clear modeled sightline and a finite sky estimate. These are the validity limits for the comparison. The stricter lunar and transmission preferences in equation 19 remain separate.

Among intervals of the selected length (30, 60 or 120 minutes) with every sample eligible, minimize the arithmetic mean of sky loss plus excess extinction in magnitudes from the stellar budget. Include both endpoints with equal weight. Choose the lowest-loss sample within that interval. Exact ties favor earlier times. This compares conditions along a direction, including for extended objects. It does not estimate a detection probability. Without configured lamps the local lamp term is zero. An unavailable calculation for a configured lamp invalidates the sample.

When comparing locations, repeat the time search at each shortlisted spot and at the current site if it passed the initial scan. Choose the smallest eligible mean loss. This two-stage search can miss locations outside the initial shortlist. Saved buildings take precedence. Otherwise, in building mode, the planner includes mapped buildings whose bounding boxes intersect a square centered on the observer. The half-width is the greater of 800 m and six times the roof height above the observer. That covers the horizontal reach of rays at least 10 degrees above the horizon. If the pin lies within a mapped solid at the observer height, the planner labels the result Sky only and omits the map screen. Courtyards remain open to the sky above their walls. Neither map coverage nor conditions between samples are guaranteed.

**Detail (19–20)** For targets at least 10 degrees high, count one point for each passing condition. Either a Moon below the horizon or a separation of at least 60 degrees passes the lunar check.

$$
\begin{gathered}
c_S=\mathbf{1}[a_S\le-18^\circ],\quad c_T=\mathbf{1}[T\ge0.80]\\
c_M=\mathbf{1}[a_M<0^\circ\ \lor\ \gamma\ge60^\circ],\quad S=c_S+c_T+c_M\ (a_t\ge10^\circ)
\end{gathered}
$$

**Adaptation** The [US Naval Observatory](https://aa.usno.navy.mil/faq/RST_defs) defines astronomical twilight at 18 degrees below the horizon. Night Atlas chooses the 80% transmission threshold and gives each test one point. The 60-degree Moon separation, 10-degree target cutoff and equal weights are planning choices. The score counts conditions met and has no probability interpretation.

## Directional single scattering

Sources: js/model/observing-model.js, js/model/surface-sky.js, tests/model/test_one_lamp_sum.mjs.

New scenes use surface-glow/5-rayleigh. The output is the radiance from the configured lamps along one direction at 555 nm. Natural sky and moonlight enter later. In equation 23, s runs from the observer along the view, r runs from emitter e to that point and V is 1 for an unobstructed source path or 0 otherwise. Only direct uplight and light from one diffuse reflection contribute. Scattering of downward rays before they reach the ground is omitted. The observer, lamps and saved rectangles share a local coordinate frame. Stop at the first obstruction or the top of the layer. Mounted versions start direct integration where the view reaches lamp height. Earlier replays retain their historical comparison and sampling rules.

**Model (21–22)** Divide vertical optical depth by layer height to get scattering per metre. Use the Rayleigh pattern to distribute scattered light by direction. Here c is the cosine of the scattering angle.

$$
\begin{gathered}
\beta=\tau/H,\quad H=8000\,\mathrm{m},\qquad p(c)=\frac{3(1+c^2)}{16\pi}\\
2\pi\int_{-1}^{1}p(c)\,dc=1
\end{gathered}
$$

**Adaptation** [Draine (2003), sections 4.1–4.2](https://doi.org/10.1086/379118) gives the Rayleigh and Henyey–Greenstein functions. Night Atlas adopts the normalized Rayleigh shape and one uniform layer. It omits the forward aerosol peak, absorption and repeated scattering. Earlier versions use 70% Rayleigh and 30% Henyey–Greenstein with g = 0.6.

**Model (23)** At each point along the sightline, find the light arriving from each visible source. Multiply by the fraction scattered toward the observer and the transmission back. Add contributions along the path.

$$
L(\mathbf v)=\sum_e\int_0^{s_{\max}}\frac{I_e(\mathbf d)V_e(s)}{r^2}\,\beta\,p(c)\,e^{-\beta(r+s)}\,ds
$$

**Derivation** Apply the [equation of transfer](https://www.pbr-book.org/3ed-2018/Light_Transport_II_Volume_Rendering/The_Equation_of_Transfer) to point emitters and one scattering event. In this model all extinction is scattering. Both path segments attenuate the light.

## Quadrature and one diffuse reflection

Sources: js/model/observing-model.js, js/model/surface-sky.js, js/model/building-light-transport.js, js/model/observer-illuminance.js.

Integration uses Gauss quadrature over 256 intervals by default and includes one diffuse surface reflection. For the direct upward term in new scenes, start at distance a where the sightline first reaches lamp height. Let p be the lamp position relative to the observer and v the unit viewing direction. Skip this term if a reaches the end of the path. A sightline through a point source has no finite prediction. For diffuse reflection and legacy integration use a = 0 and a one-metre scale. Sum direct, ground and facade contributions by source lamp. For positive total lamp radiance, divide the sum for each lamp by that total to obtain its share along the selected sightline.

**Detail (24–26)** For mounted uplight, start at lamp height and set the scale to the distance from there to the lamp. Use two Gauss points per interval. For diffuse sources use a = 0 and a scale of one metre.

$$
\begin{gathered}
a=\max(0,p_z/v_z),\qquad s_0=\lVert a\mathbf v-\mathbf p\rVert\\
\Delta u=\frac{\ln(1+(s_{\max}-a)/s_0)}{N}\\
u_{i,\pm}=\left(i+\frac12\pm\frac{1}{2\sqrt3}\right)\Delta u\\
s=a+s_0(e^u-1),\qquad w=\tfrac12 s_0 e^u\Delta u\quad (u=u_{i,\pm})
\end{gathered}
$$

**Adaptation** For the upward component, solve equation 12 at lamp height and use the distance to the lamp there as the sampling scale. A ray through the point source is singular. [NIST DLMF, section 3.5(v)](https://dlmf.nist.gov/3.5) gives Gauss–Legendre quadrature. Map the two nodes at ±1/√3 to each logarithmic interval. Night Atlas uses 256 intervals by default. The weight is the derivative of distance with respect to u times half the interval width.

All reflecting points use the same sightline distances and weights. The solver computes those once and sums each point's contribution separately.

A wide pavement under a low lamp can receive most of its light between the samples. Version 5 first splits a wall at lamp height where the beam changes. For each rectangle, compare the longer edge with the distances from its centre to the lamp and observer. If it exceeds either distance, halve that edge and repeat on the two pieces. To stop when a point lies in the surface, use minimum comparison distances of one micrometre for the lamp and 0.1 m for the observer. These limits control sampling only. Physical distances in the light laws stay unchanged.

For each final piece use its own centre, width w and length l in equation 27. The planner samples four points per side. Version 4 uses one grid per original rectangle. The spectral transport model takes eight samples per side by default. Odd sample counts and versions through surface-glow/3-mounted use cell centres at (i + 0.5) divided by the sample count, minus 0.5. Shadows and narrow beams can still require finer sampling.

**Detail (27)** For an even count of samples per side, group adjacent cells in pairs. Evaluate two Gauss points in each pair along both axes. Panel index k starts at zero and ends at half the sample count minus one.

$$
\begin{gathered}
\xi_{k,\pm}=\frac{2k+1\pm1/\sqrt3}{n_c}-\frac12,\qquad \Delta A=\frac{wl}{n_c^2}\\
\mathbf x_{ij}=\mathbf c+w\xi_i\mathbf u+l\xi_j\mathbf b
\end{gathered}
$$

**Derivation** Apply the two-point rule in equation 25 along each axis. Version 5 divides large surfaces near the lamp or observer and splits walls at lamp height. Each piece gets its own four-by-four grid with equal weights within that piece. Odd and older grids use midpoints.

**Model (28–29)** Project the patch area toward the lamp and attenuate the incoming light. Multiply the intercepted power by reflectance, then distribute it over the outward hemisphere.

$$
\begin{gathered}
\mu_{\rm in}=\max(0,-\hat{\mathbf d}\cdot\mathbf n),\qquad T=V e^{-\beta r}\\
Q_{\rm hit}=\frac{I(\mathbf d)}{r^2}\,\mu_{\rm in}\,\Delta A\,T,\qquad Q_{\rm ref}=\rho Q_{\rm hit}\\
I_{ref}(\mathbf{w})=\frac{Q_{ref}}{\pi}\max(0,\hat{\mathbf{w}}\cdot\mathbf{n})
\end{gathered}
$$

**Derivation** Apply the radiometric form of equation 3 to the projected patch area with transmission from equation 77. [CIE 17-24-064](https://cie.co.at/eilvterm/17-24-064) defines reflectance as reflected power divided by incident power. Under [Lambert’s cosine law (CIE 17-24-062)](https://cie.co.at/eilvterm/17-24-062), the cosine integrates to π over the outward hemisphere, so dividing by π preserves reflected power.

**Model (30)** Track where the emitted watts go separately from what reaches the observer. Unintercepted power includes light outside the sampled surfaces. Add the three radiances for the local sky.

$$
\begin{gathered}
Q_{\rm abs}=Q_{\rm hit}-Q_{\rm ref},\qquad Q_{\rm res}=Q_{\rm emit}-Q_{\rm hit}\\
L_{\rm local}=L_{\rm direct}+L_{\rm ground}+L_{\rm facade}
\end{gathered}
$$

**Night Atlas** Power balance uses equation 28 for opaque patches. Residual power includes missed surfaces and attenuation along the path. The sky sum includes direct uplight and one ground or facade reflection.

## Spectral bins, receiver lux and total background

Sources: js/model/transport-spectrum.js, js/model/building-light-transport.js, js/model/observer-illuminance.js, js/model/total-sky-background.js.

For spectral bin k, f_k is the radiant-power fraction, V_k the photopic response, and t_k the filter transmission.

**Detail (31)** Assign watts to wavelength bins using the eye response V for normalization. Sum filtered radiance across bins. The scattering fraction omega selects how much extinction is scattering.

$$
\begin{gathered}
K=683\sum_j f_j V_j,\qquad Q_k=\frac{\Phi f_k}{K}\\
L_{\rm band}=\sum_k t_k L_k,\qquad \beta_{{\rm sca},k}=\frac{\omega_k\tau_k}{H}
\end{gathered}
$$

**Adaptation** Discretize the [CIE luminous flux integral](https://cie.co.at/eilvterm/17-21-039) using radiant fractions. Multiply extinction by the [single-scattering albedo](https://www.pbr-book.org/4ed/Volume_Scattering/Volume_Scattering_Processes). Filter transmission weights the reported radiance.

**Model (32)** First add irradiance from visible sources in each bin. Then weight each bin by the daylight eye response to get lux. The visibility factor and eye response play different roles.

$$
\begin{gathered}
\mu_e=\max(0,-\hat{\mathbf d}_e\cdot\mathbf n_r),\qquad T_{e,k}=V_e e^{-\beta_k r_e}\\
E_k=\sum_e\frac{I_{e,k}\,\mu_e\,T_{e,k}}{r_e^2},\qquad E_{\rm lux}=683\sum_k V_k E_k
\end{gathered}
$$

**Derivation** Apply equation 3 per wavelength bin and integrate with the [CIE illuminance weighting](https://cie.co.at/eilvterm/17-21-060). The visibility flag belongs to each light path and the eye response to each wavelength.

**Model (33)** A sky meter also sees distant lights and natural backgrounds. Add only independent components for the same time, direction and band. A total requires all five background contributions.

$$
\begin{gathered}
L_{\rm bg}=L_{\rm regional}+L_{\rm airglow}+L_{\rm starlight}+L_{\rm lunar}+L_{\rm twilight}\\
L_{\rm total}=L_{\rm local}+L_{\rm bg}
\end{gathered}
$$

**Night Atlas** The total-sky model requires five separately documented background terms in the same band and observing context. Regional radiance must exclude local lamps to avoid counting them twice.

## Ground preview and shadow statistics

Sources: js/model/atlas-preview-physics.js, js/model/atlas-facade-reflection.js.

The preview radius defines the displayed extent. The default display grid has N_A = 96 sectors and N_R = 32 rings. The disk summary samples N_s = 384 directions independently. Along each bearing, pair footprint crossings to obtain near and far distances. A building spanning heights b to t casts a shadow from the projection of its near base to that of its far roof. Clip the base to ground level. Multiply each distance by h/(h minus the corresponding height). Skip buildings entirely above the lamp or below the ground. A roof at or above lamp height extends the shadow to infinity. Count overlapping intervals once and clip to the disk for disk statistics.

For each open ring, multiply downward flux by the difference in equation 35 and divide by ring area. The grid masks cells at shadow boundaries separately. The disk summary uses the projected intervals directly. To retain small differences, the implementation evaluates the tail ratio with log1p and expm1. This keeps the mean of a shrinking disk close to the point reading beneath the lamp.

**Detail (34)** Use the same disk for each beam at a given mounting height h. The radius limits drawing and disk statistics.

$$
R_{\rm map}=\min(120\,\mathrm{m},3h),\qquad \frac{E(3h)}{E(0)}=(1+3^2)^{-2}=0.01\quad (n=1)
$$

**Night Atlas** At three mounting heights, equation 4 predicts 1% of the illuminance directly beneath an unobstructed cosine lamp on level ground. That percentage changes with beam shape. The preview uses at least 1 m for h. Light beyond the disk still contributes to point and sky calculations.

**Detail (35)** The tail is the fraction of downward light landing beyond radius r on unobstructed ground. Subtract the tails at each merged shadow boundary to count blocked light once.

$$
\begin{gathered}
F(r)=\left(\frac{h}{\sqrt{h^2+r^2}}\right)^{n+1}\\
B=\frac{1}{N_s}\sum_{a,j}\big[F(r_{\rm start})-F(r_{\rm end})\big]
\end{gathered}
$$

**Derivation** Integrate the beam in equation 2 from the angle subtended by radius r to the horizon. Subtract the two tails for each merged shadow interval clipped to the disk.

**Model (36–38)** Divide the direct and reflected lumens reaching the disk by its full area. Shadows reduce direct flux. Their area depends on squared radii, so outer cells cover more ground.

$$
\begin{gathered}
A=\pi R^2,\quad f_{\rm lit}=\max(0,1-F(R)-B)\\
\bar E_{\rm direct}=\frac{\Phi(1-u)f_{\rm lit}}{A},\qquad \bar E_{\rm ref}=\frac{\Phi_{\rm ref,disk}}{A}\\
f_{\rm shadow}=\min\left(1,\frac{\sum_{a,j}(r_{\rm end}^2-r_{\rm start}^2)}{N_s R^2}\right),\quad
A_j=\frac{A(2j+1)}{N_A N_R^2}
\end{gathered}
$$

**Derivation** Use equation 35 for blocked flux. Integrating radius over each sector gives the shadow and cell areas. For mean [illuminance (CIE 17-21-060)](https://cie.co.at/eilvterm/17-21-060), count each arriving packet once, including later reflections.

## Facade preview sampling

Sources: js/model/atlas-facade-reflection.js, js/model/atlas-preview-physics.js, js/model/study-geometry.js, js/ui/facade-shader.js, js/ui/lighting-mesh.js, js/ui/ground-preview.js, js/ui/ground-preview-worker.js, js/ui/lux-palette.js, tests/model/test_interreflections.mjs, tests/ui/test_lighting_mesh.mjs.

For a visible wall, use the beam shape in equation 2 with luminous flux in lumens. Multiply the intensity in candela by the incidence cosine and divide by squared range. Multiply the resulting lux by the wall reflectance (default 0.4) and add the luminous exitance from later reflections. Divide by pi for Lambertian luminance in candela per square metre. For horizontal ground, use equation 4 and add the reflected illuminance from all sampled orders. The inspector reports the selected lamp's mean over its full disk. The map starts with one wall reflection. Turning on extra reflections includes orders two through eight in the reflected and total illuminance. This switch affects only the preview.

Use 384 bearings for the disk summary and upward visibility. For each bearing, take the union of blocked elevation intervals. Trace eight equal-flux samples per interval to the first face. For the upper beam, use equal steps in sine of elevation. For the lower beam, use equation 39. The local transport searches to the largest of 85 metres, 1.6 times the disk radius and the preview radius from equation 34. More distant buildings can still affect upward visibility. Narrow objects between bearings may be missed.

At each exterior wall hit, multiply the arriving lumens by that wall's reflectance. Sample outgoing directions with probability density equal to the cosine of the angle to the outward normal divided by pi. This accounts for the diffuse angular distribution. Each packet follows the nearest intersection, including along upward paths. After the first reflection, sample one continuation per packet at each wall with fixed samples indexed by path and depth. Stop at ground, escape, absorption or the selected reflection count. Record any surviving flux at the cutoff separately. The preview excludes specular, ground and roof reflections.

Divide the flux reaching each ground cell by its area. For display, smooth nonempty sectors within a ring separately for the first reflection and for later ones, preserving ring flux. Deposit indirectly reflected wall flux on its own area-normalized grid with bilinear weights. WebGL interpolates the grids and adds lamps in linear units before applying colours. The staggered dots, antialiasing and edge fade affect only the display.

**Detail (39)** The difference between two tail fractions gives the light hitting a wall. Split it into eight equal shares to choose eight sample heights.

$$
\begin{gathered}
\Delta F=F_{\rm start}-F_{\rm end},\qquad \Phi_{\rm hit}=\Phi_{\rm sector}\Delta F\\
\mu_j=\left[F_{\rm end}+\frac{j+1/2}{8}\Delta F\right]^{1/(n+1)}
\end{gathered}
$$

**Derivation** Invert the tail in equation 35 at eight equally spaced midpoints in cumulative flux. Eight is the preview’s sampling choice for each blocked interval of the lower beam.

**Detail (40–41)** Mirror 64 cosine-weighted directions to give 128 equal packets per first wall sample. For open sky, subtract the mean blocked solid angle per radian of azimuth.

$$
\begin{gathered}
\mu_i=\sqrt{(i+1/2)/64},\quad \varphi_i=2\pi\operatorname{frac}((i+1/2)0.6180339887498949)\\
\Phi_{\rm packet}=\frac{\Phi_{\rm ref}}{128}\\
f_{\rm up,visible}=1-\frac{1}{N_s}\sum_{a,j}(\sin e_{\rm high}-\sin e_{\rm low})_{a,j}
\end{gathered}
$$

**Adaptation** [Cosine-weighted hemisphere sampling](https://www.pbr-book.org/4ed/Sampling_Algorithms/Sampling_Multidimensional_Functions) gives the square root. Night Atlas spaces 64 directions by turns of 0.6180339887498949, the reciprocal of the golden ratio. Each blocked elevation interval contributes the difference of its endpoint sines.

## Telescope optics

Sources: js/model/telescope.js.

D denotes aperture diameter; f_t and f_e are the telescope and eyepiece focal lengths.

**Model (42)** Divide telescope focal length by eyepiece focal length for magnification. Divide aperture by magnification for exit pupil. Use the same length units throughout.

$$
M=f_t/f_e,\quad D_{exit}=D/M,\quad f_{ratio}=f_t/D
$$

**Source** [Tele Vue, Telescope Formulas](https://www.televue.com/engine/TV3b_page.asp?id=86) gives magnification and exit pupil. The focal ratio is the focal length divided by the aperture diameter.

## Instrumental aperture photometry

Sources: js/model/stellar-detection.mjs.

The camera point-source model assumes independent noise contributions and a uniform background. Here b and d are sky and dark rates per pixel, sigma_R is read noise and N is the variance excluding source noise. Omit n/m for a known background.

**Model (43–44)** A source produces F electrons per second for t seconds. Estimate the background from m pixels for an aperture of n pixels. Use the positive solution for the count required at threshold q. Zero signal gives zero SNR.

$$
\begin{gathered}
A_{\rm eff}=n(1+n/m),\qquad S=Ft\\
N=A_{\rm eff}\big[(b+d)t+\sigma_R^2\big]\\
\mathrm{SNR}=\frac{S}{\sqrt{S+N}}\\
S_{\rm lim}=\frac{q}{2}\left(q+\sqrt{q^2+4N}\right),\qquad F_{\rm lim}=S_{\rm lim}/t
\end{gathered}
$$

**Adaptation** [Newberry (1991), eq. 7](https://doi.org/10.1086/132801) gives the sky-subtracted CCD noise model. Here the background-to-aperture pixel ratio is m/n. Night Atlas includes sky, dark current and read noise. Add source shot variance to the background variance and solve the resulting quadratic.

**Detail (45)** With sky noise dominant and equipment unchanged, twice the sky rate needs twice the exposure to match the original depth. The logarithm expresses any remaining gain in magnitudes.

$$
t_{2,matched}=t_1\frac{b_2}{b_1},\quad \Delta m_{lim}=1.25\log_{10}\frac{t_2}{t_{2,matched}}
$$

**Derivation** When sky noise dominates equation 44, the limiting source rate scales as the square root of the ratio of sky rate to exposure. The magnitude factor is 2.5 × 0.5 = 1.25.

## Detection classification contract

Sources: js/model/observing-opportunity.js.

Optional detection classifications require an explicitly stated criterion and do not imply a detection probability.

**Detail (46–48)** Compare the interval from l to u with threshold q and margin delta. A point prediction uses equal endpoints. Touching either boundary counts as borderline.

$$
\begin{cases}
\text{Unfavorable} & u<q-\delta\\
\text{Favorable} & l>q+\delta\\
\text{Borderline} & \text{otherwise}
\end{cases}
$$

**Night Atlas** The supplied criterion defines the threshold and margin. Blocked sightlines, unsupported conditions and missing predictions take precedence.

## Scene comparison and exact UTC

Sources: js/model/installation.js.

Changes are calculated as alternative minus baseline. All dates and times use UTC.

**Model (49)** Subtract the baseline from the alternative. Divide by the baseline only when it is positive. For example, 10 lx falling to 8 lx is a change of minus 20%.

$$
\Delta y=y_{alt}-y_{base},\quad \Delta y_{\%}=100\Delta y/y_{base}\ (y_{base}>0)
$$

**Night Atlas** The comparison uses alternative minus baseline, so a reduction is negative. A zero baseline leaves the percentage undefined.

**Detail (50)** The time slider starts at noon UTC. Each minute advances the timestamp by 60,000 milliseconds. An offset of 720 minutes reaches the following midnight.

$$
t_{UTC}=t_{date,12:00Z}+60000m_{offset}\quad\text{(milliseconds)}
$$

**Night Atlas** The timeline starts at noon UTC. The conversion is 60 seconds per minute times 1,000 milliseconds per second.

## Field integration and paired statistics

Sources: scripts/cli/field-comparison.mjs, js/model/field-statistics.js, scripts/cli/field-convergence.mjs, tests/field/test_field_statistics.mjs, docs/field/README.md.

The default field cone has N = 4 rings and K = 16 sectors. The field-comparison/2 tool permits refinement of both counts. The equations describe the default simple-pair calculation and equally weighted descriptive pair means. Primary results are averaged within each independent session, then equally across sessions. Pilot observations, tuning and evaluation are analyzed separately.

For chronological B–A–B exposure midpoints t1,t2,t3, w=(t3-t2)/(t3-t1), giving contrast weights (-w,1,-(1-w)). A–B–A reverses their signs. The same weights apply to each predicted component and to measured radiance. Standard uncertainty is the square root of a-transpose C a for the actual covariance C; the supplied correlation matrix must be positive semidefinite. Measurements and changes retain their signs. Improvement from including reflection is the absolute direct residual minus the absolute residual with reflection included. Calibration uncertainty shared across sessions requires a separate joint analysis; the CLI does not estimate a confidence interval for it.

**Model (51–52)** Sample the cone of full angular width delta in equal solid angles. Average the N rings and K sectors for each exposure, then subtract baseline B from alternative A.

$$
\begin{gathered}
\mu_i=1-\left(1-\cos\frac{\delta}{2}\right)\frac{i+1/2}{N},\qquad \varphi_j=2\pi\frac{j+1/2}{K}\\
\bar L=\frac{1}{NK}\sum_{i,j}L(\mu_i,\varphi_j),\qquad \Delta L_{\rm meas}=L_A-L_B
\end{gathered}
$$

**Adaptation** [Uniform cone sampling](https://www.pbr-book.org/4ed/Sampling_Algorithms/Sampling_Multidimensional_Functions) uses equal steps in the cosine of the angle from the axis. The field tool uses cell midpoints and half the supplied angular diameter. The default uses four rings and sixteen sectors. For a three-exposure bracket the tool interpolates between the outer exposures.

**Model (53)** Shared errors can cancel when readings are subtracted. Positive correlation rho reduces the uncertainty of a difference. Independent readings have zero correlation.

$$
u_\Delta=\sqrt{\max(0,u_a^2+u_b^2-2\rho u_au_b)}
$$

**Source** [NIST TN 1297, Appendix A, eq. A-3](https://www.nist.gov/pml/nist-technical-note-1297/nist-tn-1297-appendix-law-propagation-uncertainty) with weights +1 and −1. The covariance term is exact for a linear difference. The zero floor protects against rounding.

**Model (54)** Compare predicted and measured changes for each pair i. Average the n_s pairs within each session s before averaging the S sessions.

$$
\begin{gathered}
r_{si}=\Delta L_{{\rm pred},si}-\Delta L_{{\rm meas},si}\\
(b,\mathrm{MAE})=\frac1S\sum_{s=1}^S\frac1{n_s}\sum_{i=1}^{n_s}(r_{si},|r_{si}|)
\end{gathered}
$$

**Derivation** Apply the error measures in equation 85 to changes from equation 52. Night Atlas gives sessions equal weight and gives pairs equal weight within each session.

## Retained visual heuristic and satellite bins

Sources: js/model/visual-targets.js, js/model/satellite-class.js.

Equations 55 to 57 document earlier estimates. The target catalogue and VIIRS classes provide context. The planner uses the mean surface brightness in equation 58 and the forecast in equations 61 to 64 and 92 to 94.

**Legacy (55–57)** For earlier results, use one air mass as the reference and omit regional light. The current model uses zenith air mass in equation 63.

$$
\begin{gathered}
k=2.5\log_{10}(e)\tau\max(0,X-1),\quad R_B=1+683L_{\rm lamp}/B_0\\
\mu_{\rm sky}=21.7-2.5\log_{10}R_B,\quad m_{\rm lim}=6.5+g-1.25\log_{10}R_B-k
\end{gathered}
$$

**Derivation** Convert the transmission in equation 18 to magnitudes using [Crumey (2014), section 1.3](https://doi.org/10.1093/mnras/stu992). The old model sets negative excess air mass to zero. Equation 62 explains the luminance scale. The historical estimate uses the square-root response in equation 60 and assumes a magnitude 6.5 zenith limit.

**Model (58)** Spread the object's light over an ellipse with full axes A and B in arcminutes. Use the area for mean surface brightness. The historical contrast calculation additionally includes extinction k.

$$
\begin{gathered}
A_{\rm sky}=900\pi AB,\quad \mu_{\rm mean}=m+2.5\log_{10}A_{\rm sky}\\
\mu_{\rm obj}=\mu_{\rm mean}+k,\quad C=10^{0.4(\mu_{\rm sky}-\mu_{\rm obj})}
\end{gathered}
$$

**Derivation** The ellipse has semiaxes 30A and 30B in arcseconds. Dividing flux by its area adds 2.5 times the logarithm of that area in [magnitudes](https://doi.org/10.1093/mnras/stu992). Only the historical calculation uses the contrast C.

## Numerical verification

Sources: scripts/checks/numerical-cases.mjs, tests/model/test_replay.mjs, tests/model/test_building_transport.mjs, tests/model/test_surface_sky.mjs, tests/model/test_physics.mjs, tests/model/test_scene_geometry.mjs.

Numerical convergence assesses computational stability but does not establish empirical accuracy.

**Model (59)** Compare two numerical resolutions relative to the finer result. When that result is zero, report the absolute difference. Close agreement establishes only numerical stability.

$$
\epsilon_{rel}=|y_{coarse}-y_{fine}|/|y_{fine}|\quad(y_{fine}\ne0)
$$

**Night Atlas** The finer solution is the numerical reference for this relative difference. Refining a grid tests numerical stability. Field accuracy requires independent observations.

## Calibrated visual stellar limit

Sources: js/model/visual-limiting-magnitude.js.

The calculation uses an empirical reference m0 and total V-band sky brightness mu for the same observer and equipment. Its assumed square-root background scaling is not a validated law of human vision. It applies only to stars at altitudes of at least 10 degrees during astronomical darkness.

**Model (60)** Start with a star the observer actually saw. Adjust for the change in sky brightness and subtract the change in atmospheric loss. Both observations must use the same equipment.

$$
\begin{gathered}
K(\tau,a)=\frac{2.5}{\ln 10}\tau X(a),\quad \Delta K=K(\tau,a)-K(\tau_0,a_0)\\
m_{\rm lim}=m_0+\tfrac12(\mu-\mu_0)-\Delta K
\end{gathered}
$$

**Night Atlas** The factor 0.5 assumes the threshold flux scales with the square root of sky brightness. Atmospheric loss follows from equation 18 and the logarithmic magnitude scale. The observer supplies the reference star.

## Automatic research stellar limit

Sources: js/model/research-visual-limit.js, js/model/observing-opportunity.js.

The planner reports one forecast. Start with a 7 mm pupil, a magnitude 6.5 zenith reference and a dark sky of 21.7 mag/arcsec². Lamp and optional regional radiances are expressed at 555 nm. The regional term excludes modeled lamps and defaults to zero. Include the Moon with equation 94. The earlier research-visual-limit/5 comparison assumes a Moon below the horizon. These reference values and the square-root background response are hypotheses. Individual visual thresholds require observations.

**Model (61)** A 7 mm pupil limits usable aperture. Calculate the effective diameter in millimetres before converting it to gain. With the unaided eye, gain is zero.

$$
D_{\rm eff}=\min(D,7M),\qquad G=5\log_{10}(D_{\rm eff}/7)
$$

**Adaptation** Convert [Tele Vue’s collecting-area ratio](https://www.televue.com/engine/TV3b_page.asp?id=86) to magnitudes. Squaring the diameter ratio gives the factor 5. Night Atlas assumes a 7 mm pupil and ideal throughput.

**Model (62–63)** Add brightness in linear units. Use the ratio from equation 94 when the Moon is up. Add equipment gain to the zenith limit and subtract the sky penalty and extra extinction relative to the zenith.

$$
\begin{gathered}
B_0=108000\,10^{-8.68},\quad R=1+683(L_{lamps}+L_{reg})/B_0\\
P_{\rm sky}=1.25\log_{10}R,\quad P_{\rm air}=\frac{2.5\tau}{\ln 10}\big[X(a)-X(90^\circ)\big]\\
m_{\rm lim}=6.5+G-P_{\rm sky}-P_{\rm air}
\end{gathered}
$$

**Derivation** Multiply the [V-band zero point of 2.54 microlux (Crumey 2014, section 1.3)](https://doi.org/10.1093/mnras/stu992) by the number of square arcseconds per steradian (about 206,265²) to get 108,000 cd/m². The exponent −8.68 is −0.4 × 21.7, using the assumed dark sky. Night Atlas assumes threshold flux grows as the square root of background. Multiplying the magnitude coefficient 2.5 by 0.5 gives 1.25. Extinction is relative to the zenith, since the 6.5 reference already includes zenith loss.

The target-visibility/1 comparison represents Polaris as an individual star. Unaided vision uses G=0. Telescope gain uses the saved aperture and magnification, with D_eff=min(D,7M); binocular calculations use a fixed 10×50 preset. Ideal throughput t=1 is assumed. Binocular summation and magnification-dependent contrast gains are excluded. The provisional decision margin is 0.5 mag, with equality at either boundary classified as Borderline. Visibility of extended objects remains uncertain. Where both catalogue axes are available, mean surface brightness uses the uniform-ellipse area formula above. None of these classifications has a calibrated detection probability.

**Model (64)** A positive margin means a star is brighter than the estimated limit. The current half-magnitude buffer counts both boundary values as borderline.

$$
\Delta m=m_{\rm lim}-m,\qquad l=u=\Delta m,\quad q=0,\quad \delta=0.5\ \mathrm{mag}
$$

**Night Atlas** Use equation 46 with a point prediction, zero threshold and a provisional half-magnitude margin. It applies to Polaris and, as a proxy, planets. It does not give a calibrated detection probability.

The planner applies the half-magnitude margin to Polaris and uses the same stellar comparison as a proxy for planets. It requires astronomical night, a clear sightline, at least 10 degrees of target altitude, and a supported background estimate. See equations 92–94 for moonlight. A saved facade can block the target even when it reflects no light. For Messier targets the planner reports catalogue brightness and, when possible, mean surface brightness without classifying detection. Planets use date-specific Astronomy Engine magnitudes. The planner uses OpenNGC integrated V magnitudes, with SEDS apparent visual magnitudes for M22, M35, M62, M69, M70, M71 and M107. The original catalogue fields remain unchanged for replay. M102 retains the supplied duplicate coordinates for reference only and receives no brightness forecast.

## Research analysis models

Sources: js/research/study.js, js/research/transport.js, js/model/transport-spectrum.js, js/research/vision.js, js/research/photometry.js, js/research/statistics.js, js/research/field.js, scripts/cli/analysis.mjs, tests/research/test_analysis.mjs.

The analysis command runs these experimental models on exported scenes or synthetic inputs. A study has its own lamps, receivers, spectral bins, viewing directions and UTC instant. Editing it leaves the planner unchanged. Results describe the included lamps. Field accuracy remains unestablished.

For a shielding study, load the two designs and use paired environmental draws. For a switching study, supply the two dimming states and measured difference for each session. Reserve separate sessions for evaluation.

### Monte Carlo uncertainty propagation

The uncertainty calculation uses a seeded Mulberry32 stream. Each named group receives one uniform variate per draw. Inputs in the same group share its percentile. The default ranges are illustrative. The report includes the first receiver, first direction, two batches of valid draws and optional paired changes from an alternative scene. The sample count is fixed. Check stability across seeds and sample sizes.

How much could the answer change within the measured uncertainty of the inputs? Let X contain lamp efficacy, upward fraction, mounting height, optical depth, reflectance, building heights and observer coordinates. Give each input a unit, physical bounds and a distribution justified by calibration or repeated measurements. Preserve shared errors, such as a single height datum for an entire street. Draw M independent input vectors from this joint distribution and evaluate the same model f for each draw.

**Model (65)** Draw one plausible set of inputs and run the model. Repeat with the same rules. Reuse each draw for both scenes when comparing a change.

$$
X^{(m)}\sim p_X,\quad Y_m=f(X^{(m)}),\quad m=1,\ldots,M
$$

**Source** [JCGM 101:2008](https://doi.org/10.59161/jcgm101-2008) describes Monte Carlo propagation through a measurement model. Night Atlas uses a shared percentile within each input group and paired draws across designs.

**Model (66–67)** Sort valid outputs and round p times the count up to a one-based index. Report the median, central 95% interval and sample standard deviation when at least two values exist.

$$
\begin{gathered}
q_p=Y_{(\lceil pM\rceil)},\quad 0<p\le1,\quad Y_{(1)}\le\cdots\le Y_{(M)}\\
\widehat y=q_{0.5},\quad I_{95}=[q_{0.025},q_{0.975}]\\
s_Y=\sqrt{\frac{\sum_m(Y_m-\bar Y)^2}{M-1}}\quad (M>1)
\end{gathered}
$$

**Derivation** The inverse empirical distribution gives the [type 1 quantile in the R manual](https://www.stat.ethz.ch/R-manual/R-patched/RHOME/library/stats/html/quantile.html). With an even sample size this selects the lower middle value at p = 0.5. Use the [NIST sample standard deviation](https://www.itl.nist.gov/div898/handbook/eda/section3/eda356.htm) for spread.

In the summary for equations 66 and 67, M counts valid outputs for the quantity being summarized. Report the median, central 95% interval and sample standard deviation separately for illuminance in lux and radiance in the chosen band. These intervals depend on the input assumptions. For two lighting designs, compute the difference using the same environmental draw. Report invalid draws and their causes. Repeat independent batches until the interval endpoints stabilize within a declared tolerance.

### Global sensitivity and interactions

The implementation pools A and B to estimate sample variance. For the first-order estimate it subtracts the normalized B versus C squared difference from one. It resamples paired rows 100 times for bootstrap intervals and withholds indices for incomplete samples or zero variance.

Which measurement would reduce uncertainty most? For independent input groups and finite, positive output variance, compare the first-order Sobol index with the total effect. The subscript minus i denotes all groups except i.

For independent sample matrices A and B, replace column group i of A with its counterpart from B to form C. Here A and C share all other inputs. Estimate the total effect from paired differences.

**Detail (68–69)** The first index isolates one independent group. The total includes its interactions. Change that group between A and C, then compare squared differences against the pooled variance.

$$
\begin{gathered}
V=\operatorname{Var}(Y)>0\\
S_i=\frac{\operatorname{Var}(\mathbb E[Y\mid X_i])}{V},\quad S_{T_i}=\frac{\mathbb E[\operatorname{Var}(Y\mid X_{-i})]}{V}\\
D(U,C)=\operatorname{mean}_m\big[(f(U_m)-f(C_m))^2\big]\\
\widehat S_{T_i}=\frac{D(A,C)}{2\widehat V},\qquad \widehat S_i=1-\frac{D(B,C)}{2\widehat V}
\end{gathered}
$$

**Adaptation** [Sobol (2001)](https://doi.org/10.1016/S0378-4754(00)00270-6) defines variance-based sensitivity indices. The squared differences follow [Jansen (1999)](https://doi.org/10.1016/S0010-4655(98)00154-4) and [Saltelli et al. (2010)](https://doi.org/10.1016/j.cpc.2009.09.018). Night Atlas estimates variance from the pooled outputs of A and B.

A large gap between total and first-order effects indicates interactions. Resample complete paired rows to assess numerical uncertainty for independent random draws. Keep dependent inputs together or use a dependence-aware method. Do not rank inputs when the output is constant.

### Measured luminaire photometry

Load Type C LM-63 files with TILT=NONE or EULUMDAT with one relative lamp set, uniform C planes and zero file tilt. The model integrates bilinear angular cells analytically for full flux. It estimates the upward share after mounting rotation on a 90 by 180 equal-solid-angle grid. Check the quadrature ratio against one for narrow beams. Measured tables replace nominal efficacy and upward fraction.

Use manufacturer intensity tables from IES or EULUMDAT files when available. Resolve the file's angle conventions, symmetry, tilt correction, lamp multipliers and absolute or relative scaling before interpolation. Let R rotate luminaire coordinates into world coordinates. For a world emission direction d, interpolate the table in the local direction.

**Core (70)** Look up the lamp's intensity in the direction of the meter. Undo the lamp rotation first, then interpolate between neighbouring angles. Preserve the difference between bright and dim directions.

$$
\mathbf d_{\rm local}=R^\top\mathbf d,\quad I_v(\mathbf d)=s\,\mathcal I(C,\gamma)
$$

**Adaptation** [IES LM-63](https://ies.org/products/approved-method-ies-standard-file-format-for-the-electronic-transfer-of-photometric-data-and-related-information/) and [DIAL EULUMDAT](https://evo.support-en.dial.de/support/solutions/articles/9000074164-description-of-the-eulumdat-format) describe the input tables. Night Atlas undoes the mounting rotation and interpolates bilinearly in the local angles.

Here C and gamma are local photometric angles after conversion to a common convention. Scale s converts table values to operating candela. For a table in candela per kilolumen use the corresponding reference lumens divided by 1000. Do not multiply absolute candela by lumens again.

**Detail (71)** Add intensity over all directions with solid-angle weights for total lumens. Count only directions above the horizon for upward lumens. Divide by the total for the upward share.

$$
\Phi_v=\int_{4\pi} I_v\,d\Omega,\qquad \Phi_{\rm up}=\int_{\rm upper} I_v\,d\Omega,\qquad u=\frac{\Phi_{\rm up}}{\Phi_v}
$$

**Source** [CIE 17-21-045, note 2](https://cie.co.at/eilvterm/17-21-045) relates luminous flux to intensity integrated over solid angle. Restricting the integral to the upper hemisphere gives the upward flux after mounting.

Integrate in solid angle, including the polar sine weight. Compare recovered flux with the rated output at the same operating point. For positive flux, compute the upward fraction in world coordinates after tilt. Preserve the file, units, orientation and flux discrepancy.

### Spectral emission and instrument response

The solver uses bin-integrated radiant weights, integer wavelengths from 380 to 780 nm, CIE response tables and an angle-independent spectrum per lamp. The detector integrates filtered photons over a circular cone with projected-area weighting. The map starts with one 555 nm line. Load a spectrum CSV to replace this assumption.

Extend Section 9 with measured lamp spectra. Let S_k be relative radiant energy integrated over bin k. Multiply a spectral density by its bin width once. Here E_k and L_ik are also bin totals, and i indexes angular samples. If spectral shape is independent of direction, convert photometric intensity to spectral radiant intensity using the photopic response V. Use angle-resolved spectra when this assumption fails.

Use a positive normalization sum and a wavelength grid covering the response. A 380–780 nm grid is a starting point for visible light. Resolve narrow emission lines and test omitted tails. Compare measured sodium and LED spectra at equal illuminance. Color temperature alone does not determine the spectrum.

**Model (72–73)** Use the normalization K in equation 31 with bin weights S in place of f. Compute daylight illuminance with equation 32 and dark-adapted illuminance with the scotopic response.

$$
I_{e,k}(\mathbf d)=I_v(\mathbf d)\frac{S_k}{K},\qquad E'_v=1700\sum_k V'_k E_k
$$

**Derivation** Invert the [CIE luminous intensity weighting, note 3](https://cie.co.at/eilvterm/17-21-045) for a spectrum with the same shape in every direction. Use K from equation 31 with S in place of f. The weights include bin width. For daylight illuminance use equation 32. The CIE [photopic](https://doi.org/10.25039/CIE.DS.dktna2s3) and [scotopic](https://doi.org/10.25039/CIE.DS.gr6w4b5g) tables supply the response curves. [CIE 17-21-113](https://cie.co.at/eilvterm/17-21-113) gives the approximate maxima of 683 and 1,700 lm/W.

Report photopic and scotopic results separately using the CIE tables in equation 73. For a linear photon-counting detector, predict the expected signal electrons for exposure t, aperture area A, throughput T, quantum efficiency q and angular acceptance W.

**Detail (74)** For each visible direction and wavelength, convert incoming energy into photons. Multiply by filter transmission and detector efficiency. Add the expected electrons over the exposure.

$$
\begin{gathered}
P_k=A\,T_k\sum_i L_{ik}W_i\,\Delta\Omega_i\\
E_{{\rm photon},k}=\frac{hc}{\lambda_k},\qquad N_e=t\sum_k\frac{P_k q_k}{E_{{\rm photon},k}}
\end{gathered}
$$

**Adaptation** The [HST WFC3 handbook, section 9.4](https://hst-docs.stsci.edu/wfc3ihb/chapter-9-wfc3-exposure-time-calculation/9-4-count-rates-imaging) converts incident energy to electrons using wavelength, throughput and quantum efficiency. Night Atlas integrates over the detector cone with projected-area weights.

Include the projected-area cosine in W. Use metres in the photon energy factor and let the angular weight vanish for blocked or below-horizon samples. For a calibrated radiance meter use its documented calibration and band response. A local 555 nm prediction cannot directly validate a total-sky reading over 500–600 nm.

### Vertical atmosphere and wavelength dependence

The research solver splits the initial 555 nm depth into 60% molecular and 40% aerosol components. It integrates exponentials and constant cloud layers along each segment. A shared albedo sets the scattering fraction. The user supplies optical parameters. No weather profile is inferred from the map.

Replace the homogeneous slab in Section 7 with height-dependent extinction. A simple clear-air baseline uses molecular and aerosol scale heights H and vertical optical depths tau above the reference level. For nonnegative height z, each exponential integrates to its specified optical depth over an infinite column.

**Model (75–76)** Scale the molecular and aerosol depths from 555 nm. Each density falls to about 37% over one scale height. Add cloud extinction along the path.

$$
\begin{gathered}
x=\lambda/(555\,\mathrm{nm}),\quad \tau_R=\tau_{R,555}\,x^{-4},\quad \tau_a=\tau_{a,555}\,x^{-\alpha}\\
\beta_j(z)=\frac{\tau_j(\lambda)}{H_j}e^{-z/H_j}\quad(j=R,a)\\
\beta_{\rm ext}(\lambda,z)=\beta_R(z)+\beta_a(z)+\beta_{\rm cloud}(\lambda,z)
\end{gathered}
$$

**Adaptation** [Bruneton’s atmospheric scattering demo](https://ebruneton.github.io/precomputed_atmospheric_scattering/atmosphere/demo/demo.cc.html) also uses exponential profiles with scale heights of 8,000 and 1,200 m. The 60/40 split of optical depth at 555 nm is a Night Atlas study default. Use the [Rayleigh approximation of Kenyon and Storey, section 3.1](https://doi.org/10.1086/499631) and the [Ångström law in Louedec and Losno, eq. 3](https://arxiv.org/pdf/1208.6275). Night Atlas uses 555 nm as reference and 1.3 as the default aerosol exponent.

**Model (77)** Add extinction along the path to get optical depth. Exponentiating its negative gives transmission. Zero optical depth passes all the light.

$$
\tau_{\rm path}=\int_a^b\beta_{\rm ext}(\lambda,z(s))\,ds,\qquad T_\lambda=e^{-\tau_{\rm path}}
$$

**Source** The [Beer–Lambert transmission law](https://www.pbr-book.org/4ed/Volume_Scattering/Transmittance) integrates extinction along a ray. Transmission factors multiply for successive segments because their optical depths add.

The powers approximate Rayleigh and aerosol wavelength dependence over a specified band. Fit the aerosol exponent alpha from observations. Integrate every lamp-to-scatterer and scatterer-to-observer segment. For a finite column, account for the truncated optical depth. Record humidity, cloud boundaries and the measurement time of each profile. Avoid applying humidity corrections twice to measured ambient extinction.

### Terrain, trees and seasonal shielding

The visibility test uses supplied extruded footprints, finite opaque rectangles and axis-aligned foliage boxes. Change box density to compare seasons. The reported skyline angle covers extruded solids only. Coverage, refraction and curvature corrections are outside this local model.

Use a common vertical datum for terrain, buildings, lamps and observers. In a local tangent plane, the horizon elevation at azimuth phi is the greatest elevation angle to an opaque obstacle along that direction. Let h be obstacle-top elevation at horizontal distance r and z the observer elevation.

For a finite lamp, stop the test at the lamp. For an astronomical target, document the terrain radius and resolution. A long sightline may require curvature and refraction corrections. Flag gaps in terrain coverage and withhold visibility claims along affected rays. For foliage box j, use leaf area density D in square metres per cubic metre, extinction factor k and path length ell inside the box.

**Model (78–79)** Use the skyline in equation 15 for solid edges. An opaque obstacle blocks the beam. Otherwise multiply atmospheric transmission by canopy transmission along the distance inside each box.

$$
\begin{gathered}
T_{\rm leaves}=\exp\left(-\sum_j k_jD_j\ell_j\right)\\
T_{\rm direct}=\begin{cases}0 & \text{blocked}\\T_\lambda T_{\rm leaves} & \text{clear}\end{cases}
\end{gathered}
$$

**Adaptation** The skyline in equation 15 covers extruded solids. Rectangles and foliage affect transmission separately. [Nikolov and Zeller (2003), eq. 1](https://www.frames.gov/documents/catalog/spa/nikolov_zeller_2003.pdf) use exponential canopy attenuation. Night Atlas uses leaf area density times path length inside each box in place of canopy leaf area index.

Estimate canopy parameters from independent observations with and without leaves. This direct-beam approximation omits light scattered back into the beam.

### Multiple scattering and surface reflections

The solver approximates the transport equation using isotropic scattering and midpoint exchange among diffuse surface patches and local air cells. Higher orders use a finite cube centred horizontally on the observer with its base at observer height. Cell emission has a half-cell distance floor. The sky integral supplies the last scattering event, so air cells use the accumulated power through the preceding order. The solver rejects excessive transferred power and reports successive emitted power per bin. This approximation omits self-exchange and external sky illumination.

Let s measure distance along direction d. At each wavelength, L is radiance, j is the primary volume source and p is a phase function with unit integral over outgoing solid angle. The stationary transport equation couples directions through scattering.

**Detail (80)** Along a ray, light decreases through extinction and increases through emission and scattering. This is the continuous theory behind the solver's finite approximation.

$$
\begin{gathered}
J_{\rm sca}=\beta_{\rm sca}\int_{4\pi}p(\mathbf d',\mathbf d)L(\mathbf d')\,d\Omega'\\
\frac{dL}{ds}=j+J_{\rm sca}-\beta_{\rm ext}L
\end{gathered}
$$

**Source** The [radiative transfer equation](https://www.pbr-book.org/3ed-2018/Light_Transport_II_Volume_Rendering/The_Equation_of_Transfer) balances loss, emission and incoming scatter. Compare [DISORT, eqs. 1–2](https://www.libradtran.org/lib/exe/fetch.php?media=disortreport1.1.pdf) in optical depth coordinates. Night Atlas uses finite cells and isotropic scattering.

Use scattering coefficients between zero and total extinction. Specify lamps, incoming sky radiance and surface boundary conditions once. Keep successive scattering orders separate so that the first order can be checked against Section 7.

For diffuse patches let B be outgoing radiant exitance, rho reflectance and E the incident irradiance from sources outside the patch exchange. F is the fraction leaving patch i that reaches j directly. Reciprocity converts incoming flux to irradiance.

**Detail (81–82)** Sum incoming light from other patches once. Add the reflected share to emitted power per area. Check reciprocity and allow for power escaping or absorbed in transit.

$$
\begin{gathered}
H_i=E_i+\sum_j F_{ij}B_j\\
B_i=B_i^{\rm emit}+\rho_i H_i,\qquad L_i^{\rm out}=B_i/\pi\\
A_iF_{ij}=A_jF_{ji},\quad F_{ij}\ge0,\quad\sum_j F_{ij}\le1
\end{gathered}
$$

**Adaptation** [Hanrahan (2000), lecture 12, p. 5](https://graphics.stanford.edu/courses/cs348b-00/lectures/lecture12/renderingequation.pdf) derives diffuse radiosity. Here the integral becomes a patch sum. The solver tracks watts per patch. The symmetric geometry factor gives area-weighted reciprocity.

Here A is patch area. The sum allows escape and attenuation. For coupled air and surfaces, exclude direct patch exchange from E and feed reflected light back to the atmosphere. Check the energy budget, residual and change with refinement. A small iteration step alone cannot establish accuracy.

### All-sky radiance and angular integration

All-sky light and detector reports a masked hemisphere, visible solid angle, mean radiance, horizontal sky irradiance and expected signal electrons. Receiver lux separately sums direct lamp and surface contributions. It excludes diffuse sky irradiance.

Sample the hemisphere uniformly in azimuth phi and sine of altitude a. For N altitude bands and K sectors, each cell covers the same solid angle. Evaluate radiance at cell centres with indices starting at zero.

**Model (83–84)** Use equal steps in azimuth and sine of altitude. Average radiance over visible cells only. For horizontal irradiance weight each cell by its projected solid angle.

$$
\begin{gathered}
\mu_i=\sin a_i=\frac{i+1/2}{N},\quad\varphi_j=\frac{2\pi(j+1/2)}{K},\quad\Delta\Omega=\frac{2\pi}{NK}\\
\bar L=\frac{\sum_{\rm visible} L_{ij}}{N_{\rm visible}}\quad(N_{\rm visible}>0)\\
E_{\rm sky}=\Delta\Omega\sum_{\rm visible} L_{ij}\mu_i
\end{gathered}
$$

**Derivation** The [solid-angle element](https://www.pbr-book.org/3ed-2018/Color_and_Radiometry/Radiometry) is the product of the increments in azimuth and sine of altitude. Dividing a hemisphere equally among NK cells gives 2π/(NK) steradians per cell. The horizontal projection in the irradiance integral is the sine of altitude. A fully blocked sky has no visible mean.

Count only visible cells and sum over those same cells. Report visible solid angle. Leave the mean undefined for a completely blocked sky. For constant radiance over an unobstructed hemisphere the horizontal irradiance must equal pi times radiance. Use a separate surface term for blocked directions. Refine near bright lamps and the skyline.

### Independent field validation

Field analysis reuses the predictions for each lamp at the same output across receivers and sightlines in one study. Calibration and field validation check units, instrument, calibration, response, datum and UTC against a fixed study. It accepts local readings, totals with independent background, or switching contrasts. It evaluates held-out sessions, bootstraps their errors 500 times when at least two are available and scores supplied predictive intervals. Verify actual session independence and instrument matching separately.

Before fitting, reserve entire sites or sessions for evaluation. Match the instrument response, position, orientation, time, units and background definition. For lamp switching, compare measured and predicted contrasts with the same exposure weights from Section 16. For absolute sky brightness, independently measure or model the background. Keep a log of excluded comparisons.

**Core (85–86)** Subtract the observation from the prediction. Bias keeps the sign, MAE measures typical error size and RMSE gives larger errors more weight. Include covariance in the uncertainty of the difference.

$$
\begin{gathered}
r_s=\widehat y_s-y_s,\qquad b=\operatorname{mean}(r_s),\quad \mathrm{MAE}=\operatorname{mean}(|r_s|)\\
\mathrm{RMSE}=\sqrt{\operatorname{mean}(r_s^2)}\\
u^2(r_s)=u^2(\widehat y_s)+u^2(y_s)-2\operatorname{Cov}(\widehat y_s,y_s)
\end{gathered}
$$

**Adaptation** [Hyndman and Athanasopoulos, section 5.8](https://otexts.com/fpp3/toolbox.html) give MAE and RMSE. Night Atlas uses prediction minus observation, so positive bias means overprediction. Each held-out session contributes once. Apply the [NIST covariance rule, eq. A-3](https://www.nist.gov/pml/nist-technical-note-1297/nist-tn-1297-appendix-law-propagation-uncertainty) to the difference between prediction and observation.

For field evaluation, use one matched summary per independent session s and report n. Positive bias means overprediction. Resample independent sites or sessions as blocks. Preserve shared calibration errors across blocks. Plot predictions against measurements, map signed residuals and inspect residuals against distance, brightness and viewing angle.

**Detail (87)** Count how many supplied intervals contain their observations. Divide by the number of intervals actually supplied. Coverage is undefined if there are none.

$$
\widehat C=\frac{\text{observations inside their intervals}}{\text{observations with intervals}}
$$

**Derivation** Average a zero-or-one indicator for each observed value falling inside its supplied interval. This is [empirical interval coverage](https://epiforecasts.io/scoringutils/reference/interval_coverage.html). Night Atlas includes both endpoints.

The command-line field analysis accepts inclusive bounds with a documented source. Record the intended coverage level separately. For coverage, construct each predictive interval for a future instrument reading, including measurement noise and justified model discrepancy. Input uncertainty alone can understate that range. Publish interval widths alongside coverage. The historical records cannot establish total-sky accuracy under the current spectral mismatch.

### Inverse estimation and identifiability

The fitted parameters are nonnegative flux multipliers, one per lamp. A unit response matrix is whitened by Cholesky factorization. The solver estimates singular values from its Gram matrix before adding any prior, then uses coordinate descent. It requires a prior for rank-deficient fits and reports the dependence.

Estimate lamp parameters theta from calibration measurements y only. Each column of X gives one lamp response at unit scale. Subtract any independent background from y. Use the measurement covariance C and, if available, a prior mean theta_0 and covariance P. Each covariance used must be positive definite. Set the prior cost to zero when no prior is supplied. For one independent reading, divide its squared error by the measurement variance. For example, a 2 lx error with 1 lx standard uncertainty adds 4 to the cost.

**Detail (88)** Fit nonnegative lamp strengths by minimizing the weighted mismatch with measurements. An optional prior penalizes departures from independent estimates. A prior can hide ambiguity in the data.

$$
\begin{gathered}
r=y-X\theta,\quad d=\theta-\theta_0\\
J_{\rm data}=r^\top C^{-1}r,\qquad J_{\rm prior}=d^\top P^{-1}d\\
\widehat\theta=\arg\min_{\theta\ge0}\big(J_{\rm data}+J_{\rm prior}\big)
\end{gathered}
$$

**Derivation** Combine [covariance-weighted residuals](https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.curve_fit.html) with [nonnegative least squares](https://docs.scipy.org/doc/scipy/reference/generated/scipy.optimize.nnls.html). Night Atlas weights the optional prior the same way and solves by coordinate descent.

Inspect the singular values of the noise-weighted Jacobian after scaling parameters to comparable units. For instance, electrical power and efficacy enter flux as a product. Illuminance alone cannot separate them when both are free. Fix one using independent measurements or report only the product. A prior can stabilize a fit while the data still leave that ambiguity unresolved.

### Lighting design under constraints

Compare lighting designs searches a finite list using shared draws. It ranks feasible candidates by weighted mean radiance at the study instant, breaking ties by dimmed power. The best candidate must also meet the empirical joint risk limit on a fresh sample. This sample check provides no guarantee about population risk.

Let x contain fixture locations, aiming angles, lamp types and dimming levels. Choose observing directions k at one instant with nonnegative weights and a positive weight sum. Minimize mean local lamp radiance in one declared band while meeting user-specified ground illumination requirements at all receiver points j.

**Model (89–90)** Rank feasible designs by average weighted radiance. A draw fails if any receiver misses its limits. Recheck the winning design on a fresh sample.

$$
\begin{gathered}
L_{\rm draw}=\frac{\sum_k w_k L_k}{\sum_k w_k},\qquad \text{score}=\operatorname{mean}_{\rm draws}(L_{\rm draw})\\
\text{failure rate}=\frac{\text{draws with any receiver outside limits}}{\text{draws tested}}\le\varepsilon
\end{gathered}
$$

**Night Atlas** The design objective averages directional radiance with user weights, then averages over shared draws. Among feasible designs with equal scores, the lower dimmed power wins. The user sets the allowed fraction of failed draws. Receiver limits are inclusive.

Specify the maximum observed fraction of failed draws epsilon before optimization. The goal is to limit the probability of any receiver falling outside its inclusive lux bounds. Evaluate candidate designs on fresh uncertainty draws, report the fraction violating any constraint and compare power use at equal service levels. Report infeasibility if the requirements cannot be met. These design constraints do not certify compliance with a lighting standard.

### Independent benchmarks and reproducibility

Numerical checks include analytic limits, off-axis comparison against the separate direct field model, a fine-grid optical depth comparison, optional supplied reference values and a doubled path-step calculation. Export run saves the full study, input and model fingerprints, seed, numerical settings and results. The command-line replay checks the hashes and numerical output. Independent solver comparisons require external reference data.

Check analytic limits first. Examples include inverse-square decay for an aligned point source in vacuum, zero scattered radiance without scattering, and the constant-sky integral above. Compare a second implementation on matched geometry, units, boundary conditions and wavelength bins. Test refinement of spatial, angular and spectral grids separately.

**Model (91)** Accept a numerical check when the difference fits the combined tolerance. The absolute part handles values near zero and the relative part scales with the reference.

$$
|y-y_{\rm ref}|\le\delta_{\rm abs}+\delta_{\rm rel}|y_{\rm ref}|
$$

**Night Atlas** The benchmark uses the same asymmetric tolerance rule as [NumPy isclose](https://numpy.org/doc/stable/reference/generated/numpy.isclose.html). Night Atlas chooses the tolerances and scales the relative term by the reference value.

Choose absolute tolerance in the output units and dimensionless relative tolerance before the run. The absolute term covers near-zero references. Record case counts, failures and the largest discrepancy. Agreement between solvers tests numerical consistency under shared assumptions. Field observations test how well those assumptions describe a site.

For each run, archive the scene, coordinate datum, UTC times, input file hashes, instrument calibration, model version, code revision, distributions and correlations, random generator and seed, sample count, grid settings, solver tolerances, exclusions and held-out data split. Include output units, uncertainty summaries and enough precision to replay the comparison.

## Moonlight in the planner

Sources: js/model/moonlight.js, js/model/research-visual-limit.js, tests/astronomy/test_moonlight.mjs.

Moonlight has a separate empirical law from the local lamp calculation. The planner uses the V-band scattering fit of Krisciunas and Schaefer (1991), A Model of the Brightness of Moonlight, PASP 103, 1033, DOI 10.1086/132921. All angles here are degrees. The Moon's illuminated fraction is F, separation from the target is rho, and a is geometric altitude. The 555 nm optical depth approximates V-band extinction. The model assumes a clear, unobstructed sky and omits eclipse dimming and excludes twilight and the inner 10 degrees around a risen Moon. It sets scattered moonlight to zero below the geometric horizon.

**Model (92–93)** Estimate illumination from phase angle and apply the wide-angle scattering fit. The scattering air mass differs from the direct transmission air mass in equation 18. Brightness is in nanolamberts.

$$
\begin{gathered}
\alpha=\arccos(2F-1),\quad C=1+0.35\max(0,1-\alpha/7)\\
I^*=C\,10^{-0.4(3.84+0.026\alpha+4\times 10^{-9}\alpha^4)}\\
X_s(a)=(1-0.96\cos^2 a)^{-1/2}\\
f(\rho)=10^{5.36}(1.06+\cos^2\rho)+10^{6.15-\rho/40}\\
B_m=f(\rho)I^*e^{-\tau X_s(a_m)}(1-e^{-\tau X_s(a_t)})
\end{gathered}
$$

**Adaptation** [Krisciunas and Schaefer (1991), eqs. 3, 15, 20–21 and section 3](https://doi.org/10.1086/132921) give the phase law, opposition surge and scattering fit. Night Atlas interpolates the surge linearly within 7 degrees of full Moon and excludes separations below 10 degrees.

**Model (94)** Add the lunar contribution relative to the same assumed dark sky used for the lamps. Use the resulting ratio in equation 63 for the planner only.

$$
\begin{gathered}
B_{\rm dark}=34.08\exp(20.7233-0.92104\times21.7)\\
R_{\rm plan}=R+B_m/B_{\rm dark},\quad V_{\rm sky}=21.7-2.5\log_{10} R_{\rm plan}
\end{gathered}
$$

**Adaptation** [Krisciunas and Schaefer (1991), eq. 1](https://doi.org/10.1086/132921) gives the conversion to nanolamberts. Night Atlas divides lunar brightness by the assumed dark background in the same units and adds this ratio to equation 62.

The 16 wide-angle entries of Table 2 are reproduced at their published precision. This checks implementation only. Atmospheric variation, local sky brightness, spectral differences and observer adaptation limit field accuracy.
