# Progress

Plain-language log of decisions. Karl is using this project to learn how a build is run. Each phase should end with something you can run.

Branch: `hagia-acoustics`. Nothing has been pushed. `main` is untouched.

## Sauron, checked 2026-12-10

qwen4 answers at `100.111.133.86:8096`. The health check returned the boot model `qwen4-35b-a3b` on Halogen 0.22.4, and a one-line chat answered `pong`. The old address `100.89.104.72` timed out. She has not been given a ticket yet. The geometry was done here because the volume judgment is the lead's job, not data entry.

## Phase 1. Geometry (runs)

```sh
node tools/hagia_volume.mjs
node --test test/hagia-shell.test.mjs
```

The shell is 2,476 triangles. A test shoots 160 rays from 12 places inside the building (nave, dome, both semidomes, both aisles, the gallery, the narthex, the apse). Every ray hits a surface. That is the check that the room is closed.

### What was measured, and what was guessed

Measured, from the survey figures Sü Gül quotes ([SuGul2019JASA] p. 2704):

- Interior, without the narthex and the apse: 73.50 m east-west by 69.50 m north-south.
- Dome plan: 31.25 m by 32.80 m.
- Crown: 55 m above the pavement.

The source does not say which dome axis is east-west. I put the longer one (32.80 m) north-south, on the guess that the open east and west arches are the ones braced by semidomes. Swapping the axes barely changes the volume, because the dome formula uses the product of the two radii. This assignment is **estimated**.

Crown height: 55 m, not 55.6 m (Plachy) and not 56.60 m (Pentcheva). Those others do not say where they measured from. 55 m is the figure in the same paragraph as the plan we are building from, so the floor datum matches.

Paul calls the dome a half-sphere. Half of a 32 m dome is 16 m. Then:

- the dome springs at 39 m (55 − 16),
- the great arches spring at 23 m (39 − 16).

Both of those are **estimated**. They are what makes the arch, the semidome and the dome meet. They were not chosen to hit a volume.

Other gaps, all **estimated**, reasons in `src/hagia/dimensions.js` and `src/hagia/geometry.js`:

- Narthex: as wide as the nave (measured), 8 m deep, 14 m high. The depth matches the researcher's coordinate guess of about −37 to −45 m.
- Aisles: whatever is left of the 69.50 m after the 32.80 m central span, so 18.35 m each side, up to the 23 m arch spring. Gallery floor at 13.4 m, from the unverified DTU reading in the research notes. Slab 0.40 m thick.
- Apse: radius 10 m, outside the measured naos, with a half-dome on top.
- Piers: four of them, 7.5 m by 6 m, up to 23 m.
- Windows: 40 at the dome base and 8 in each side tympanum are counts from Paul. Their sizes, and every other window, are guesses. The list is `WINDOW_SCHEDULE` in `src/hagia/geometry.js`.
- The two eastern conches are not separate rooms yet. Singers can still be placed in that zone. Their air is already inside the east end and the aisles.
- The portals are open holes. A solid wooden door would seal the narthex, because this tracer does not pass sound through a wall. Wood is in the material table and almost unused until door leaves are added.

### The volume

Enclosed air of this shell:

| Part | m³ | What it is |
|---|---:|---|
| Central nave up to the arch spring | 55,448 | Measured plan, estimated height |
| Upper bay under the dome | 16,400 | Rectangular stand-in for the space inside the great arches |
| Two semidomes | 8,793 | Quarter-ellipsoids |
| Dome | 8,587 | Half-ellipsoid, crown at the measured 55 m |
| Aisles and galleries, minus piers and slabs | 56,894 | Estimated height |
| **Naos, no narthex, no apse** | **146,123** | |
| Narthex | 7,784 | Estimated |
| Apse, bowl and cap | 4,660 | Estimated |
| **Whole shell** | **158,567** | |

Sü Gül's Table I is 145,020 m³ ([SuGul2019JASA] p. 2706). Our naos, which is the same exclusion (no narthex, no apse), is 1,103 m³ higher, about 0.8%. One metre of height on the aisles and the nave is roughly 5,000 m³, so 1,103 m³ is a fraction of a metre. The 23 m arch spring was fixed by the hemisphere before the volume was added up. It was not slid to land on 145,020.

The full shell, with the estimated narthex and apse, is 158,567 m³. That sits next to the "about 150,000 m³" in the 2019 Acoustics paper. It does not reach the thesis's "about 200,000 m³". An open atrium, which Paul describes and this model leaves out, would be the sort of extra that could make up tens of thousands of cubic metres.

Weitze's 255,800 m³ ([Weitze2002] Table 1) is about 97,000 m³ larger than this shell. A box on the measured 73.5 × 69.5 m footprint carried up to 50 m, near the crown, is about 255,000 m³. Our aisles stop at 23 m. They are not 50 m tall, and they will not be stretched to match Weitze.

Surface area of this mesh is about 29,000 m². Sü Gül's Table I has 38,579 m². His model has more niches and more carved surface. Ours is a smooth shell. That difference matters for a Sabine formula and does not matter for the instruction, which is to tune the ray tracer to the measured decay, not to Sabine.

### Coordinate frame

Config files use liturgical metres: origin under the dome on the floor, +east toward the apse, +north to the left of someone facing east. The tracer stores `[north, up, east]`, because its stereo decode already treats +Z as east and yaw 0 as facing east. Named places, with confidence and source, are in `config/positions.json`.

## Phase 2. Materials (entered, not tuned)

`src/hagia/materials.js` is the research table (docs/research.md §2.3). Marble is the row Sü Gül calibrated. Mosaic, stone, glass, wood, silver and the congregation are proxies, and the file says so on each row. There is no measurement for gold tesserae, 6th-century mortar, or silver.

Congregation scattering was blank in the source table. It is 0.70 here, as a guess for a standing crowd, made before any reverberation run. Occupancy is a fraction of the nave and aisle floor (`occupancy: 0` is the empty museum). Ottoman carpet is a switch for a later check, not the 6th-century floor.

No absorption number has been changed to chase a reverberation time. When one is, it will be written here as: old value, new value, band, and why.

## Phase 3. Tracer changes (organ defaults unchanged)

The Gothic organ still asks for 8.5 seconds, five pipe zones, and the forward-biased organ radiation. Four switches were added and left off unless a caller asks:

- Any number of sources, not only five. One singer is one trace.
- A response up to 24 seconds. The old ceiling was 10.5 seconds, which cannot show an 11-second decay.
- `emission: 'omni'` for a voice. The organ's "nothing comes out of the back of the case" pattern stays the default.
- `keepAbsoluteTime` and `preserveLevel`, so several singers share one clock and keep the loudness distance gave them.

Air absorption was already in the tracer. The comment says ISO 9613-1 at 20 °C and 55% relative humidity. The research notes said that standard was not consulted for the material table. I have not re-derived these coefficients from the standard text. At 4 kHz the tracer uses 0.032 dB per metre. If the 4 kHz decay is the band that misses the 2000 survey, these coefficients get checked before any surface is retuned.

A one-second smoke trace from the ambo to the centre of the nave runs, and the direct sound arrives at 20 ms, which is the 7 m path. That smoke trace is too short to be a reverberation time. Do not quote it.

## First reverberation run (not a match, and not tuned to force one)

Empty building, no carpet, no congregation. Source at the ambo, listener at the centre of the nave, 6,000 rays, 16 seconds, seed 1337. `node tools/hagia_t30.mjs`. The number is T30: a straight-line fit from −5 dB to −35 dB, extrapolated to 60 dB. Same definition as the surveys.

One assignment was corrected before the second run, with no coefficient changed. The aisle ceilings (2,697 m²) and the narthex ceiling (556 m²) were marble on the first pass. They are vaults. Paul says the ceilings are gold mosaic, so they now use `mosaic_plaster_proxy`. The marble coefficients themselves are untouched.

| Band (Hz) | 2000 target (s) | First pass, ceilings as marble | After the ceiling assignment |
|---|---:|---:|---:|
| 125 | 9.8–10.2 | 21.3 | 17.3 |
| 250 | 10.6–10.8 | 23.1 | 19.8 |
| 500 | 10.7 | 19.9 | 18.0 |
| 1000 | 9.8–9.9 | 14.2 | 13.9 |
| 2000 | 7.6–7.7 | 8.4 | 8.3 |
| 4000 | 4.9–5.2 | 4.3 | 4.2 |

2000 and 4000 Hz are in the neighbourhood. 125–1000 Hz are still about 4 to 9 seconds too long. Direct sound arrives at 20 ms, which is the 7 m from the ambo to the centre.

Why the bass is long: about 16,400 m² of the shell is still marble at α = 0.01. Mean absorption at 500 Hz is 0.034 (985 sabins). With air absorption on top, a Sabine sum lands near 18–20 seconds, and the ray tracer agrees. The 2000 survey needs roughly twice that mid-band absorption. The tracer is not failing to decay; the cited proxies on this much bare marble do not absorb enough bass.

The fallback row in the research table ("historical plasters", the one it says to use only if T30 is too long) does not fix this shape. At 125 Hz it is 0.10 against the mosaic proxy's 0.13, so the bass would get slightly longer. At 4000 Hz it is 0.32 against 0.04, and 4000 Hz is already a bit short of the survey (4.2 s against about 5 s). I did not apply it.

I am not raising the marble 0.01. That number is the calibrated one. Changing it to force 10 seconds would be a fudge.

Karl's decision, 10 December 2026: do not change this model to match the 2000 survey. Those T30 figures stay on the chart as a description of the present museum. They are not a target for the 6th-century shell.

The balloon pops in the research are not that survey. Pentcheva's pops are May and December 2010 (Icons of Sound). A recovered one of those tails is described as staying audible for about 11 or 12 seconds, which is a listening description, not an octave-band T30. Erçetin in 2014–15 used both sine sweeps and balloon pops. The 2000 rows are the CAHRISMA campaigns (DTU and Ferrara), published as octave-band T30 of the empty museum. The notes do not say what loudspeaker or pop they used.

`node tools/hagia_areas.mjs` prints the square metres.

## Checkpoint

Evening of 10 December 2026. Karl heard the ambo under the dome, said it was thrilling, and asked to keep this model and commit where we are. The commit is on `hagia-acoustics`. It is not pushed. `main` is untouched.

11 December 2026. `README.md` now tells Verne what this copy is: his organ, still here, and the Hagia Sophia shell as Karl heard it. The volume, the long bass, and the decision not to fit the 2000 survey are in that file in plain language. Karl then asked to make the GitHub repository public. No ODEON geometry, no anechoic recordings, and no PDFs are in the tree.

## Listening

`listen.html` (dev server, then http://127.0.0.1:8378/listen.html) traces one voice to one listener and plays it. A sung note, a clap, a file, or the microphone. Headphones for the microphone. Record saves a stereo wav of that headphone signal, tail included, into Downloads. The response is 14 seconds, 5,000 rays, empty church. It is the shell as it stands, including the long bass. It is not a retune.

Karl heard a little static on ambo to narthex and wondered if other windows were the cause. Not investigated. A saved wav is the way to separate a dropout in playback from grain that is in the response.

Still to come: a saved impulse response, and a command that writes a stereo wav of two choir files at once.

Filed, not investigated, 10 December 2026 evening: Karl heard beats in the first listen (ambo, under the dome, the sung note on `listen.html`). Leave the model as it is until that is looked at on purpose. Things worth checking then, and not assumed to be the cause: a strong early reflection combing with the direct sound, the six-band noise used to build the response, and the left and right channels summing in the air if he was on speakers.

## Not started

- The clickable floor plan (phase 6). Leave it.
