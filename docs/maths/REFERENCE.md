# Night Atlas mathematical reference

Start with equations 3, 5, 70 and 85 for lamp calibration. Use SI units unless marked otherwise. Angle inputs are in degrees. Convert them to radians for trigonometric functions. Symbols are local to each section. Core equations cover lamp calibration and prediction errors. Model equations support specific features. Detail covers implementation and derivations. Legacy is for older results only.

## Lamp output and angular photometry

Sources: js/model/lamp-output.js, js/model/ground-photometry.js, js/model/surface-sky.js, js/ui/atlas-inspector.js, tests/model/test_calibration.mjs.

For nominal lamps, P denotes electrical power, eta luminous efficacy, d_l and d_c dimming factors, and u the upward emission fraction. The ground and surface models use the same emitted flux after calibration and dimming. The ground calculation uses its downward fraction. The surface model converts the total to radiant power before splitting it between hemispheres. The default exponent n is 1.7. Conversion at 683 lm/W assumes that all radiant power is emitted at 555 nm and does not represent broadband lamp power.

**Model (1)** Start with electrical watts times lumens per watt. Multiply by the combined dimming factor d, which is zero for a disabled lamp. Only the 555 nm model divides by 683 for radiant watts.

$$
d=d_l d_c\ \text{if enabled, else }0,\qquad \Phi=P\eta d,\qquad Q=\Phi/683
$$

**Model (2)** Split radiant power between upward and downward light. Increasing n concentrates the downward beam near the vertical. These intensities are in watts per steradian.

$$
I_\uparrow=\frac{Qu}{2\pi},\quad I_\downarrow(\mu)=\frac{Q(1-u)(n+1)}{2\pi}\mu^n
$$

## Ground illuminance

Sources: js/model/ground-photometry.js, js/model/installation.js.

For a lamp above the receiver, let R be the slant distance and mu the incidence cosine. Use d from equation 1 for the output fraction. E is illuminance in lux, h the vertical separation between lamp and receiver, and r the horizontal offset. The planner sums direct light at the observer. New scenes use local east and north coordinates and subtract observer ground elevation and receiver height from each lamp elevation plus mounting height. Legacy scenes retain their flat offsets. Paired comparisons keep the ground receiver beneath the first baseline lamp. An upward-facing receiver records zero contribution from a lamp at or below its height; coincident source and receiver positions are rejected. This helper excludes shadows and reflection.

**Core (3)** At fixed intensity, a level meter receives less light when the lamp is farther away or more oblique. Here h is the lamp height above the meter. Use the intensity in candela aimed toward the meter. The extra factor h/R comes from the angle.

$$
R=\sqrt{r^2+h^2},\quad \mu=\frac{h}{R},\qquad E=\frac{I_v}{R^2}\,\mu=\frac{I_v h}{R^3}\quad (h>0)
$$

**Model (4)** For each lamp, divide the downward flux by the squared distance and apply the beam and meter angles together. The beam contributes n powers of the cosine and the meter contributes one.

$$
k=n+1,\qquad E_l=\frac{k\Phi(1-u)}{2\pi R^2}\mu^k,\qquad E_{\rm scene}=\sum_l E_l
$$

A lamp can instead use a direct illuminance reading at full output. Measure horizontal lux E_ref after subtracting background and excluding reflected light. Record the horizontal offset r_ref and the vertical distance h_ref from meter to lamp. The simpler model assumes constant intensity below the lamp, equivalent to n = 0. Use R_ref for the slant distance at the meter. It predicts illuminance elsewhere using only projection, distance and dimming. For example, take h = 3 m, r_ref = 0 m, r = 4 m and a direct reading of 10 lx. At full output R grows from 3 to 5 m, giving 10 times (3/5) cubed, or 2.16 lx. Directional beams can break this assumption.

**Core (5)** Use one direct reading to predict another. At the same height and full output, multiply the reading by the factor (old slant distance / new slant distance)³. This assumes the same intensity in both directions.

$$
\begin{gathered}
I_0=\frac{E_{\rm ref} R_{\rm ref}^3}{h_{\rm ref}}\\
E=d\,E_{\rm ref}\frac{h}{h_{\rm ref}}\left(\frac{R_{\rm ref}}{R}\right)^3
\end{gathered}
$$

**Detail (6)** Converting the reference back to lumens keeps the original upward output. The upward fraction changes because the new downward estimate changes the total.

$$
\Phi_{\downarrow}=2\pi I_0,\quad \Phi_{\uparrow}=P\eta u,\quad u_{\rm eff}=\frac{\Phi_{\uparrow}}{\Phi_{\downarrow}+\Phi_{\uparrow}}
$$

The two fluxes here refer to full output. Calibration preserves nominal upward lumens and updates downward light, including light incident on reflecting surfaces. One reading cannot establish beam shape or sky radiance. Check this assumption at another position. Use measured angular tables for strongly directional fixtures.

## Coordinates and geometry

Sources: js/model/scene-geometry.js, js/model/scene-geometry-adapters.js, js/model/study-geometry.js, js/model/atlas-utils.js.

For a zero-length segment, use the distance to its single endpoint. WGS84 coordinates are transformed to a local East-North-Up frame; C denotes metres per degree in the flat preview. In equations 7 and 8, phi is latitude, lambda is longitude and subscript 0 marks the origin. Each b is a local intermediate value. The building preview uses the shortest longitude difference across the antimeridian. Overlay centering averages vertex longitudes relative to the first vertex and constrains the center latitude to 85 degrees north or south.

**Detail (7)** Convert longitude, latitude and height to Earth-centred metres for map geometry. N is the prime vertical radius of curvature, a the equatorial radius and e the ellipsoid eccentricity.

$$
\begin{gathered}
N=\frac{a}{\sqrt{1-e^2\sin^2\phi}},\quad b=(N+h)\cos\phi\\
x=b\cos\lambda,\quad y=b\sin\lambda,\quad z=[N(1-e^2)+h]\sin\phi
\end{gathered}
$$

**Detail (8)** Subtract the origin first. Combine the Earth-centred x and y offsets using the origin longitude, then split the remaining displacement into north and up using the origin latitude.

$$
\begin{gathered}
b=\Delta x\cos\lambda_0+\Delta y\sin\lambda_0\\
E=-\Delta x\sin\lambda_0+\Delta y\cos\lambda_0\\
N_{\rm local}=\Delta z\cos\phi_0-b\sin\phi_0\\
U=\Delta z\sin\phi_0+b\cos\phi_0
\end{gathered}
$$

**Detail (9)** For the local map approximation, longitude spans less ground toward the poles. The overlay centre is a vertex average, so adding vertices can move it.

$$
x\simeq C\cos\phi_0\Delta\lambda_{deg},\quad y\simeq C\Delta\phi_{deg},\quad \bar{\mathbf{p}}=N^{-1}\sum_i\mathbf{p}_i
$$

**Detail (10)** Compute a footprint area by summing signed triangles around its boundary. Close the polygon by returning to the first vertex. Take the absolute value once at the end.

$$
A=\tfrac12\left|\sum_i(x_i y_{i+1}-y_i x_{i+1})\right|
$$

**Detail (11)** Project the point onto the line, then limit the result to the segment. A value of q outside the segment becomes 0 or 1, selecting the nearer endpoint.

$$
\begin{gathered}
\mathbf s=\mathbf b-\mathbf a,\qquad \mathbf w=\mathbf p-\mathbf a\\
q=\operatorname{clip}_{[0,1]}\frac{\mathbf w\cdot\mathbf s}{\mathbf s\cdot\mathbf s},\qquad d=\|\mathbf w-q\mathbf s\|
\end{gathered}
$$

## Ray obstruction and skyline

Sources: js/model/scene-geometry.js, js/model/surface-sky.js.

a and A denote altitude and azimuth. The obstruction calculation requires a height for every building. A ray travelling up from below an elevated building can meet its base before reaching a wall or roof.

**Model (12)** Start at the observer and move t metres along a unit direction. Azimuth runs clockwise from north. The last coordinate gives the vertical rise per metre.

$$
\mathbf{v}=(\cos a\sin A,\cos a\cos A,\sin a),\quad \mathbf{r}(t)=\mathbf{o}+t\mathbf{v}
$$

**Detail (13)** Find where a ray meets a plane or a wall line. Skip parallel cases. For walls the cross product means the two-dimensional determinant in the horizontal plane.

$$
t_{plane}=\frac{(\mathbf{c}-\mathbf{o})\cdot\mathbf{n}}{\mathbf{v}\cdot\mathbf{n}},\quad t_{wall}=\frac{(\mathbf{a}-\mathbf{o})\times\mathbf{s}}{\mathbf{v}\times\mathbf{s}}
$$

**Detail (14)** Keep a wall intersection only if it lies along the finite edge and within its height. Check the nearest forward hit, allowing for numerical tolerance.

$$
q_{wall}=\frac{(\mathbf{a}-\mathbf{o})\times\mathbf{v}}{\mathbf{v}\times\mathbf{s}},\quad 0\le q_{wall}\le1
$$

**Model (15)** Subtract the highest roof angle in the target direction from its altitude. The skyline starts at zero. An actual ray test determines obstruction.

$$
a_{\rm clear}=a-a_h,\qquad a_h=\max\bigl(0,\max_j\operatorname{atan2}(z_j-z_o,d_j)\bigr)
$$

## Astronomy and transmission

Sources: js/model/messier-catalogue.js, js/model/observation-astronomy.js, js/model/observing-model.js, js/vendor/astronomy-engine.js, js/vendor/README.md.

Fixed targets use J2000 coordinates. Planets default to topocentric equator-of-date ephemerides at the selected UTC. Manual right ascension in decimal hours and declination in degrees use the same frame. Each supplied coordinate stays fixed across the timeline. A manual apparent magnitude replaces the ephemeris magnitude in the forecast. The unit directions v_t and v_m point toward the target and Moon. Refraction is excluded. Transmission is evaluated at target altitudes of at least 10 degrees.

**Detail (16)** Rotate a fixed catalogue direction to the observing date. One hour of right ascension spans 15 degrees. Planet coordinates of date need no J2000 rotation.

$$
\mathbf{q}_{date}=R_{EQJ\to EQD}(t)\mathbf{q}_{J2000},\quad \alpha_{deg}=15\alpha_{hours}
$$

**Model (17)** The dot product of two unit directions gives the cosine of their separation. Take the inverse cosine to get the angle between the Moon and the target.

$$
\cos\gamma=\mathbf{v}_t\cdot\mathbf{v}_m
$$

**Model (18)** A lower target usually means more air along the path. Calculate air mass X first, then the fraction T of light transmitted through optical depth tau.

$$
k=\frac{0.50572}{(a_{\rm deg}+6.07995)^{1.6364}},\qquad X=\frac{1}{\sin a+k},\quad T=e^{-\tau X}
$$

## Planning and field geometry gates

Sources: js/model/observing-model.js, js/model/observation-astronomy.js, js/ui/observing-map.js, js/model/dark-spots.js, tests/model/test_dark_spots.mjs.

Solar, transmission and lunar criteria are evaluated independently. Field thresholds are specified by the observing protocol. The thresholds below describe the planner. The separate field screen requires the Sun below -18.25 degrees and Moon below -1 degree to pass.

The darkest spot finder samples a disk of radius R (100, 250 or 500 m) in local east and north coordinates. It uses 111320 m per degree of latitude and scales longitude by the cosine of the initial latitude. It samples a square grid with spacing R/8 inside the disk and 48 evenly spaced perimeter points. Two further passes sample a 5 by 5 grid around each of up to three leading positions, with spacing R/24 then R/72. Each pass keeps centres at least R/2 apart. This finite search can miss narrow openings and local minima.

Each sample uses the same UTC instant, heights and lamp configuration. The finder recomputes target geometry and rejects altitudes below 10 degrees, obstructed sightlines and unavailable radiance estimates. It ranks the remaining points by increasing directional lamp radiance, breaking ties by distance. The visibility forecast is reported separately. When the current site passes the checks, the finder reports only improvements larger than one part in a billion, as 100 times the reduction divided by the current radiance. A zero baseline offers no reduction. If the current site fails the checks, the finder reports absolute values.

Map polygons screen out loaded water and, in building mode without saved geometry, building footprints. A ray crossing a mapped wall below its estimated roof height blocks the target. Map geometry does not enter the radiance integral. The finder also excludes approximate strips around loaded transport lines, using half-widths of 12 m for motorways and trunk roads, 8 m for primary and secondary roads, rail and transit, 6 m for tertiary roads and 4 m for minor roads. These heuristic checks depend on tile coverage and cannot establish access.

**Detail (19)** Each planner check gives one point when true. The Sun must be at least 18 degrees below the horizon for the first point. At least 80% transmission earns the second.

$$
c_S=\mathbf{1}[a_S\le-18^\circ],\quad c_T=\mathbf{1}[T\ge0.80]
$$

**Detail (20)** The Moon can be below the horizon or at least 60 degrees from the target. Count passes only for targets at least 10 degrees high. This count is a planning aid.

$$
c_M=\mathbf{1}[a_M<0^\circ\ \lor\ \gamma\ge60^\circ],\quad S=c_S+c_T+c_M\ (a_t\ge10^\circ)
$$

## Directional single scattering

Sources: js/model/observing-model.js, js/model/surface-sky.js.

The atmosphere is represented by a slab of height H=8 km with optical depth tau and single scattering at 555 nm. Natural sky emission is excluded. In equation 23, s runs from the observer along the view, r runs from emitter e to that point and V is 1 for an unobstructed source path or 0 otherwise. Intensity is zero outside the emitting hemisphere. The optional surface-glow/2-field method translates lamps and saved rectangles relative to the actual observer height, terminates the sightline at (8000 minus observer height)/sin(altitude), and includes all saved rectangles in obstruction calculations. Mounted models start direct integration at the lamp-height crossing. New map scenes use surface-glow/4-mounted, which also pairs surface samples as in equation 27. Earlier scenes retain their saved integration method.

**Detail (21)** These curves describe which way light scatters. The input c is the cosine of the scattering angle. Positive g favours forward scattering in the second curve.

$$
p_R(c)=\frac{3(1+c^2)}{16\pi},\quad p_{HG}(c;g)=\frac{1-g^2}{4\pi(1+g^2-2gc)^{3/2}}
$$

**Model (22)** The planner assumes a 70/30 mix of the two curves. Divide vertical optical depth by slab height H to get attenuation per metre.

$$
p(c)=0.7\,p_R(c)+0.3\,p_{HG}(c;0.6),\qquad \beta=\tau/H
$$

**Model (23)** At each point along the sightline, find the light arriving from each visible source. Multiply by the fraction scattered toward the observer and the transmission back. Add contributions along the path.

$$
L(\mathbf v)=\sum_e\int_0^{s_{\max}}\frac{I_e(\mathbf d)V_e(s)}{r^2}\,\beta\,p(c)\,e^{-\beta(r+s)}\,ds
$$

## Quadrature and one diffuse reflection

Sources: js/model/observing-model.js, js/model/surface-sky.js, js/model/building-light-transport.js, js/model/observer-illuminance.js.

Integration uses Gauss quadrature over 256 intervals by default and includes one diffuse surface reflection. For the direct upward term in new scenes, start at distance a where the sightline first reaches lamp height. Let p be the lamp position relative to the observer and v the unit viewing direction. Skip this term if a reaches the end of the path. A sightline through a point source has no finite prediction. For diffuse reflection and legacy integration use a = 0 and a one-metre scale. Sum direct, ground and facade contributions by source lamp. For positive total lamp radiance, divide the sum for each lamp by that total to obtain its share along the selected sightline.

**Detail (24)** Begin the direct upward calculation where the view reaches lamp height. The distance from there to the lamp sets the first sampling scale.

$$
a=\max(0,p_z/v_z),\qquad s_0=\lVert a\mathbf v-\mathbf p\rVert
$$

**Detail (25)** Divide the path in logarithmic coordinates to put more samples near the start. Use two points in each interval, equally spaced around its midpoint.

$$
\begin{gathered}
\Delta u=\frac{\ln(1+(s_{\max}-a)/s_0)}{N}\\
u_{i,\pm}=\left(i+\frac12\pm\frac{1}{2\sqrt3}\right)\Delta u
\end{gathered}
$$

**Detail (26)** Convert the two points back to metres. Their weights account for longer intervals farther along the path. Multiply each sample by its weight before adding.

$$
s=a+s_0(e^u-1),\qquad w=\tfrac12 s_0 e^u\Delta u\quad (u=u_{i,\pm})
$$

The planner takes four samples per side of each rectangle. The spectral transport model takes eight by default. Both use the same area weights for sky radiance and receiver illuminance. Odd sample counts and versions through surface-glow/3-mounted use cell centres at (i + 0.5) divided by the sample count, minus 0.5. Shadows and narrow beams can still require finer sampling.

**Detail (27)** For an even count of samples per side, group adjacent cells in pairs. Evaluate two Gauss points in each pair along both axes. Panel index k starts at zero and ends at half the sample count minus one.

$$
\begin{gathered}
\xi_{k,\pm}=\frac{2k+1\pm1/\sqrt3}{n_c}-\frac12,\qquad \Delta A=\frac{wl}{n_c^2}\\
\mathbf x_{ij}=\mathbf c+w\xi_i\mathbf u+l\xi_j\mathbf b
\end{gathered}
$$

**Model (28)** A surface catches more light when it faces the source. Multiply incoming power by reflectance rho to obtain reflected watts. A blocked path has V equal to zero.

$$
\begin{gathered}
\mu_{\rm in}=\max(0,-\hat{\mathbf d}\cdot\mathbf n),\qquad T=V e^{-\beta r}\\
Q_{\rm hit}=\frac{I(\mathbf d)}{r^2}\,\mu_{\rm in}\,\Delta A\,T,\qquad Q_{\rm ref}=\rho Q_{\rm hit}
\end{gathered}
$$

**Model (29)** A diffuse surface sends the most power per steradian along its normal. Use only the outward hemisphere. Dividing by pi preserves the reflected power.

$$
I_{ref}(\mathbf{w})=\frac{Q_{ref}}{\pi}\max(0,\hat{\mathbf{w}}\cdot\mathbf{n})
$$

**Model (30)** Track where the emitted watts go separately from what reaches the observer. Unintercepted power includes light outside the sampled surfaces. Add the three radiances for the local sky.

$$
\begin{gathered}
Q_{\rm abs}=Q_{\rm hit}-Q_{\rm ref},\qquad Q_{\rm res}=Q_{\rm emit}-Q_{\rm hit}\\
L_{\rm local}=L_{\rm direct}+L_{\rm ground}+L_{\rm facade}
\end{gathered}
$$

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

**Model (32)** First add irradiance from visible sources in each bin. Then weight each bin by the daylight eye response to get lux. The visibility factor and eye response play different roles.

$$
\begin{gathered}
\mu_e=\max(0,-\hat{\mathbf d}_e\cdot\mathbf n_r),\qquad T_{e,k}=V_e e^{-\beta_k r_e}\\
E_k=\sum_e\frac{I_{e,k}\,\mu_e\,T_{e,k}}{r_e^2},\qquad E_{\rm lux}=683\sum_k V_k E_k
\end{gathered}
$$

**Model (33)** A sky meter also sees distant lights and natural backgrounds. Add only independent components for the same time, direction and band. A total requires all five background contributions.

$$
\begin{gathered}
L_{\rm bg}=L_{\rm regional}+L_{\rm airglow}+L_{\rm starlight}+L_{\rm lunar}+L_{\rm twilight}\\
L_{\rm total}=L_{\rm local}+L_{\rm bg}
\end{gathered}
$$

## Ground preview and shadow statistics

Sources: js/model/atlas-preview-physics.js, js/model/atlas-facade-reflection.js.

The preview radius defines the displayed extent. The default display grid has N_A = 96 sectors and N_R = 32 rings. The disk summary samples N_s = 384 directions independently. Along each bearing, pair footprint crossings to obtain near and far distances. A building spanning heights b to t casts a shadow from the projection of its near base to that of its far roof. Clip the base to ground level. Multiply each distance by h/(h minus the corresponding height). Skip buildings entirely above the lamp or below the ground. A roof at or above lamp height extends the shadow to infinity. Count overlapping intervals once and clip to the disk for disk statistics.

For each open ring, multiply downward flux by the difference in equation 35 and divide by ring area. The grid masks cells at shadow boundaries separately. The disk summary uses the projected intervals directly. To retain small differences, the implementation evaluates the tail ratio with log1p and expm1. This keeps the mean of a shrinking disk close to the point reading beneath the lamp.

**Detail (34)** This rule sets the size of the map preview in metres. The 4 and 120 metre bounds limit drawing extent. Light continues beyond the disk.

$$
R=\operatorname{clip}_{[4,120]}\left[h(1.88+1.85\min(1,5u))\right]
$$

**Detail (35)** The tail is the fraction of downward light landing beyond radius r on unobstructed ground. Subtract the tails at each merged shadow boundary to count blocked light once.

$$
\begin{gathered}
F(r)=\left(\frac{h}{\sqrt{h^2+r^2}}\right)^{n+1}\\
B=\frac{1}{N_s}\sum_{a,j}\big[F(r_{\rm start})-F(r_{\rm end})\big]
\end{gathered}
$$

**Model (36)** Average direct lux is the downward lumens reaching the disk divided by its area. Remove both the light beyond the disk and the light blocked inside it.

$$
f_{\rm lit}=\max(0,1-F(R)-B),\qquad \bar E_{\rm direct}=\frac{\Phi(1-u)f_{\rm lit}}{\pi R^2}
$$

**Detail (37)** Shadow area depends on squared radii. Use the summary directions for the shadow fraction and the display sectors for each grid cell. Outer cells cover more ground.

$$
\begin{gathered}
f_{\rm shadow}=\min\left(1,\frac{\sum_{a,j}(r_{\rm end}^2-r_{\rm start}^2)}{N_s R^2}\right)\\
A_j=\frac{\pi(2j+1)}{N_A}\left(\frac{R}{N_R}\right)^2
\end{gathered}
$$

**Model (38)** Divide the reflected lumens landing inside the disk by its area. This is a disk average. A meter at one point can read a different value.

$$
\bar E_{ref}=\Phi_{ref,disk}/(\pi R^2)
$$

## Facade preview sampling

Sources: js/model/atlas-facade-reflection.js, js/model/atlas-preview-physics.js, js/model/study-geometry.js, js/ui/facade-shader.js, js/ui/lighting-mesh.js, js/ui/ground-preview.js, js/ui/ground-preview-worker.js, js/ui/lux-palette.js, tests/model/test_interreflections.mjs, tests/ui/test_lighting_mesh.mjs.

For a visible wall, multiply the lamp intensity in equation 2 by the incidence cosine and divide by squared range. Multiply the resulting lux by the wall reflectance (default 0.4) and add the luminous exitance from later reflections. Divide by pi for Lambertian luminance in candela per square metre. For horizontal ground, use equation 4 and add the reflected illuminance from all sampled orders. The inspector reports the selected lamp's mean over its full disk. Light from two or more bounces is already included in reflected and total illuminance.

Use 384 bearings for the disk summary and upward visibility. For each bearing, take the union of blocked elevation intervals. Trace eight equal-flux samples per interval to the first face. For the upper beam, use equal steps in sine of elevation. For the lower beam, use equation 39. The local transport includes footprints within the larger of 85 metres and 1.6 times the disk radius. More distant buildings can still affect upward visibility. Narrow objects between bearings may be missed.

At each exterior wall hit, multiply the arriving lumens by that wall's reflectance. Sample outgoing directions with probability density equal to the cosine of the angle to the outward normal divided by pi. This accounts for the diffuse angular distribution. Each packet follows the nearest intersection, including along upward paths. After the first reflection, sample one continuation per packet at each wall with fixed samples indexed by path and depth. Stop at ground, escape, absorption, or eight reflections. Record any surviving flux at the cutoff separately. The preview excludes specular, ground and roof reflections.

Divide the flux reaching each ground cell by its area. For display, smooth nonempty sectors within a ring separately for the first reflection and for later ones, preserving ring flux. Deposit indirectly reflected wall flux on its own area-normalized grid with bilinear weights. WebGL interpolates the grids and adds lamps in linear units before applying colours. The staggered dots, antialiasing and edge fade affect only the display.

**Detail (39)** The difference between two tail fractions gives the light hitting a wall. Split it into eight equal shares to choose eight sample heights.

$$
\begin{gathered}
\Delta F=F_{\rm start}-F_{\rm end},\qquad \Phi_{\rm hit}=\Phi_{\rm sector}\Delta F\\
\mu_j=\left[F_{\rm end}+\frac{j+1/2}{8}\Delta F\right]^{1/(n+1)}
\end{gathered}
$$

**Detail (40)** Generate 64 cosine-weighted directions per first wall sample. The fractional turn spreads them around the normal. Rotate them and pair each downward direction with its upward mirror.

$$
\mu_i=\sqrt{(i+1/2)/64},\quad \varphi_i=2\pi\operatorname{frac}((i+1/2)0.6180339887498949)
$$

**Detail (41)** Split the first wall sample's reflected lumens equally among all 128 packets. For open sky, subtract the mean blocked solid angle per radian of azimuth.

$$
\begin{gathered}
\Phi_{\rm packet}=\frac{\Phi_{\rm ref}}{128}\\
f_{\rm up,visible}=1-\frac{1}{N_s}\sum_{a,j}(\sin e_{\rm high}-\sin e_{\rm low})_{a,j}
\end{gathered}
$$

## Telescope optics

Sources: js/model/telescope.js.

D denotes aperture diameter; f_t and f_e are the telescope and eyepiece focal lengths.

**Model (42)** Divide telescope focal length by eyepiece focal length for magnification. Divide aperture by magnification for exit pupil. Use the same length units throughout.

$$
M=f_t/f_e,\quad D_{exit}=D/M,\quad f_{ratio}=f_t/D
$$

## Instrumental aperture photometry

Sources: js/model/stellar-detection.mjs.

The camera point-source model assumes independent noise contributions and a uniform background. Here b and d are sky and dark rates per pixel, sigma_R is read noise and N is the variance excluding source noise. Omit n/m for a known background.

**Model (43)** A source produces F electrons per second for t seconds. Estimate sky and dark noise plus read noise over n aperture pixels. A finite background sample of m pixels adds uncertainty.

$$
\begin{gathered}
A_{\rm eff}=n(1+n/m),\qquad S=Ft\\
N=A_{\rm eff}\big[(b+d)t+\sigma_R^2\big]
\end{gathered}
$$

**Model (44)** Signal-to-noise compares the source count to its combined noise. To find the faintest usable rate, solve for the count needed at threshold q and divide by exposure time. Zero signal gives zero SNR.

$$
\begin{gathered}
\mathrm{SNR}=\frac{S}{\sqrt{S+N}}\\
S_{\rm lim}=\frac{q}{2}\left(q+\sqrt{q^2+4N}\right),\qquad F_{\rm lim}=S_{\rm lim}/t
\end{gathered}
$$

**Detail (45)** With sky noise dominant and equipment unchanged, twice the sky rate needs twice the exposure to match the original depth. The logarithm expresses any remaining gain in magnitudes.

$$
t_{2,matched}=t_1\frac{b_2}{b_1},\quad \Delta m_{lim}=1.25\log_{10}\frac{t_2}{t_{2,matched}}
$$

## Detection classification contract

Sources: js/model/observing-opportunity.js.

Optional detection classifications require an explicitly stated criterion and do not imply a detection probability.

**Detail (46)** For a valid prediction interval from l to u, even the upper end falls below the threshold q minus the margin m. A point prediction uses equal endpoints.

$$
\mathrm{Unfavorable}:u<q-m
$$

**Detail (47)** An interval touching or overlapping the margin counts as borderline. This includes exact equality at either edge.

$$
\mathrm{Borderline}:\ [l,u]\cap[q-m,q+m]\ne\varnothing
$$

**Detail (48)** A favourable classification requires the entire interval to clear the upper margin. A blocked or unsupported sightline is handled first.

$$
\mathrm{Favorable}:l>q+m
$$

## Scene comparison and exact UTC

Sources: js/model/installation.js.

Changes are calculated as alternative minus baseline. All dates and times use UTC.

**Model (49)** Subtract the baseline from the alternative. Divide by the baseline only when it is positive. For example, 10 lx falling to 8 lx is a change of minus 20%.

$$
\Delta y=y_{alt}-y_{base},\quad \Delta y_{\%}=100\Delta y/y_{base}\ (y_{base}>0)
$$

**Detail (50)** The time slider starts at noon UTC. Each minute advances the timestamp by 60,000 milliseconds. An offset of 720 minutes reaches the following midnight.

$$
t_{UTC}=t_{date,12:00Z}+60000m_{offset}\quad\text{(milliseconds)}
$$

## Field integration and paired statistics

Sources: scripts/cli/field-comparison.mjs, js/model/field-statistics.js, scripts/cli/field-convergence.mjs, tests/field/test_field_statistics.mjs, docs/field/README.md.

The default field cone has N = 4 rings and K = 16 sectors. The field-comparison/2 tool permits refinement of both counts. The equations describe the default simple-pair calculation and equally weighted descriptive pair means. Primary results are averaged within each independent session, then equally across sessions. Pilot observations, tuning and evaluation are analyzed separately.

For chronological B–A–B exposure midpoints t1,t2,t3, w=(t3-t2)/(t3-t1), giving contrast weights (-w,1,-(1-w)). A–B–A reverses their signs. The same weights apply to each predicted component and to measured radiance. Standard uncertainty is the square root of a-transpose C a for the actual covariance C; the supplied correlation matrix must be positive semidefinite. Measurements and changes retain their signs. Improvement from including reflection is the absolute direct residual minus the absolute residual with reflection included. Calibration uncertainty shared across sessions requires a separate joint analysis; the CLI does not estimate a confidence interval for it.

**Detail (51)** Divide the instrument's full angular width delta into a cone of equal solid-angle samples. The default uses four rings and sixteen sectors with zero-based indices.

$$
\mu_i=1-\left(1-\cos\frac{\delta}{2}\right)\frac{i+1/2}{N},\qquad \varphi_j=2\pi\frac{j+1/2}{K}
$$

**Model (52)** Average the 64 default directions for one exposure. Subtract exposure B from A for a simple pair. Longer sequences require time weights.

$$
\bar L=\frac{1}{NK}\sum_{i,j}L(\mu_i,\varphi_j),\qquad \Delta L_{\rm meas}=L_A-L_B
$$

**Model (53)** Shared errors can cancel when readings are subtracted. Positive correlation rho reduces the uncertainty of a difference. Independent readings have zero correlation.

$$
u_\Delta=\sqrt{\max(0,u_a^2+u_b^2-2\rho u_au_b)}
$$

**Model (54)** For paired exposures, compare predicted and observed changes. Bias keeps the sign. Mean absolute error prevents opposite errors from cancelling. Average within sessions first.

$$
\begin{gathered}
r_i=\Delta L_{{\rm pred},i}-\Delta L_{{\rm meas},i}\\
\mathrm{bias}=\operatorname{mean}(r_i),\quad \mathrm{MAE}=\operatorname{mean}(|r_i|)
\end{gathered}
$$

## Retained visual heuristic and satellite bins

Sources: js/model/visual-targets.js, js/model/satellite-class.js.

This retained heuristic does not provide evidence for current visibility predictions. VIIRS radiance classes supply contextual information.

**Legacy (55)** Keep this extinction correction only to interpret earlier estimates. It treats one air mass as the reference. The current model uses the zenith air mass in equation 63.

$$
k=2.5\log_{10}(e)\tau\max(0,X-1),\quad B_0=108000\,10^{-8.68}
$$

**Legacy (56)** This earlier sky ratio includes only local lamp light over an assumed natural sky. Equation 62 also allows a documented regional contribution.

$$
R_B=1+683L_{lamp}/B_0,\quad \mu_{sky}=21.7-2.5\log_{10}R_B
$$

**Legacy (57)** The older stellar estimate starts from magnitude 6.5 and applies equipment gain and two penalties. Use equation 63 for the current automatic estimate.

$$
m_{lim}=6.5+g-1.25\log_{10}R_B-k
$$

**Model (58)** Spread the object's light over an ellipse with full axes A and B in arcminutes. Use the area for mean surface brightness. The historical contrast calculation additionally includes extinction k.

$$
\begin{gathered}
A_{\rm sky}=900\pi AB,\quad \mu_{\rm mean}=m+2.5\log_{10}A_{\rm sky}\\
\mu_{\rm obj}=\mu_{\rm mean}+k,\quad C=10^{0.4(\mu_{\rm sky}-\mu_{\rm obj})}
\end{gathered}
$$

## Numerical verification

Sources: scripts/checks/numerical-cases.mjs, tests/model/test_replay.mjs, tests/model/test_building_transport.mjs, tests/model/test_surface_sky.mjs, tests/model/test_physics.mjs, tests/model/test_scene_geometry.mjs.

Numerical convergence assesses computational stability but does not establish empirical accuracy.

**Model (59)** Compare two numerical resolutions relative to the finer result. When that result is zero, report the absolute difference. Close agreement establishes only numerical stability.

$$
\epsilon_{rel}=|y_{coarse}-y_{fine}|/|y_{fine}|\quad(y_{fine}\ne0)
$$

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

## Automatic research stellar limit

Sources: js/model/research-visual-limit.js.

The hypothetical stellar limit (research-visual-limit/5) assumes a 7 mm pupil, a 6.5 mag zenith reference and natural sky brightness of 21.7 mag/arcsec². Lamp and optional regional contributions use monochromatic radiance at 555 nm. The regional term must exclude modeled local lamps; if omitted, L_reg=0. The model applies only during moonless astronomical night. Human visual response and empirical error have not been calibrated, and the calculation does not constitute an object detector.

**Model (61)** A 7 mm pupil limits usable aperture. Calculate the effective diameter in millimetres before converting it to gain. With the unaided eye, gain is zero.

$$
D_{\rm eff}=\min(D,7M),\qquad G=5\log_{10}(D_{\rm eff}/7)
$$

**Model (62)** Compare natural sky plus artificial light to natural sky alone. A ratio of 2 means twice the assumed luminance. Exclude local lamps from the regional term.

$$
B_0=108000\,10^{-8.68},\quad R=1+683(L_{lamps}+L_{reg})/B_0
$$

**Model (63)** Start at magnitude 6.5, add equipment gain, then subtract sky and air penalties. This hypothetical stellar limit assumes darkness and a Moon below the horizon.

$$
\begin{gathered}
P_{\rm sky}=1.25\log_{10}R,\quad P_{\rm air}=\frac{2.5\tau}{\ln 10}\big[X(a)-X(90^\circ)\big]\\
m_{\rm lim}=6.5+G-P_{\rm sky}-P_{\rm air}
\end{gathered}
$$

The target-visibility/1 comparison represents Polaris as an individual star. Unaided vision uses G=0. Telescope gain uses the saved aperture and magnification, with D_eff=min(D,7M); binocular calculations use a fixed 10×50 preset. Ideal throughput t=1 is assumed. Binocular summation and magnification-dependent contrast gains are excluded. The provisional decision margin is 0.5 mag, with equality at either boundary classified as Borderline. Visibility of extended objects remains uncertain. Where both catalogue axes are available, mean surface brightness uses the uniform-ellipse area formula above. None of these classifications has a calibrated detection probability.

**Model (64)** A positive margin means a star is brighter than the estimated limit. The current half-magnitude buffer counts both boundary values as borderline.

$$
\begin{gathered}
\Delta m=m_{\rm lim}-m,\qquad \delta=0.5\ \mathrm{mag}\\
\begin{cases}\text{Favorable} & \Delta m>\delta\\ \text{Borderline} & |\Delta m|\le\delta\\ \text{Unfavorable} & \Delta m<-\delta\end{cases}
\end{gathered}
$$

The planner applies the half-magnitude margin to Polaris and uses the same stellar comparison as a proxy for planets. It requires astronomical night, a clear sightline, at least 10 degrees of target altitude, and a supported background estimate. See equations 92–94 for moonlight. A saved facade can block the target even when it reflects no light. For Messier targets the planner reports catalogue brightness and, when possible, mean surface brightness without classifying detection. Planets use date-specific Astronomy Engine magnitudes. The planner uses OpenNGC integrated V magnitudes, with SEDS apparent visual magnitudes for M22, M35, M62, M69, M70, M71 and M107. The original catalogue fields remain unchanged for replay. M102 retains the supplied duplicate coordinates for reference only and receives no brightness forecast.

## Research analysis models

Sources: js/research/study.js, js/research/transport.js, js/research/vision.js, js/research/photometry.js, js/research/statistics.js, js/research/field.js, scripts/cli/analysis.mjs, tests/research/test_analysis.mjs.

The analysis command runs these experimental models on exported scenes or synthetic inputs. A study has its own lamps, receivers, spectral bins, viewing directions and UTC instant. Editing it leaves the planner unchanged. Results describe the included lamps. Field accuracy remains unestablished.

For a shielding study, load the two designs and use paired environmental draws. For a switching study, supply the two dimming states and measured difference for each session. Reserve separate sessions for evaluation.

### Monte Carlo uncertainty propagation

The uncertainty calculation uses a seeded Mulberry32 stream. Each named group receives one uniform variate per draw. Inputs in the same group share its percentile. The default ranges are illustrative. The report includes the first receiver, first direction, two batches of valid draws and optional paired changes from an alternative scene. The sample count is fixed. Check stability across seeds and sample sizes.

How much could the answer change within the measured uncertainty of the inputs? Let X contain lamp efficacy, upward fraction, mounting height, optical depth, reflectance, building heights and observer coordinates. Give each input a unit, physical bounds and a distribution justified by calibration or repeated measurements. Preserve shared errors, such as a single height datum for an entire street. Draw M independent input vectors from this joint distribution and evaluate the same model f for each draw.

**Model (65)** Draw one plausible set of inputs and run the model. Repeat with the same rules. Reuse each draw for both scenes when comparing a change.

$$
X^{(m)}\sim p_X,\quad Y_m=f(X^{(m)}),\quad m=1,\ldots,M
$$

**Detail (66)** Sort the valid results from smallest to largest. For percentile p, round p times the count up to a one-based position. With four results the median here is the second value.

$$
q_p=Y_{(\lceil pM\rceil)},\quad 0<p\le1,\quad Y_{(1)}\le\cdots\le Y_{(M)}
$$

**Model (67)** Report a typical result and the middle 95% of simulated values. Use the square root of the sample variance for spread when at least two valid draws exist.

$$
\begin{gathered}
\widehat y=q_{0.5},\quad I_{95}=[q_{0.025},q_{0.975}]\\
s_Y=\sqrt{\frac{\sum_m(Y_m-\bar Y)^2}{M-1}}\quad (M>1)
\end{gathered}
$$

In equations 66 and 67, M counts valid outputs for the quantity being summarized. Report the median, central 95% interval and sample standard deviation separately for illuminance in lux and radiance in the chosen band. These intervals depend on the input assumptions. For two lighting designs, compute the difference using the same environmental draw. Report invalid draws and their causes. Repeat independent batches until the interval endpoints stabilize within a declared tolerance. Follow [JCGM 101 on uncertainty propagation](https://www.bipm.org/en/doi/10.59161/jcgm101-2008).

### Global sensitivity and interactions

The implementation pools A and B to estimate sample variance. For the first-order estimate it subtracts the normalized B versus C squared difference from one. It resamples paired rows 100 times for bootstrap intervals and withholds indices for incomplete samples or zero variance.

Which measurement would reduce uncertainty most? For independent input groups and finite, positive output variance, compare the first-order Sobol index with the total effect. The subscript minus i denotes all groups except i.

**Detail (68)** The first index measures variation explained by one input group alone. The total index also includes its interactions. The groups must be independent.

$$
\begin{gathered}
V=\operatorname{Var}(Y)>0\\
S_i=\frac{\operatorname{Var}(\mathbb E[Y\mid X_i])}{V},\quad S_{T_i}=\frac{\mathbb E[\operatorname{Var}(Y\mid X_{-i})]}{V}
\end{gathered}
$$

For independent sample matrices A and B, replace column group i of A with its counterpart from B to form C. Here A and C share all other inputs. Estimate the total effect from paired differences.

**Detail (69)** Change just one group between A and C and average the squared output changes. Divide by twice the pooled variance. Comparing B with C gives the complementary first-order estimate.

$$
\begin{gathered}
D(U,C)=\operatorname{mean}_m\big[(f(U_m)-f(C_m))^2\big]\\
\widehat S_{T_i}=\frac{D(A,C)}{2\widehat V},\qquad \widehat S_i=1-\frac{D(B,C)}{2\widehat V}
\end{gathered}
$$

A large gap between total and first-order effects indicates interactions. Resample complete paired rows to assess numerical uncertainty for independent random draws. Keep dependent inputs together or use a dependence-aware method. Do not rank inputs when the output is constant. See [Saltelli and colleagues on total effects](https://publications.jrc.ec.europa.eu/repository/handle/JRC52955).

### Measured luminaire photometry

Load Type C LM-63 files with TILT=NONE or [EULUMDAT](https://evo.support-en.dial.de/support/solutions/articles/9000074164-description-of-the-eulumdat-format) with one relative lamp set, uniform C planes and zero file tilt. The model integrates bilinear angular cells analytically for full flux. It estimates the upward share after mounting rotation on a 90 by 180 equal-solid-angle grid. Check the quadrature ratio against one for narrow beams. Measured tables replace nominal efficacy and upward fraction.

Use manufacturer intensity tables from IES or EULUMDAT files when available. Resolve the file's angle conventions, symmetry, tilt correction, lamp multipliers and absolute or relative scaling before interpolation. Let R rotate luminaire coordinates into world coordinates. For a world emission direction d, interpolate the table in the local direction.

**Core (70)** Look up the lamp's intensity in the direction of the meter. Undo the lamp rotation first, then interpolate between neighbouring angles. Preserve the difference between bright and dim directions.

$$
\mathbf d_{\rm local}=R^\top\mathbf d,\quad I_v(\mathbf d)=s\,\mathcal I(C,\gamma)
$$

Here C and gamma are local photometric angles after conversion to a common convention. Scale s converts table values to operating candela. For a table in candela per kilolumen use the corresponding reference lumens divided by 1000. Do not multiply absolute candela by lumens again.

**Detail (71)** Add intensity over all directions with solid-angle weights for total lumens. Count only directions above the horizon for upward lumens. Divide by the total for the upward share.

$$
\Phi_v=\int_{4\pi} I_v\,d\Omega,\qquad \Phi_{\rm up}=\int_{\rm upper} I_v\,d\Omega,\qquad u=\frac{\Phi_{\rm up}}{\Phi_v}
$$

Integrate in solid angle, including the polar sine weight. Compare recovered flux with the rated output at the same operating point. For positive flux, compute the upward fraction in world coordinates after tilt. Preserve the file, units, orientation and flux discrepancy. See the [IES LM-63 format](https://store.ies.org/product/approved-method-ies-standard-file-format-for-the-electronic-transfer-of-photometric-data-and-related-information/).

### Spectral emission and instrument response

The solver uses bin-integrated radiant weights, integer wavelengths from 380 to 780 nm, CIE response tables and an angle-independent spectrum per lamp. The detector integrates filtered photons over a circular cone with projected-area weighting. The map starts with one 555 nm line. Load a spectrum CSV to replace this assumption.

Extend Section 9 with measured lamp spectra. Let S_k be relative radiant energy integrated over bin k. Multiply a spectral density by its bin width once. Here E_k and L_ik are also bin totals, and i indexes angular samples. If spectral shape is independent of direction, convert photometric intensity to spectral radiant intensity using the photopic response V. Use angle-resolved spectra when this assumption fails.

**Model (72)** Distribute candela across wavelength bins in proportion to radiant weights. Normalize once so the daylight eye response recovers the original intensity.

$$
K=683\sum_j V_j S_j,\qquad I_{e,k}(\mathbf d)=I_v(\mathbf d)\frac{S_k}{K}
$$

Use a positive normalization sum and a wavelength grid covering the response. A 380–780 nm grid is a starting point for visible light. Resolve narrow emission lines and test omitted tails. Compare measured sodium and LED spectra at equal illuminance. Color temperature alone does not determine the spectrum.

**Model (73)** Weight the same irradiance bins by two eye responses. Daylight and dark-adapted responses give different brightness estimates for the same spectrum.

$$
E_v=683\sum_k V_k E_k,\qquad E'_v=1700\sum_k V'_k E_k
$$

Report photopic and scotopic results separately using the CIE [photopic](https://www.cie.co.at/datatable/cie-spectral-luminous-efficiency-photopic-vision) and [scotopic](https://www.cie.co.at/datatable/cie-spectral-luminous-efficiency-scotopic-vision) tables. For a linear photon-counting detector, predict the expected signal electrons for exposure t, aperture area A, throughput T, quantum efficiency q and angular acceptance W.

**Detail (74)** For each visible direction and wavelength, convert incoming energy into photons. Multiply by filter transmission and detector efficiency. Add the expected electrons over the exposure.

$$
\begin{gathered}
P_k=A\,T_k\sum_i L_{ik}W_i\,\Delta\Omega_i\\
E_{{\rm photon},k}=\frac{hc}{\lambda_k},\qquad N_e=t\sum_k\frac{P_k q_k}{E_{{\rm photon},k}}
\end{gathered}
$$

Include the projected-area cosine in W. Use metres in the photon energy factor and let the angular weight vanish for blocked or below-horizon samples. For a calibrated radiance meter use its documented calibration and band response. A local 555 nm prediction cannot directly validate a total-sky reading over 500–600 nm.

### Vertical atmosphere and wavelength dependence

The solver splits the initial 555 nm depth into 60% molecular and 40% aerosol components. It integrates exponentials and constant cloud layers along each segment. A shared albedo sets the scattering fraction. The user supplies optical parameters. No weather profile is inferred from the map.

Replace the homogeneous slab in Section 7 with height-dependent extinction. A simple clear-air baseline uses molecular and aerosol scale heights H and vertical optical depths tau above the reference level. For nonnegative height z, each exponential integrates to its specified optical depth over an infinite column.

**Model (75)** Add molecular, aerosol and cloud extinction. Molecular and aerosol densities fall to about 37% of their starting values after one respective scale height.

$$
\begin{gathered}
\beta_j(z)=\frac{\tau_j(\lambda)}{H_j}e^{-z/H_j}\quad(j=R,a)\\
\beta_{\rm ext}(\lambda,z)=\beta_R(z)+\beta_a(z)+\beta_{\rm cloud}(\lambda,z)
\end{gathered}
$$

**Detail (76)** Scale each component from 555 nm. Halving wavelength multiplies the molecular term by sixteen under this approximation. The aerosol exponent depends on the atmosphere.

$$
x=\lambda/(555\,\mathrm{nm}),\quad \tau_R=\tau_{R,555}\,x^{-4},\quad \tau_a=\tau_{a,555}\,x^{-\alpha}
$$

**Model (77)** Add extinction along the path to get optical depth. Exponentiating its negative gives transmission. Zero optical depth passes all the light.

$$
\tau_{\rm path}=\int_a^b\beta_{\rm ext}(\lambda,z(s))\,ds,\qquad T_\lambda=e^{-\tau_{\rm path}}
$$

The powers approximate Rayleigh and aerosol wavelength dependence over a specified band. Fit the aerosol exponent alpha from observations. Integrate every lamp-to-scatterer and scatterer-to-observer segment. For a finite column, account for the truncated optical depth. Record humidity, cloud boundaries and the measurement time of each profile. Avoid applying humidity corrections twice to measured ambient extinction.

### Terrain, trees and seasonal shielding

The visibility test uses supplied extruded footprints, finite opaque rectangles and axis-aligned foliage boxes. Change box density to compare seasons. The reported skyline angle covers extruded solids only. Coverage, refraction and curvature corrections are outside this local model.

Use a common vertical datum for terrain, buildings, lamps and observers. In a local tangent plane, the horizon elevation at azimuth phi is the greatest elevation angle to an opaque obstacle along that direction. Let h be obstacle-top elevation at horizontal distance r and z the observer elevation.

**Detail (78)** Use the highest positive angle to the top of a solid along the bearing. An empty skyline is zero. This uses the same horizon convention as equation 15.

$$
a_j=\operatorname{atan2}(h_j-z,r_j),\qquad a_h(\varphi)=\max\bigl(\{0\}\cup\{a_j:r_j>0\}\bigr)
$$

For a finite lamp, stop the test at the lamp. For an astronomical target, document the terrain radius and resolution. A long sightline may require curvature and refraction corrections. Flag gaps in terrain coverage and withhold visibility claims along affected rays. For foliage box j, use leaf area density D in square metres per cubic metre, extinction factor k and path length ell inside the box. In equation 78 the index j instead runs over solid edges crossing the chosen bearing.

**Model (79)** An opaque obstacle blocks the beam. Otherwise multiply atmospheric transmission by the transmission through each foliage box, using only the distance inside it.

$$
\begin{gathered}
T_{\rm leaves}=\exp\left(-\sum_j k_jD_j\ell_j\right)\\
T_{\rm direct}=\begin{cases}0 & \text{blocked}\\T_\lambda T_{\rm leaves} & \text{clear}\end{cases}
\end{gathered}
$$

Estimate canopy parameters from independent observations with and without leaves. This direct-beam approximation omits light scattered back into the beam. Compare the [canopy attenuation model of Nikolov and Zeller](https://www.frames.gov/documents/catalog/spa/nikolov_zeller_2003.pdf).

### Multiple scattering and surface reflections

The solver approximates the transport equation using isotropic scattering and midpoint exchange among diffuse surface patches and local air cells. Higher orders use a finite cube centred horizontally on the observer with its base at observer height. Cell emission has a half-cell distance floor. The solver rejects excessive transferred power and reports successive emitted power per bin. This approximation omits self-exchange and external sky illumination.

Let s measure distance along direction d. At each wavelength, L is radiance, j is the primary volume source and p is a phase function with unit integral over outgoing solid angle. The stationary transport equation couples directions through scattering.

**Detail (80)** Along a ray, light decreases through extinction and increases through emission and scattering. This is the continuous theory behind the solver's finite approximation.

$$
\begin{gathered}
J_{\rm sca}=\beta_{\rm sca}\int_{4\pi}p(\mathbf d',\mathbf d)L(\mathbf d')\,d\Omega'\\
\frac{dL}{ds}=j+J_{\rm sca}-\beta_{\rm ext}L
\end{gathered}
$$

Use scattering coefficients between zero and total extinction. Specify lamps, incoming sky radiance and surface boundary conditions once. Keep successive scattering orders separate so that the first order can be checked against Section 7. See the [DISORT transport equations](https://www.libradtran.org/lib/exe/fetch.php?media=disortreport1.1.pdf).

For diffuse patches let B be outgoing radiant exitance, rho reflectance and E the incident irradiance from sources outside the patch exchange. F is the fraction leaving patch i that reaches j directly. Reciprocity converts incoming flux to irradiance.

**Detail (81)** Each patch emits its own light and reflects a fraction of what reaches it. Include the contributions from other patches once. Divide outgoing power per area by pi for diffuse radiance.

$$
\begin{gathered}
H_i=E_i+\sum_j F_{ij}B_j\\
B_i=B_i^{\rm emit}+\rho_i H_i,\qquad L_i^{\rm out}=B_i/\pi
\end{gathered}
$$

**Detail (82)** A pair of diffuse patches exchanges the same area-weighted fraction in either direction. A sum below one allows escape or absorption. These are checks on the ideal surface model.

$$
A_iF_{ij}=A_jF_{ji},\quad F_{ij}\ge0,\quad\sum_j F_{ij}\le1
$$

Here A is patch area. The sum allows escape and attenuation. For coupled air and surfaces, exclude direct patch exchange from E and feed reflected light back to the atmosphere. Check the energy budget, residual and change with refinement. A small iteration step alone cannot establish accuracy. See [Stanford's diffuse radiosity derivation](https://graphics.stanford.edu/courses/cs348b-00/lectures/lecture12/renderingequation.pdf).

### All-sky radiance and angular integration

All-sky light and detector reports a masked hemisphere, visible solid angle, mean radiance, horizontal sky irradiance and expected signal electrons. Receiver lux separately sums direct lamp and surface contributions. It excludes diffuse sky irradiance.

Sample the hemisphere uniformly in azimuth phi and sine of altitude a. For N altitude bands and K sectors, each cell covers the same solid angle. Evaluate radiance at cell centres with indices starting at zero.

**Detail (83)** Use equal steps in the sine of altitude so that each sky cell has the same solid angle. Use N rings and K sectors.

$$
\mu_i=\sin a_i=\frac{i+1/2}{N},\quad\varphi_j=\frac{2\pi(j+1/2)}{K},\quad\Delta\Omega=\frac{2\pi}{NK}
$$

**Model (84)** Average the visible sky cells for mean radiance. To find power per horizontal area, give cells near the horizon less weight. A completely blocked sky has no visible mean.

$$
\begin{gathered}
\bar L=\frac{\sum_{\rm visible} L_{ij}}{N_{\rm visible}}\quad(N_{\rm visible}>0)\\
E_{\rm sky}=\Delta\Omega\sum_{\rm visible} L_{ij}\mu_i
\end{gathered}
$$

Count only visible cells and sum over those same cells. Report visible solid angle. Leave the mean undefined for a completely blocked sky. For constant radiance over an unobstructed hemisphere the horizontal irradiance must equal pi times radiance. Use a separate surface term for blocked directions. Refine near bright lamps and the skyline.

### Independent field validation

Calibration and field validation checks units, instrument, calibration, response, datum and UTC against a fixed study. It accepts local readings, totals with independent background, or switching contrasts. It evaluates held-out sessions, bootstraps their errors 500 times when at least two are available and scores supplied predictive intervals. Verify actual session independence and instrument matching separately.

Before fitting, reserve entire sites or sessions for evaluation. Match the instrument response, position, orientation, time, units and background definition. For lamp switching, compare measured and predicted contrasts with the same exposure weights from Section 16. For absolute sky brightness, independently measure or model the background. Keep a log of excluded comparisons.

**Core (85)** Subtract each observation from its prediction. Average the signed errors for bias and their sizes for mean absolute error.

$$
r_s=\widehat y_s-y_s,\qquad b=\operatorname{mean}(r_s),\quad \mathrm{MAE}=\operatorname{mean}(|r_s|)
$$

**Model (86)** Squaring makes large errors matter more in RMSE. The uncertainty of a residual also depends on any shared error between prediction and observation.

$$
\begin{gathered}
\mathrm{RMSE}=\sqrt{\operatorname{mean}(r_s^2)}\\
u^2(r_s)=u^2(\widehat y_s)+u^2(y_s)-2\operatorname{Cov}(\widehat y_s,y_s)
\end{gathered}
$$

For field evaluation, use one matched summary per independent session s and report n. Positive bias means overprediction. Resample independent sites or sessions as blocks. Preserve shared calibration errors across blocks. Plot predictions against measurements, map signed residuals and inspect residuals against distance, brightness and viewing angle.

**Detail (87)** Count how many supplied intervals contain their observations. Divide by the number of intervals actually supplied. Coverage is undefined if there are none.

$$
\widehat C=\frac{\text{observations inside their intervals}}{\text{observations with intervals}}
$$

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

Inspect the singular values of the noise-weighted Jacobian after scaling parameters to comparable units. For instance, electrical power and efficacy enter flux as a product. Illuminance alone cannot separate them when both are free. Fix one using independent measurements or report only the product. A prior can stabilize a fit while the data still leave that ambiguity unresolved.

### Lighting design under constraints

Compare lighting designs searches a finite list using shared draws. It ranks feasible candidates by weighted mean radiance at the study instant, breaking ties by dimmed power. The best candidate must also meet the empirical joint risk limit on a fresh sample. This sample check provides no guarantee about population risk.

Let x contain fixture locations, aiming angles, lamp types and dimming levels. Choose observing directions k at one instant with nonnegative weights and a positive weight sum. Minimize mean local lamp radiance in one declared band while meeting user-specified ground illumination requirements at all receiver points j.

**Model (89)** Among feasible designs, choose the lowest average sky radiance across simulated conditions. Direction weights express which targets matter most. Power breaks ties.

$$
L_{\rm draw}=\frac{\sum_k w_k L_k}{\sum_k w_k},\qquad \text{score}=\operatorname{mean}_{\rm draws}(L_{\rm draw})
$$

**Model (90)** Count a draw as a failure if even one receiver misses its limits. The failure fraction must pass the chosen tolerance again on a fresh sample.

$$
\text{failure rate}=\frac{\text{draws with any receiver outside limits}}{\text{draws tested}}\le\varepsilon
$$

Specify the maximum observed fraction of failed draws epsilon before optimization. The goal is to limit the probability of any receiver falling outside its inclusive lux bounds. Evaluate candidate designs on fresh uncertainty draws, report the fraction violating any constraint and compare power use at equal service levels. Report infeasibility if the requirements cannot be met. These design constraints do not certify compliance with a lighting standard.

### Independent benchmarks and reproducibility

Numerical checks include analytic limits, off-axis comparison against the separate direct field model, a fine-grid optical depth comparison, optional supplied reference values and a doubled path-step calculation. Export run saves the full study, input and model fingerprints, seed, numerical settings and results. The command-line replay checks the hashes and numerical output. Independent solver comparisons require external reference data.

Check analytic limits first. Examples include inverse-square decay for an aligned point source in vacuum, zero scattered radiance without scattering, and the constant-sky integral above. Compare a second implementation on matched geometry, units, boundary conditions and wavelength bins. Test refinement of spatial, angular and spectral grids separately.

**Model (91)** Accept a numerical check when the difference fits the combined tolerance. The absolute part handles values near zero and the relative part scales with the reference.

$$
|y-y_{\rm ref}|\le\delta_{\rm abs}+\delta_{\rm rel}|y_{\rm ref}|
$$

Choose absolute tolerance in the output units and dimensionless relative tolerance before the run. The absolute term covers near-zero references. Record case counts, failures and the largest discrepancy. Agreement between solvers tests numerical consistency under shared assumptions. Field observations test how well those assumptions describe a site.

For each run, archive the scene, coordinate datum, UTC times, input file hashes, instrument calibration, model version, code revision, distributions and correlations, random generator and seed, sample count, grid settings, solver tolerances, exclusions and held-out data split. Include output units, uncertainty summaries and enough precision to replay the comparison.

## Moonlight in the planner

Sources: js/model/moonlight.js, js/model/research-visual-limit.js, tests/astronomy/test_moonlight.mjs.

The planner uses the V-band scattering fit of Krisciunas and Schaefer (1991), A Model of the Brightness of Moonlight, PASP 103, 1033, DOI 10.1086/132921. All angles here are degrees. The Moon's illuminated fraction is F, separation from the target is rho, and a is geometric altitude. The 555 nm optical depth approximates V-band extinction. The model assumes a clear, unobstructed sky and omits eclipse dimming and excludes twilight and the inner 10 degrees around a risen Moon. It sets scattered moonlight to zero below the geometric horizon.

**Model (92)** Estimate lunar illumination from phase angle. Near full Moon we approximate the opposition surge by linearly interpolating the published bounds over seven degrees.

$$
\begin{gathered}
\alpha=\arccos(2F-1),\quad C=1+0.35\max(0,1-\alpha/7)\\
I^*=C\,10^{-0.4(3.84+0.026\alpha+4\times 10^{-9}\alpha^4)}
\end{gathered}
$$

**Model (93)** Compute scattered moonlight in nanolamberts. The empirical scattering air mass differs from the direct transmission air mass in equation 18.

$$
\begin{gathered}
X_s(a)=(1-0.96\cos^2 a)^{-1/2}\\
f(\rho)=10^{5.36}(1.06+\cos^2\rho)+10^{6.15-\rho/40}\\
B_m=f(\rho)I^*e^{-\tau X_s(a_m)}(1-e^{-\tau X_s(a_t)})
\end{gathered}
$$

**Model (94)** Add the lunar contribution relative to the same assumed dark sky used for the lamps. Use the resulting ratio in equation 63 for the planner only.

$$
\begin{gathered}
B_{\rm dark}=34.08\exp(20.7233-0.92104\times21.7)\\
R_{\rm plan}=R+B_m/B_{\rm dark},\quad V_{\rm sky}=21.7-2.5\log_{10} R_{\rm plan}
\end{gathered}
$$

The 16 wide-angle entries of Table 2 are reproduced at their published precision. This checks implementation only. Atmospheric variation, local sky brightness, spectral differences and observer adaptation limit field accuracy.
