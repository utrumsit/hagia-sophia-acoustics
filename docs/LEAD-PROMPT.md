# Hagia Sophia Acoustics: Lead Agent Brief (draft v2, Dec 10 2026)

*Changes from v1: adds the research findings (geometry gaps and the volume conflict, the 2000 measured validation targets, the proxy materials table, position confidence, extra per-pair checks), the license cautions, and the sauron address check. v1 is kept as `grok-build-prompt.v1.md`.*

## Goal
Let me hear what Hagia Sophia (as built c. 537-562, with its original 6th-century surfaces) sounds like.
Input: one or more audio files, each placed at a named or numbered position (n).
Output: a stereo .wav, as heard by a listener at position m (headphone stereo / binaural).
Several sources must play at once, e.g. the right choir (protopsaltes) and the left choir (lampadarios) trading verses.

## Starting point
This repo is a private copy of Verne's Grand Choeur (MIT; keep LICENSE and credit him in README).
- Ray tracer: src/raycaster.js (raycastCathedralReverb)
- Geometry and materials: src/cathedral-geometry.js (buildCathedralGeometry, MATERIALS in 6 octave bands, 125-4000 Hz)
- The audio engine already produces first-order ambisonic impulse responses.
- Geometry and sources are hard-wired to a Gothic nave with 5 organ zones. Replace that with Hagia Sophia geometry and arbitrary voice sources.
- Run locally: python3 tools/dev_server.py 8378 (no build step).
Read the code before planning. Don't rewrite what already works.

## Research already done (read first)
- `docs/research.md`: the full report. Sections: 1 geometry, 2 materials, 3 measured acoustics, 4 liturgical positions, 5 simulator quick-start, 6 discrepancies and gaps.
- `docs/SOURCES.md`: every `[Anchor]` cited in the report, with access and license notes.
- `docs/LICENSE-NOTES.md`: what must stay out of the repo.
Citations below use the `[Anchor]` names from docs/SOURCES.md. Label every number you adopt or add as **measured**, **estimated** or **reconstructed**, as the report does.

## Phases (each ends with something that runs, and a short note in docs/PROGRESS.md)

### 1. Geometry
A 3D model of the building from docs/SOURCES.md (main dome, semidomes, exedrae, aisles, galleries, narthex). Tag every dimension as measured, estimated or reconstructed, with its source.

Known survey values (measured, quoted secondhand in [SuGul2019JASA] p. 2704):
- Interior, excluding narthex and apse: 73.50 × 69.50 m.
- Dome: 31.25 × 32.80 m (elliptical), crown 55 m above the pavement.
- Windows per Paul the Silentiary: 40 at the dome base; 8 per side tympanum in the 6th century (12 now).

**Volume conflict, yours to resolve:** the published model volumes disagree: 145020 m³ ([SuGul2019JASA] Table I), 255800 m³ ([Weitze2002] Table 1), about 150000 m³ and about 200000 m³ in other Sü Gül texts. Build the geometry from the plan dimensions and compute its enclosed volume. Report it, and explain which published figure it agrees with and why the others differ (for example, whether they count the aisles, galleries, narthex or apse). Don't pick a volume to make the acoustics fit.

**Gaps: estimate these, and tag each as estimated (or reconstructed) with your reasoning:**
- Window sizes, and window counts apart from the dome and side tympana.
- Narthex depth (its width is the nave's width).
- Aisle widths and gallery floor height.
- Apse depth, and the radii of the apse and exedrae.
- Coordinates for the exedrae, apse and metatorion. These would need a measurement from the Van Nice state plan or the Commons 1:140 SVG. If you measure from the Commons SVG, see the license note below.
Other unresolved discrepancies (dome diameter, crown height) are listed in research.md §6. Pick one value, say why, and record it.

### 2. Materials
6th-century surfaces (marble revetment, gold glass mosaic, lime plaster, wood, a standing congregation), with absorption per octave band (125-4000 Hz) and scattering, from cited sources. Make the congregation size adjustable.

The ready-to-use table is research.md §2.3. **It is mostly proxies:** values taken from a Süleymaniye Mosque model ([SuGul2019Acoustics] Table 1, tuned to that mosque), the ODEON material library and Autio 2021. No absorption data exists for gold-glass tesserae, 6th-century mortar or silver, so these entries are stand-ins. Say so wherever they are used.

### 3. Impulse responses
Adapt the ray tracer to produce an impulse response for any source/listener pair. Cache them.
- Keep scattering. The room shows multi-slope (coupled-volume) decay, so don't assume a single straight decay.
- Include air absorption at 4000 Hz and above (the ISO 9613-1 standard was not consulted; flag this if it matters).

### 4. Rendering
A command-line tool, e.g.
   render --source right_choir.wav@solea_right --source left_choir.wav@solea_left --listener nave_center --out out.wav
It writes a stereo .wav and takes several sources at once, each with its own audio file and position.

Coordinate frame (research.md §4.1): origin at the dome centre on the floor; +x toward the apse (liturgical east); +y to the left of someone facing east (north); metres. Source mouths and listener ears at about 1.2-1.5 m.

Named positions, with how much to trust them:
- **ambo**: the only sourced position. West end of the ambo-solea about 7.0 m east of the dome centre, so (+7.0, 0, ~1.5) m (reconstructed, [Majeska1978] p. 308).
- **solea_right / solea_left** (protopsaltes' right choir, lampadarios' left choir): on either side of the solea, which runs from the ambo (+7.0) to the chancel barrier (about +22.8). Estimated, low confidence.
- **right_conch / left_conch**: the 6th-century singers are described in the two flanking east conches, roughly x +17 to +30, y ±6 to ±15 (zone reconstructed from Paul; coordinates are the researcher's estimate, low confidence).
- **altar / bema**, **narthex** (about x −37 to −45), **south_gallery**, **nave_center**: estimated, low confidence.
Put every named position in one config file so I can move them without touching code. Mark each one's confidence and source there.

### 5. Sanity check (validation)
**Targets: the 2000 surveys, building in its museum state (empty, marble floor, no carpets), measured T30 in seconds** ([SuGul2015Thesis] Fig. 6.19, p. 203):

| Band (Hz) | 125 | 250 | 500 | 1000 | 2000 | 4000 |
|---|---|---|---|---|---|---|
| DTU-2000 | 9.8 | 10.6 | 10.7 | 9.8 | 7.6 | 5.2 |
| UNIFE-2000 | 10.2 | 10.8 | 10.7 | 9.9 | 7.7 | 4.9 |

- **Don't use the 2014 values** (ODTÜ-2014). They are 1-2 s lower because of scaffolding and a gypsum-board barrier.
- Aim for about ±0.5 s per band of the 2000 rows. The building was empty, so validate with no congregation.
- **Sabine and Eyring under-predict the measured T30 by 1-3 s**, because the field is non-diffuse and coupled. Tune the ray tracer to the measured T30, never to Sabine or Eyring.
- **Record every material tweak** in docs/PROGRESS.md: the old value, the new value, the band, and why. Don't fudge materials to force a match without saying so.
- **Extra checks:** [SuGul2015Thesis] Table 5.2 (pp. 123-124) gives per-band T30 for 11 source-receiver pairs. Use these to see whether the model behaves differently by position (the decay shape varies with source and listener placement). Note that these are 2014 measurements, so compare the pattern, not the absolute seconds.
- A timing landmark: with the source at the ambo and a listener under the dome edge, direct sound arrives at about 10 ms and the first dome reflection near 300 ms ([IconsOfSound], measured).
- Remember: all measurements are of the current building. There is no 6th-century measurement, so matching the 2000 museum state checks the engine, not the 6th-century reconstruction.

### 6. Later. Do not start this, but keep the design ready for it
A browser floor plan where I click to place voices and the listener, then play.

## Licenses (see docs/LICENSE-NOTES.md)
- Do not copy the ODEON/DTU model geometry into this repo: no license is stated for it.
- Keep the anechoic recordings out: they are CC BY-NC-SA 4.0.
- The Commons ground plan is CC BY-SA 4.0, so anything derived from it must be share-alike. Cite measurements; don't commit a traced copy.
- The Autio 2021 and Sü Gül MDPI tables are CC BY 4.0: reuse them with attribution.
- Don't commit downloaded papers or PDFs.

## Team and roles
- You (Grok Build, on the Mac mini) are the lead. You plan, split the work into small tickets, hand them out, check the results, and integrate.
- qwen4 on sauron (over Tailscale) does the grunt work: implementing tickets, writing tests, data entry from sources. Use her for as much as possible; she's cheap.
  - **Check the endpoint first.** sauron's Tailscale address is now **100.111.133.86** (per system-tweaks). An old Hermes note uses 100.89.104.72, which is dead. Before relying on qwen4, confirm she answers at the new address, and record what you found.
- Codex reviews once, at the end of each phase, not in repeated rounds. agy is for second opinions on hard questions (acoustics math, geometry ambiguities).
- No Claude or Anthropic models anywhere.

## House rules
- The repo stays private. Work on a branch. No pushes to main, no merges and no deploys without Karl's OK.
- Every geometry or material number cites a source in docs/SOURCES.md.
- Time-box: if a phase stalls, stop and write up what's blocking rather than grinding.
- Keep a short session log in Karl's dev vault (karl-docs-personal, Karl-projects/hagia-sophia/) per its recipe.
- Explain decisions in plain English in docs/PROGRESS.md. Karl is learning project management from this.

## Done for this round
Phases 1-5 work: I can drop in two .wav files at the left and right choir positions, pick a listener spot, and get a stereo .wav that sounds plausibly like the Great Church, with the reverberation time checked against the 2000 measured figures and every tuning change written down.

## Phase 5b: Live monitoring (after phase 5 passes)
Karl wants to chant (e.g. "O Lord, save thy people" in Tone 1) into a microphone and hear Hagia Sophia's reverb on his own voice in real time, through headphones.
- Browser page using Web Audio: getUserMedia mic input, then real-time convolution with the impulse response for a chosen position, then stereo headphone output.
- The default case is source = listener (m = m: the singer hears himself), but allow a different listener position too.
- Turn off the browser's echo cancellation, noise suppression and auto gain on the mic input. Keep latency as low as possible, and warn the user to use wired headphones (speakers feed back; Bluetooth adds lag).
- The impulse responses are long (10+ s), so check CPU use and stability. Offer a dry/wet mix slider and an input level meter.

## Design notes agreed with Karl (via Columbo, Dec 10)
- Validation target: measured 2000 T30 is about 10.7 s at 250-500 Hz (DTU/UNIFE). Stanford balloon-pop figures (Pentcheva & Abel 2017, p. S337) are about 12 s at 250-500 Hz, 10 s at 1 kHz and 8 s at 2 kHz, but are not defined T30. Treat 10-12 s at low-mid as the target band; the 2000 T30 stays primary. Tune the ray tracer, not Sabine/Eyring (which come out 1-3 s short).
- Two presets: (a) "Empty building": bare marble and hard surfaces, validated against the measurements. (b) "Full 6th-century liturgy": congregation, hangings, altar textiles; unvalidated, labeled as an estimate in the UI and output (a full crowd may drop RT by several seconds).
- Reconstruct the original gold/glass mosaics in place of today's plaster: hard, low absorption (like glazed tile or marble), with higher high-frequency scattering from the uneven tilt of the tesserae. Expect a small treble lift.
- Crown height conflict: 55 m, 55.6 m (Plachy 2016 p. 2260), 56.60 m (Pentcheva & Abel p. S336). Pick one, document it, and make it a parameter. The Wikipedia dome figures 31.24/30.86 m are unsupported.
- Byzantine chant tuning is low priority for now (see docs/research files if needed).
- Licenses: Pentcheva & Abel is CC BY-NC 4.0 and Plachy CC BY-NC-ND 4.0; cite them, don't commit the PDFs. Stanford patent US 10812902 B1 covers live auralization with a reverb canceller. Plain convolution is fine for this personal project, but note it before any commercial use.
