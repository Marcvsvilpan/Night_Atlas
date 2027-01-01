[![Night Atlas · Urban astronomy. The Big Dipper points to Polaris above the Great Dome in Cambridge.](docs/images/night-atlas.svg)](https://marcvsvilpan.github.io/Night_Atlas/)

<p align="center">
  <strong><a href="https://marcvsvilpan.github.io/Night_Atlas/">Open planner</a></strong> &nbsp; · &nbsp;
  <a href="docs/GUIDE.md">Guide</a> &nbsp; · &nbsp;
  <a href="https://marcvsvilpan.github.io/Night_Atlas/#methods">Equations</a>
</p>

**Night Atlas** helps you choose where and when to look for a star, planet or galaxy in the city. Pick a spot on a 3D map, trace your target across the sky and see how nearby streetlights change the view.

<p align="center">
  <a href="docs/GUIDE.md#choose-a-site"><img src="docs/images/map.png" width="50%" alt="Map of Cambridge with a sightline from MIT to Polaris"></a>
  <a href="docs/GUIDE.md#find-an-observing-window"><img src="docs/images/horizon.png" width="48%" alt="Andromeda above the western horizon with a one-hour observing window highlighted"></a>
</p>

## Plan a night

1. **Choose a site.** Start at MIT’s Great Dome or search for a place. Move the blue pin outdoors to check the sightline against mapped buildings.
2. **Open Sky.** Choose a target and a session length. The green band marks the best continuous window. Select **Go to best** to see the sky at the recommended time.
3. **Compare locations.** Place a lamp, then open **Darker spots** to check how moving down the street changes the light reaching you from the direction of your target.

The planner assumes clear skies and counts only the lamps you add. It cannot measure total city skyglow or guarantee that you’ll see a target. Field accuracy remains unverified.

## Can a brighter pavement mean a darker sky?

In the [interactive example](https://marcvsvilpan.github.io/Night_Atlas/#methods), a lamp emits 15,600 lumens. Slide **Uplight** from 14% to zero. A meter 10 metres away receives more light, while the lamp’s contribution toward Polaris falls by about 70%.

| Uplight | Direct light at the meter | Lamp radiance toward Polaris |
| ---: | ---: | ---: |
| 14% | 10.68 lx | 35.62 nW m⁻² sr⁻¹ |
| 0% | 12.41 lx | 10.78 nW m⁻² sr⁻¹ |

Why does any light remain? The pavement reflects some light back up, and the atmosphere scatters it into the line of sight. [Follow the calculation](docs/maths/PLANNER.md) or replay the [synthetic scene](docs/examples/one-lamp.json) below.

## Run locally

Use Node.js 20 or newer, npm and a browser with WebGL. The planner runs without an API key or a backend.

```sh
git clone https://github.com/Marcvsvilpan/Night_Atlas.git
cd Night_Atlas
npm ci
npm run dev
```

Open [localhost:8765](http://localhost:8765/). The starter map includes tiles around MIT. Other areas, online search and some overlays use external services.

To reproduce the example in a second terminal, run these commands from the repository root.

```sh
npm run replay -- docs/examples/one-lamp.json
node tests/model/test_one_lamp_sum.mjs
```

## Explore the project

| Interest | Start here |
| --- | --- |
| Observing | [Map, sky chart and lighting controls](docs/GUIDE.md) · [Forecast assumptions](docs/methods/OBSERVING-MAP.md#visual-forecast) |
| Physics | [Equations and sources](docs/maths/REFERENCE.md) · [Numerical benchmarks](web/benchmarks.json) |
| Experiments | [Analysis tools](docs/ANALYSIS.md) · [Ground measurements](docs/field/GROUND-PILOT.md) · [Sky measurements](docs/field/README.md) |
| Data | [Star and lamp catalogues](data/catalogues/README.md) · [Historical corrections](docs/methods/SCIENTIFIC_CORRECTIONS.md) |
| Code | [Project layout and checks](CONTRIBUTING.md) · [Continuous integration](https://github.com/Marcvsvilpan/Night_Atlas/actions/workflows/ci.yml) |

---

[Mark Vilpan](https://github.com/Marcvsvilpan) · [Cite Night Atlas](CITATION.cff) · [MIT license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md)
