# Night Atlas mathematical reference

Quantities use SI units unless otherwise specified. Angles are expressed in degrees, except in trigonometric functions.

## Lamp output and angular photometry

Sources: js/model/lamp-output.js, js/model/ground-photometry.js, js/model/surface-sky.js.

P denotes electrical power, eta luminous efficacy, d_l and d_c dimming factors, and u the upward emission fraction; n=1.7. Conversion at 683 lm/W assumes that all radiant power is emitted at 555 nm and does not represent broadband lamp power.

$$
\Phi=P\eta e d_l d_c,\quad Q=\Phi/683
$$
$$
I_\uparrow=\frac{Qu}{2\pi},\quad I_\downarrow(\mu)=\frac{Q(1-u)(n+1)}{2\pi}\mu^n
$$

## Ground illuminance

Sources: js/model/ground-photometry.js, js/model/installation.js.

E is illuminance in lux, h the vertical separation between lamp and receiver, and r the horizontal offset. The public readout uses the ground position of the first lamp, so h equals its mounting height. The separate directHorizontalLuxAt field helper subtracts sensor height from lamp height in a common datum. An upward-facing receiver records zero contribution from a lamp at or below its height; coincident source and receiver positions are rejected. This helper excludes shadows and reflection.

$$
E=\frac{I_v\max(0,\cos\theta_i)}{R^2},\quad R=\sqrt{r^2+h^2}
$$
$$
E(r)=\frac{\Phi(1-u)(n+1)h^{n+1}}{2\pi(r^2+h^2)^{(n+3)/2}},\quad E_{scene}=\sum_l E_l
$$

## Coordinates and geometry

Sources: js/model/scene-geometry.js, js/model/scene-geometry-adapters.js, js/model/study-geometry.js, js/model/atlas-utils.js.

WGS84 coordinates are transformed to a local East-North-Up frame; C denotes metres per degree. The building preview uses the shortest longitude difference across the antimeridian. Overlay centering averages vertex longitudes relative to the first vertex and constrains the center latitude to 85 degrees north or south.

$$
N=\frac{a}{\sqrt{1-e^2\sin^2\phi}},\quad \mathbf{x}=\begin{pmatrix}(N+h)\cos\phi\cos\lambda\\(N+h)\cos\phi\sin\lambda\\(N(1-e^2)+h)\sin\phi\end{pmatrix}
$$
$$
\mathbf{x}_{ENU}=\begin{pmatrix}-\sin\lambda_0&\cos\lambda_0&0\\-\sin\phi_0\cos\lambda_0&-\sin\phi_0\sin\lambda_0&\cos\phi_0\\\cos\phi_0\cos\lambda_0&\cos\phi_0\sin\lambda_0&\sin\phi_0\end{pmatrix}(\mathbf{x}-\mathbf{x}_0)
$$
$$
x\simeq C\cos\phi_0\Delta\lambda_{deg},\quad y\simeq C\Delta\phi_{deg},\quad \bar{\mathbf{p}}=N^{-1}\sum_i\mathbf{p}_i
$$
$$
A=\tfrac12\left|\sum_i(x_i y_{i+1}-y_i x_{i+1})\right|
$$
$$
q=\operatorname{clip}_{[0,1]}\frac{(\mathbf{p}-\mathbf{a})\cdot(\mathbf{b}-\mathbf{a})}{\|\mathbf{b}-\mathbf{a}\|^2},\quad d=\|\mathbf{p}-\mathbf{a}-q(\mathbf{b}-\mathbf{a})\|
$$

## Ray obstruction and skyline

Sources: js/model/scene-geometry.js, js/model/surface-sky.js.

a and A denote altitude and azimuth. Obstruction results are unavailable when building heights are unknown.

$$
\mathbf{v}=(\cos a\sin A,\cos a\cos A,\sin a),\quad \mathbf{r}(t)=\mathbf{o}+t\mathbf{v}
$$
$$
t_{plane}=\frac{(\mathbf{c}-\mathbf{o})\cdot\mathbf{n}}{\mathbf{v}\cdot\mathbf{n}},\quad t_{wall}=\frac{(\mathbf{a}-\mathbf{o})\times\mathbf{s}}{\mathbf{v}\times\mathbf{s}}
$$
$$
q_{wall}=\frac{(\mathbf{a}-\mathbf{o})\times\mathbf{v}}{\mathbf{v}\times\mathbf{s}},\quad 0\le q_{wall}\le1
$$
$$
a_{clear}=a-\max\left(0,\max_j\operatorname{atan2}(z_j-z_o,d_j)\right)
$$

## Astronomy and transmission

Sources: js/model/messier-catalogue.js, js/model/observation-astronomy.js, js/model/observing-model.js, js/vendor/astronomy-engine.js, js/vendor/README.md.

Fixed targets use J2000 coordinates; planetary positions use topocentric equator-of-date ephemerides at the selected UTC. Refraction is excluded. Transmission is evaluated at target altitudes of at least 10 degrees.

$$
\mathbf{q}_{date}=R_{EQJ\to EQD}(t)\mathbf{q}_{J2000},\quad \alpha_{deg}=15\alpha_{hours}
$$
$$
\cos\gamma=\sin a_t\sin a_m+\cos a_t\cos a_m\cos(A_t-A_m)
$$
$$
X=\left[\sin a+0.50572(a_{deg}+6.07995)^{-1.6364}\right]^{-1},\quad T=e^{-\tau X}
$$

## Planning and field geometry gates

Sources: js/model/observing-model.js, js/model/observation-astronomy.js, js/ui/observing-map.js.

Solar, transmission and lunar criteria are evaluated independently. Field thresholds are specified by the observing protocol.

$$
c_S=\mathbf{1}[a_S\le-18^\circ],\quad c_T=\mathbf{1}[T\ge0.80]
$$
$$
c_M=\mathbf{1}[a_M<0^\circ\ \lor\ \gamma\ge60^\circ],\quad S=c_S+c_T+c_M\ (a_t\ge10^\circ)
$$

## Directional single scattering

Sources: js/model/observing-model.js, js/model/surface-sky.js.

The atmosphere is represented by a slab of height H=8 km with optical depth tau and single scattering at 555 nm. Natural sky emission is excluded. The optional surface-glow/2-field method translates lamps and saved rectangles relative to the actual observer height, terminates the sightline at (8000 minus observer height)/sin(altitude), and includes all saved rectangles in obstruction calculations. The public replay default remains the legacy surface-glow/1 method.

$$
p_R(c)=\frac{3(1+c^2)}{16\pi},\quad p_{HG}(c;g)=\frac{1-g^2}{4\pi(1+g^2-2gc)^{3/2}}
$$
$$
p=0.7p_R+0.3p_{HG}(g=0.6),\quad \beta=\tau/H
$$
$$
L(\mathbf{v})=\sum_e\int_0^{s_{max}}\frac{I_e(\mathbf{d})}{r^2}V_e(s)\beta p(c)e^{-\beta(r+s)}\,ds
$$

## Quadrature and one diffuse reflection

Sources: js/model/observing-model.js, js/model/surface-sky.js, js/model/building-light-transport.js, js/model/observer-illuminance.js.

Integration uses Gauss quadrature over 256 intervals and includes one diffuse surface reflection.

$$
\Delta u=\log(1+s_{max}/s_0)/N,\quad u_{i,\pm}=(i+1/2\pm1/(2\sqrt3))\Delta u
$$
$$
s_{i,\pm}=s_0(e^{u_{i,\pm}}-1),\quad w_{i,\pm}=s_0e^{u_{i,\pm}}\Delta u/2
$$
$$
\mathbf{x}_{ij}=\mathbf{c}+w\left(\frac{i+1/2}{n_c}-\frac12\right)\mathbf{u}+l\left(\frac{j+1/2}{n_c}-\frac12\right)\mathbf{b},\quad \Delta A=wl/n_c^2
$$
$$
Q_{hit}=\frac{I(\mathbf{d})\max(0,-\hat{\mathbf{d}}\cdot\mathbf{n})\Delta A}{r^2}e^{-\beta r}V,\quad Q_{ref}=\rho Q_{hit}
$$
$$
I_{ref}(\mathbf{w})=\frac{Q_{ref}}{\pi}\max(0,\hat{\mathbf{w}}\cdot\mathbf{n})
$$
$$
Q_{abs}=Q_{hit}-Q_{ref},\quad Q_{res}=Q_{emit}-Q_{hit},\quad L_{local}=L_{direct}+L_{ground}+L_{facade}
$$

## Spectral bins, receiver lux and total background

Sources: js/model/transport-spectrum.js, js/model/building-light-transport.js, js/model/observer-illuminance.js, js/model/total-sky-background.js.

For spectral bin k, f_k is the radiant-power fraction, V_k the photopic response, and t_k the filter transmission.

$$
Q_k=\frac{\Phi f_k}{683\sum_j f_jV_j},\quad L_{band}=\sum_k t_kL_k,\quad \beta_{sca,k}=\omega_k\tau_k/H
$$
$$
E_{lux}=683\sum_k V_k\sum_e\frac{I_{e,k}\max(0,-\hat{\mathbf{d}}_e\cdot\mathbf{n}_r)}{r_e^2}e^{-\beta_k r_e}V_e
$$
$$
L_{total}=L_{local}+L_{regional}+L_{airglow}+L_{starlight}+L_{lunar}+L_{twilight}
$$

## Ground preview and shadow statistics

Sources: js/model/atlas-preview-physics.js, js/model/atlas-facade-reflection.js.

The preview radius defines the displayed extent. The sampling grid contains 96 sectors and 32 rings.

$$
R=\operatorname{clip}_{[4,120]}\left[h(1.88+1.85\min(1,u/0.2))\right]
$$
$$
F_{tail}(r)=\left(\frac{h}{\sqrt{h^2+r^2}}\right)^{n+1},\quad B=\frac1{N_A}\sum_{a,j}[F_{tail}(r_{start})-F_{tail}(r_{end})]
$$
$$
\bar E_{direct}=\frac{\Phi(1-u)\max(0,1-F_{tail}(R)-B)}{\pi R^2}
$$
$$
f_{shadow}=\min\left(1,\frac{\sum_{a,j}(r_{end}^2-r_{start}^2)}{N_A R^2}\right),\quad A_j=\frac{\pi(2j+1)(R/N_R)^2}{N_A}
$$
$$
\bar E_{ref}=\Phi_{ref,disk}/(\pi R^2)
$$

## Facade preview sampling

Sources: js/model/atlas-facade-reflection.js, js/model/atlas-preview-physics.js.

The default façade reflectance is 0.4. Ray sampling provides an approximate preview.

$$
\Phi_{hit}=\Phi_{sector}(F_{start}-F_{end}),\quad \mu_j=\left[F_{end}+\frac{j+1/2}{8}(F_{start}-F_{end})\right]^{1/(n+1)}
$$
$$
\mu_i=\sqrt{(i+1/2)/64},\quad \varphi_i=2\pi\operatorname{frac}((i+1/2)0.6180339887498949)
$$
$$
\Phi_{packet}=\Phi_{ref}/128,\quad f_{up,visible}=\frac{\sum_{a,e}V_{a,e}\cos e}{\sum_{a,e}\cos e}
$$

## Telescope optics

Sources: js/model/telescope.js.

D denotes aperture diameter; f_t and f_e are the telescope and eyepiece focal lengths.

$$
M=f_t/f_e,\quad D_{exit}=D/M,\quad f_{ratio}=f_t/D
$$

## Instrumental aperture photometry

Sources: js/model/stellar-detection.mjs.

The camera point-source model assumes independent noise contributions and a uniform background.

$$
A_{eff}=n(1+n/m),\quad N=A_{eff}[(b+d)t+\sigma_R^2],\quad S=Ft
$$
$$
\mathrm{SNR}=\frac{S}{\sqrt{S+N}},\quad F_{lim}=\frac{q(q+\sqrt{q^2+4N})}{2t}
$$
$$
\Delta m_{lim}=1.25\log_{10}\frac{t_2/t_1}{b_2/b_1},\quad t_{2,matched}=t_1b_2/b_1
$$

## Detection classification contract

Sources: js/model/observing-opportunity.js.

Optional detection classifications require an explicitly stated criterion and do not imply a detection probability.

$$
\mathrm{Unfavorable}:u<q-m
$$
$$
\mathrm{Borderline}:u\ge q-m\ \land\ l\le q+m
$$
$$
\mathrm{Favorable}:l>q+m
$$

## Scene comparison and exact UTC

Sources: js/model/installation.js.

Changes are calculated as alternative minus baseline. All dates and times use UTC.

$$
\Delta y=y_{alt}-y_{base},\quad \Delta y_{\%}=100\Delta y/y_{base}\ (y_{base}>0)
$$
$$
t_{UTC}=t_{date,12:00Z}+60000m_{offset}\quad\text{(milliseconds)}
$$

## Field integration and paired statistics

Sources: scripts/field/field-comparison.mjs, js/model/field-statistics.js, scripts/field/field-convergence.mjs, tests/field/test_field_statistics.mjs, docs/field/README.md.

The default field cone has 4 rings and 16 sectors; field-comparison/2 permits refinement of both counts. The equations describe the default simple-pair calculation and equally weighted descriptive pair means. Primary results are averaged within each independent session, then equally across sessions. Pilot observations, tuning and evaluation are analyzed separately.

For chronological B–A–B exposure midpoints t1,t2,t3, w=(t3-t2)/(t3-t1), giving contrast weights (-w,1,-(1-w)). A–B–A reverses their signs. The same weights apply to each predicted component and to measured radiance. Standard uncertainty is the square root of a-transpose C a for the actual covariance C; the supplied correlation matrix must be positive semidefinite. Measurements and changes retain their signs. Improvement from including reflection is the absolute direct residual minus the absolute residual with reflection included. Calibration uncertainty shared across sessions requires a separate joint analysis; the CLI does not estimate a confidence interval for it.

$$
\mu_i=1-(1-\cos(\delta/2))(i+1/2)/4,\quad \varphi_j=2\pi(j+1/2)/16
$$
$$
\bar L=\frac1{64}\sum_{i,j}L(\mu_i,\varphi_j),\quad \Delta L_{meas}=L_a-L_b
$$
$$
u_\Delta=\sqrt{\max(0,u_a^2+u_b^2-2\rho u_au_b)}
$$
$$
r_i=\Delta L_{pred,i}-\Delta L_{meas,i},\quad \mathrm{bias}=\frac1N\sum_i r_i,\quad \mathrm{MAE}=\frac1N\sum_i|r_i|
$$

## Retained visual heuristic and satellite bins

Sources: js/model/visual-targets.js, js/model/satellite-class.js.

This retained heuristic does not provide evidence for current visibility predictions. VIIRS radiance classes supply contextual information.

$$
k=2.5\log_{10}(e)\tau\max(0,X-1),\quad B_0=108000\,10^{-0.4(21.7)}
$$
$$
R_B=1+683L_{lamp}/B_0,\quad \mu_{sky}=21.7-2.5\log_{10}R_B
$$
$$
m_{lim}=6.5+g-1.25\log_{10}R_B-k
$$
$$
A_{arcsec^2}=900\pi AB,\quad \mu_{obj}=m+2.5\log_{10}A_{arcsec^2}+k,\quad C=10^{0.4(\mu_{sky}-\mu_{obj})}
$$

## Verification and archive boundary

Sources: tests/model/test_replay.mjs, tests/model/test_building_transport.mjs, tests/model/test_surface_sky.mjs, archive/INDEX.md, archive/SCIENTIFIC_CORRECTIONS.md.

Numerical convergence assesses computational stability but does not establish empirical accuracy.

$$
\epsilon_{rel}=|y_{coarse}-y_{fine}|/|y_{fine}|\quad(y_{fine}\ne0)
$$

## Calibrated visual stellar limit

Sources: js/model/visual-limiting-magnitude.js.

The calculation uses an empirical reference m0 and total V-band sky brightness mu for the same observer and equipment. Its assumed square-root background scaling is not a validated law of human vision. It applies only to stars at altitudes of at least 10 degrees during astronomical darkness.

$$
m_{lim}=m_0+\tfrac12(\mu-\mu_0)-\frac{2.5}{\ln 10}\left[\tau X(a)-\tau_0X(a_0)\right]
$$

## Automatic research stellar limit

Sources: js/model/research-visual-limit.js.

The hypothetical stellar limit (research-visual-limit/5) assumes a 7 mm pupil, a 6.5 mag zenith reference and natural sky brightness of 21.7 mag/arcsec². Lamp and optional regional contributions use monochromatic radiance at 555 nm. The regional term must exclude modeled local lamps; if omitted, L_reg=0. The model applies only during moonless astronomical night. Human visual response and empirical error have not been calibrated, and the calculation does not constitute an object detector.

$$
D_{eff}=\min(D,7M),\quad G=2.5\log_{10}\left[t(D_{eff}/7)^2\right]
$$
$$
B_0=108000\,10^{-0.4(21.7)},\quad R=1+683(L_{lamps}+L_{reg})/B_0
$$
$$
m_{lim}=6.5+G-1.25\log_{10}R-\frac{2.5\tau}{\ln 10}[X(a)-X(90^\circ)]
$$

The target-visibility/1 comparison represents Polaris as an individual star. Unaided vision uses G=0. Telescope gain uses the saved aperture and magnification, with D_eff=min(D,7M); binocular calculations use a fixed 10×50 preset. Ideal throughput t=1 is assumed. Binocular summation and magnification-dependent contrast gains are excluded. The provisional decision margin is 0.5 mag, with equality at either boundary classified as Borderline. This strict comparison supersedes the historical Favorable equality shown below. Visibility of extended objects remains uncertain. Where both catalogue axes are available, mean surface brightness uses the uniform-ellipse area formula above. None of these classifications has a calibrated detection probability.

$$
\mathrm{Favorable}:m\le m_{lim}-\delta,\quad \mathrm{Borderline}:|m-m_{lim}|\le\delta,\quad \mathrm{Unfavorable}:m>m_{lim}+\delta
$$
