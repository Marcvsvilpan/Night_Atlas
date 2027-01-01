# One lamp, two predictions

What happens if a lamp sends less of its light upward? Keep the total output fixed. A level meter should receive more light. The sky toward a star can grow darker, even though the pavement now reflects more light upward.

## Start with a lamp and a meter

The [saved example](../examples/one-lamp.json) is synthetic. A 120 W lamp emits 130 lm per electrical watt. Its head is 10 m above the meter and 10 m east of it. At full output the lamp emits 15,600 lm. With 14% upward, 2,184 lm go up and 13,416 lm go down.

Let $h$ be the height above the meter and $r$ the horizontal distance. The slant distance is $R=\sqrt{h^2+r^2}$. The cosine of the angle from straight down is $\mu=h/R$. For a level meter this is also the incidence cosine.

The [photometric distance law](https://cie.co.at/eilvterm/17-25-104) gives illuminance $E=I\mu/R^2$ in lux. The intensity $I$ depends on which way light leaves the lamp. New scenes assume a [cosine emitter](https://cie.co.at/eilvterm/17-24-062). Dividing by $\pi$ makes the beam integrate to the downward flux $\Phi_d$.

$$
I=\frac{\Phi_d}{\pi}\mu,\qquad
E=\frac{\Phi_d h^2}{\pi(h^2+r^2)^2}
  =\frac{13{,}416}{400\pi}\simeq 10.68\ \mathrm{lx}.
$$

One cosine describes the lamp. The other describes the meter. At the example position $R^2=200$ m², $\mu=0.7071$ and $I=3{,}020$ cd. The point calculation assumes an open path. The street preview averages over a disk and includes shadows and one wall reflection by default.

## Test the beam at a second distance

A background-subtracted direct reading fixes intensity in **one direction**. The calibration option assumes that intensity is constant throughout the lower hemisphere. Solve for $I_0=E_0 R_0^3/h_0$. Keep the nominal upward lumens. The measurement gives no information about them.

At fixed height, $E$ falls as $R^{-4}$ for the cosine beam and $R^{-3}$ for constant intensity. Double the **slant** distance. The cosine beam predicts one sixteenth of the original lux. Constant intensity predicts one eighth. If both match a 16 lx reference, they predict **1 lx** and **2 lx** respectively. Record the prediction before seeing the second reading. Repeat at another azimuth to check symmetry. A mismatch larger than the measurement uncertainty challenges the assumption.

## Follow the reflected light

A square of pavement, 8 m on each side, sits under the lamp. Apply the same projected distance law to each piece, multiply by area and transmission, then reflect 20%. The model treats all light as a single line at 555 nm and uses [683 lm/W](https://www.bipm.org/en/si-base-units/candela). Of 22.84 equivalent radiant watts emitted, the square intercepts 3.30 W and returns 0.66 W. It spreads that power with a cosine. Only saved surfaces add reflected light to the sky estimate.

The planner samples 16 points on this square. Using 256 points changes the reflected contribution toward Polaris from 9.268 to 9.271 nW m⁻² sr⁻¹. This checks the sampling for this one scene. The planner divides large surfaces into smaller pieces near a lamp or observer. A sharp shadow can still fall between samples.

# From sky brightness to a star

Look toward Polaris at 05:00 UTC on 7 December 2026. In the example, Astronomy Engine places it at altitude 42.88°. The Sun and Moon are below the horizon. The model uses vertical optical depth $\tau=0.05$.

## Sum light along the sightline

At distance $s$ along the view, let $d$ be the distance from a visible emitter to that point. The arriving light falls as $I/d^2$. For this step $I$ is radiant intensity in W/sr. In a short length $ds$, a fraction $\beta\,ds$ scatters. The [Rayleigh pattern](https://doi.org/10.1086/379118) gives the share per steradian sent toward the observer. Its integral over all directions is one.

$$
\beta=\frac{\tau}{8000\ \mathrm{m}},\quad p(c)=\frac{3(1+c^2)}{16\pi},\quad
dL=\frac{I}{d^2}\,e^{-\beta(d+s)}\,\beta\,p(c)\,ds .
$$

Here $c$ is the cosine of the scattering angle. The exponential accounts for both legs. Add direct uplight and once-reflected light until the first obstruction or the top of the layer. This approximation omits aerosol peaks, repeated scattering and scattering of direct downward rays.

The view reaches lamp height at $s=10/\sin(42.88^\circ)=14.70$ m. In the next metre, use the midpoint. There $d=15.03$ m, $c=-0.562$ and $I=2184/(2\pi\times683)=0.509$ W/sr. This metre contributes about 1.11 nW m⁻² sr⁻¹ from direct uplight. The full path gives 26.35.

## Change one input

The three sky columns report only the lamp contribution toward Polaris in nW m⁻² sr⁻¹. Values are rounded after summing.

| Uplight | Meter (lx) | From uplight | Via ground | Lamp total | Limit (mag) |
|---:|---:|---:|---:|---:|---:|
| 0% | 12.41 | 0.00 | 10.78 | 10.78 | 6.46 |
| 14% | 10.68 | 26.35 | 9.27 | 35.62 | 6.42 |
| 30% | 8.69 | 56.47 | 7.54 | 64.01 | 6.38 |

Reducing uplight from 14% to zero cuts the modeled lamp radiance by about 70%. The stellar limit improves by only 0.04 mag. The assumed natural sky still supplies most of the background.

## Interpret the forecast

Add brightness in linear units. The assumed 21.7 mag/arcsec² dark sky corresponds to about 226 µcd/m² using the [V-band zero point](https://doi.org/10.1093/mnras/stu992). Multiplying 35.62 nW m⁻² sr⁻¹ by 683 lm/W gives 24.3 µcd/m². The brightness ratio is $B=(226+24.3)/226 \simeq 1.108$. Include regional light if supplied and the [lunar contribution](https://doi.org/10.1086/132921) when applicable.

Assume the threshold flux scales with $\sqrt{B}$. Converting to magnitudes gives $2.5\log_{10}\sqrt{B}=1.25\log_{10}B$. At 42.88° the [air mass](https://doi.org/10.1364/AO.28.004735) is 1.468. Subtract the zenith air mass of about 1 since the reference already includes it. The extra loss is $P_{\rm air}\simeq 1.086 \times 0.05 \times 0.468=0.0254$ mag.

$$
m_{\rm lim}=6.5+G-1.25\log_{10}B-P_{\rm air}
  \simeq 6.5+0-0.056-0.025\simeq 6.42 .
$$

The naked eye has zero gain. For an instrument with diameter $D$ in mm and magnification $M$, the ideal gain is $G=5\log_{10}[\min(D,7M)/7]$ for a 7 mm pupil. The model places Polaris ($m=2.00$) 4.42 mag inside the limit. A margin within ±0.5 mag is borderline. Planets use this rule as a proxy. Messier objects get photometry only.

## What could change the answer?

An unobstructed target above 10° during astronomical night can still be hard to see. A lux reading tests the downward beam. To test the sky term, compare calibrated readings in the same direction under documented lighting changes. To test the stellar limit, use independent observing records. The assumed dark sky, visual response and clear air all need checking at the site.

# Reproduce the calculation

Open **Equations** and drag **Uplight** to 0%, 14% or 30%. Choose **Export example** to save your setting, or use [one-lamp.json](../examples/one-lamp.json) for 14%. On the map, use **Scene → Import** and expand **How the light adds up**. The example uses an assumed patch of pavement, independent of the map tiles. Newly placed lamps have no saved reflecting surfaces unless the scene supplies them.

Run these commands from the project root.

    npm run replay -- docs/examples/one-lamp.json
    node tests/model/test_one_lamp_sum.mjs
    node tests/model/test_planner_physics.mjs
    npm run benchmarks:check

## Check the sky sum without the engine

The [short calculation](../../tests/model/test_one_lamp_sum.mjs) uses only arithmetic, trigonometry, exponentials and a loop. It uses the example's rounded altitude and azimuth, 42.88° and 359.54°. The observer is at $(0,0,0)$ and the lamp at $(10,0,10)$ metres, in east, north and up coordinates.

1. Move one metre along the view. Its unit vector is $(-0.00588,0.73276,0.68047)$. Multiply by $s$ for any other distance.
2. Subtract the lamp position from the first midpoint at $s=15.196$ m. The difference is $(-10.089,11.135,0.340)$ m. Its length gives $d$. Divide by $d$ and take the dot product with the direction back to the observer for $c$.
3. Substitute in the light equation. With $\beta=6.25\times10^{-6}$ per metre and $p(c)=0.07855$ per steradian, the first term is $1.106\times10^{-9}$ W m⁻² sr⁻¹. Repeat to 8 km altitude, shortening the final interval as needed.
4. Divide the square into 64 one-square-metre pieces. Use the centre of each as a meter, attenuate the incident light, convert to watts and reflect 20%. Each piece becomes a cosine source at ground level. Repeat the sum from the observer.

| Method | From uplight | Via ground | Total in nW m⁻² sr⁻¹ | Limit (mag) |
| --- | ---: | ---: | ---: | ---: |
| One-metre steps | 26.350 | 9.289 | 35.639 | 6.419 |
| Planner | 26.351 | 9.268 | 35.618 | 6.419 |

Each column is rounded separately. The planner puts more samples near the lamp and fewer far away. Both calculations use the same assumptions about the air and pavement. Agreement tests the sums. A measurement could still disagree with both.

The [numerical tests](../../scripts/checks/numerical-cases.mjs) compare direct sky radiance against a separate integration in angle and intercepted power against closed-form results for squares and walls. For a real lamp, the [ground pilot](../field/GROUND-PILOT.md) can freeze the three predictions before test observations. Use `--planner` for the cosine beam. Keep the earlier pilot and its original assumptions separate.

## How much do the simpler assumptions matter?

Keep the lamp at 14% uplight. Change one assumption at a time. This square uses the same 16 surface samples in both versions. All sky columns are in nW m⁻² sr⁻¹.

| Calculation | Meter (lx) | From uplight | Via ground | Lamp total | Limit (mag) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Version 4 | 11.31 | 19.53 | 9.04 | 28.56 | 6.43 |
| Change only the beam | 10.68 | 19.53 | 6.92 | 26.44 | 6.43 |
| Version 5 | 10.68 | 26.35 | 9.27 | 35.62 | 6.42 |

**Beam.** A cosine is the projected area of a flat diffuse emitter. It removes the need to choose a fitted exponent without a measured beam. Changing the exponent from 1.7 to 1 spreads more light away from the centre of the square. The upward lumens stay fixed. The [product catalogue](../../data/catalogues/README.md#lamp-intensity) gives a median of 3.71 lx at this geometry, with the middle 80% from 1.10 to 12.62 lx. Products have different rated outputs and optics. This spread cannot tell us the error of a specific lamp.

**Air.** Rayleigh scattering needs no assumed aerosol fraction or forward-scattering parameter. Version 4 used a 30% aerosol component with asymmetry 0.6. Changing the angular law leaves meter lux alone and changes both sky paths. The two versions differ by about 25% in lamp radiance here, much more than the 0.06% difference between numerical sums. The sign and size can change with direction. A simpler model makes fewer assumptions about aerosols and can miss their effect in haze.

The [planner test](../../tests/model/test_planner_physics.mjs) reproduces all three rows. The middle row is a controlled comparison only. Earlier scene files keep their original physics.

## Which parts came from where?

| Part | Basis | What to question |
| --- | --- | --- |
| Lamp and meter | [Equations 1–6](REFERENCE.md#lamp-output-and-angular-photometry) connect flux, intensity and illuminance. | Does a real fixture obey either assumed beam in more than one direction? |
| Sky light | [Equations 21–23](REFERENCE.md#directional-single-scattering) combine the transfer equation with [one diffuse reflection](REFERENCE.md#quadrature-and-one-diffuse-reflection). | Are the saved surfaces representative? How much forward scattering does haze add? |
| Position and time | [Equations 12–20](REFERENCE.md#ray-obstruction-and-skyline) use [Astronomy Engine directions](REFERENCE.md#astronomy-and-transmission), ray intersections and a published air-mass fit. | Is the target behind a building? Are the heights and times correct? |
| Threshold | [Equations 61–64](REFERENCE.md#automatic-research-stellar-limit) and [92–94](REFERENCE.md#moonlight-in-the-planner) combine an assumed visual threshold with lunar brightness. | Are the starting sky brightness, pupil size, adaptation and equipment throughput realistic? |
| Site ranking | A fixed-time search ranks unobstructed samples by local lamp radiance. | Would unmodeled city light or incomplete map data change the order? |

The original Night Atlas equations and bibliography predate this revision. Codex assisted with the proposed cosine and Rayleigh defaults, the preview radius, code changes, numerical checks and worked example. The example contains no field measurements.
