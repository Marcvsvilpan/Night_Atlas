# Observer’s guide

[Open Night Atlas](https://marcvsvilpan.github.io/Night_Atlas/) · [Try the lamp example](https://marcvsvilpan.github.io/Night_Atlas/#methods) · [Back to the project](../README.md)

## Choose a site

![The default map at MIT, with the blue observing site and the gold bearing toward Polaris](images/map.png)

The planner opens above MIT in Cambridge. The blue pin marks the observer. The gold line shows the bearing of a target above the horizon.

- Press **⌘ K** or **Ctrl K** to search. Choose a preset or press **Enter** to search online.
- Select the site name to edit coordinates or place the observer on the map. The blue arrow returns to the site.
- Choose **2D** for an overhead view or **3D** to tilt back. On a phone, drag the panel handle or tap it to cycle through the site, predictions and full planner.

A landmark pin may fall inside a building. In that case the planner ranks sky conditions without using map heights. Move to an outdoor point for the sightline check. In a courtyard, the planner checks the inner walls.

## Find an observing window

![Andromeda at midnight in Cambridge, with the recommended hour marked in green on the timeline](images/horizon.png)

1. Expand the map timeline to choose the date. Each interval starts at noon UTC and ends at noon the next day. The clock initially points to midnight.
2. Open **Sky** and choose a target. Select **30 min**, **1 hour** or **2 hours**.
3. Look for the green band. **Go to best** moves the shared clock to the best ten-minute sample inside that window. If no window qualifies, try a shorter session or another date.

The planner checks astronomical night, target altitude, Moon separation and obstructions at ten-minute intervals. It ranks continuous windows by mean light loss from air and sky brightness. Clouds and unmodeled lights can change the ranking.

Drag either timeline to compare times. On the map, the arrow keys move the slider in ten-minute steps. **Play** advances the clock. Dragging pauses playback. Expand the timeline to adjust playback speed. **Alt** shows altitude in degrees. Negative values put the target below the horizon.

### Read the horizon

Drag the view or use the arrow keys to look around. **Home** or **Center target** resumes tracking. A gold ring marks the target direction even behind a wall. With 3D buildings enabled, the skyline uses available height estimates unless the scene includes saved geometry. Star brightness and lamp halos are illustrative.

**Eyepiece** estimates the field diameter from 50° divided by telescope magnification, capped at 120°. The dashed outline uses catalogue axes when an orientation is available or the object is circular. The star catalogue stops at magnitude 6.5.

### Read the sky chart

![Sky chart with north at the top, east at the left and M31 near the centre](images/chart.png)

Choose **Sky chart** for an overhead view. The centre is directly above you. The rim is the horizon. Select a Messier point or use the target menu. **Escape** returns to the map.

On the map, select the gold star or timeline target to open **Astronomy**. Select the target name to search the catalogue. For planets, you can enter apparent magnitude, right ascension in decimal hours or declination in degrees. Coordinates use the equator of date. Clear a field to restore its automatic value or reset all three together. A scene export preserves the selected planet’s manual values.

For Polaris and planets, open the forecast to inspect equipment gain, the sky penalty and extra extinction. For galaxies, nebulae and clusters, the planner reports photometry only. An extended object’s total magnitude alone cannot predict whether you will see it.

## Add a lamp

Choose **Place lamp** and click on the map. Select a lamp to edit it, drag it to move it or select empty space to return to the planner.

| Readout | What it includes |
| --- | --- |
| **At observer** | Direct horizontal illuminance in lux and sky radiance toward the selected target. The planner sums all lamps. The inspector isolates one lamp. |
| **Lighting** | Each lamp’s share of modeled lamp radiance and the output control for the scene. |
| **How the light adds up** | Distance, intensity and contributions from uplight, pavement and walls. Only saved surfaces reflect light into the sky estimate. |

The initial map has no lamps. An empty list adds zero local light to the observing window calculation. The map’s street and building layers provide context. The VIIRS satellite overlay does not enter the lamp calculation.

### Inspect a street or wall

Place a lamp near a building and choose **View façades**. Amber shows diffuse wall luminance. Blue **Street** dots show total, direct or reflected illuminance. The map adds all active lamps. The inspector reports the selected lamp’s mean across the indicated disk, including blocked areas.

The preview starts with one wall reflection. Under **Layers and tools → Buildings**, enable **Include 2–8 wall reflections** to inspect later reflections under **2+ bounces**. The interactive shader requires WebGL 2. Use **Layers and tools** to change the basemap, ground preview or field overlays.

### Calibrate a lamp

Under **Settings → Calibration**, enter background-subtracted horizontal lux at full output, the horizontal distance and the lamp’s height above the meter. Calibration assumes constant intensity below the lamp and preserves its nominal upward output. Test the prediction at a second distance. Remove the reading to restore the assumed cosine beam. The **Catalogue** comparison uses [lamp intensity data](../data/catalogues/README.md#lamp-intensity) for uncalibrated lamps.

## Compare nearby spots

1. Close the lamp inspector. Open **Darker spots**, choose 100, 250 or 500 m and select **Scan**.
2. Pick a numbered pin or row to preview its coordinates and forecast. **Use spot** moves the observer. **Undo move** returns to the previous site.
3. To compare times as well, use **Compare** after a scan. The planner checks your chosen window length at each shortlisted spot and the current site if eligible. Apply the suggested site and time together or undo both.

The scan ranks up to three separated locations by lamp radiance toward the target at the selected time. Percentages compare with the current site when it passes the checks. Changing the lights, target, time or site clears the search. A scan at another time can produce a different shortlist.

Saved geometry takes priority. Otherwise, 3D mode uses loaded building footprints and heights. Water polygons and buffers around roads and railways help screen locations. Coverage varies. Check access and conditions before visiting.

## Save and replay

**Scene** imports and exports JSON. To experiment without changing the map, open [Equations](https://marcvsvilpan.github.io/Night_Atlas/#methods), change **Uplight** and choose **Export example**. Return to the map and use **Scene → Import** to try that setting.

New scenes use `surface-glow/5-rayleigh` and `direct-ground/3`. Older scenes retain their calculation settings. All versions use a display radius of three mounting heights in the map preview, capped at 120 m.

[Worked example](maths/PLANNER.md) · [Model assumptions](methods/OBSERVING-MAP.md) · [Command-line replay](ANALYSIS.md#replay)
