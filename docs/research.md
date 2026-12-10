# Hagia Sophia (Justinianic church after the 562 rebuild): research for an acoustic ray-tracing simulator

Prepared 2026-12-10 (America/Chicago) as read-only web research. Citations are `[Anchor]`, defined in `SOURCES.md` (same folder; drop-in for `docs/SOURCES.md`).

**Conventions**
- Every dimension or material number carries a citation (page, table or figure where I saw it) and one label:
  - **measured**: an instrument or survey result reported by the cited study.
  - **estimated**: tuned, assumed, taken from a generic table, or computed by me from cited inputs.
  - **reconstructed**: a position or form inferred from literary and archaeological evidence.
- `[I]` marks my own inference or arithmetic. `[UNVERIFIED]` marks a claim I could not check at the source. `[page unverified]` means I did not see the page number.
- Numbers have no thousand separators.
- All measurements of the real building are of the **current building** (Ottoman additions, museum or mosque state, 2014 scaffolding). **There is no 6th-century acoustic measurement.** The 6th-century model is therefore an inference from the current building plus textual evidence.

---

## 0. Findings in brief

| Item | Value | Label | Source |
|---|---|---|---|
| Interior, excluding narthex and apse | 73.50 m × 69.50 m | measured (survey, quoted secondhand) | [SuGul2019JASA] p. 2704 |
| Dome plan | 31.25 m × 32.80 m (elliptical) | measured (as above) | [SuGul2019JASA] p. 2704 |
| Dome crown above pavement | 55 m | measured (as above) | [SuGul2019JASA] p. 2704 |
| Dome-base windows | 40 | reconstructed from text (and still true of the building) | [PaulSilentiary-Mango1972] l. 506–, [Wikipedia-HS] |
| Model volume of the building | 145020 m³ (Sü Gül), 255800 m³ (Weitze) | estimated, **they disagree** | [SuGul2019JASA] p. 2706, [Weitze2002] |
| T30 at 250–500 Hz (2000 survey) | 10.6–10.8 s | measured | [SuGul2015Thesis] p. 203 |
| T30 at 4000 Hz (2000 survey) | 4.9–5.2 s | measured | [SuGul2015Thesis] p. 203 |

---

## 1. Geometry

### 1.1 Main dimensions

| Quantity | Value | Label | Citation | Notes |
|---|---|---|---|---|
| Interior length × width (excl. narthex and apse) | 73.50 m × 69.50 m | measured (modern survey; Sü Gül quotes it from the architectural literature, original survey not identified) | [SuGul2019JASA] p. 2704 | The paper's Table I model has V = 145020 m³ and surface S = 38579 m² (p. 2706). |
| Dome diameter | 31.25 m (one axis) × 32.80 m (other) | measured, as above | [SuGul2019JASA] p. 2704 | Elliptical because of the repairs. |
| Dome diameter, alternate | "a diameter of 32 m" | secondary, rounded | [Plachy2016] p. 2260 | Now checked at the source. **[Plachy2016] does not contain 31.24 m or 30.86 m**; those two figures appear only in [Wikipedia-HS], which cites [Plachy2016] for them. They are unverified and not supported by that source. |
| Dome diameter, alternate | "a maximum diameter of 31.87 meters" | secondary | [PentchevaAbel2017] p. S336 (fn. 4 cites Müller-Wiener 1977, Taylor 1996, Kato et al. 1992) | Close to the larger Sü Gül axis (32.80 m). |
| Crown height above floor | 55 m | measured (as above) | [SuGul2019JASA] p. 2704 | |
| Crown height, alternate | 55.6 m | secondary | [Wikipedia-HS]; also [Plachy2016] p. 2260 ("extends up to 55.6 meters") | A 0.6 m difference from Sü Gül; the datum is not stated by either source. |
| Crown height, alternate | "It rises 56.60 meters above the floor" | secondary | [PentchevaAbel2017] p. S336 | 1.6 m above Sü Gül's 55 m. The sentence says "this space", so it may mean the whole nave height under the dome. The datum is not stated. |
| DTU parametric model (museum / mosque state) | dome diameter ≈ 31.2 m; crown ≈ 54.8 m; interior ≈ 74.7 m × 68.2 m | estimated [I] | [DTU-ODEON-Model] (`.Par` constants R=16.3, H=42.8, H1=23.6, L1=39, W=35.6 in drawing units; the script's own `Unit 0.95737` line gives metres per drawing unit) | My reading of a script whose axes and origin I could not fully resolve. It agrees with Sü Gül within 2%, which is the only reason I include it. |

### 1.2 Structure (what a simulator must model)

All structural statements below are from [Procopius-Dewing] I.1 and [PaulSilentiary-Mango1972], i.e. 6th-century literary sources (label: **reconstructed**, not measured), unless another source is named.

| Element | Evidence | Citation |
|---|---|---|
| Four great arches, with a four-cornered plan between them; stonework between the arches forms four triangles (pendentives); a circular structure rests on them and the spherical dome rests on that circle | Procopius I.1.43–45 | [Procopius-Dewing] |
| Dome pierced at its base by **40 arched windows** | Paul l. 506–: "at the base of the half-sphere are fashioned forty arched windows" | [PaulSilentiary-Mango1972] |
| Dome carries a cross inside a circle in mosaic at the summit | Paul l. 506 | [PaulSilentiary-Mango1972] |
| East and west: no wall beneath the great arches ("all is air"); semidomes carry the thrust | Paul l. 532 | [PaulSilentiary-Mango1972] |
| North and south: a great wall (tympanum) under each side arch, lit by **eight windows** each in Paul's time; **twelve** each now (the translator notes the tympana were altered later) | Paul l. 532–, n. 15 | [PaulSilentiary-Mango1972] |
| Under each side tympanum: six green (Thessalian) columns carrying the women's gallery, resting on four large piers' columns on the ground floor | Paul l. 532–540 and nn. 15a, 16 | [PaulSilentiary-Mango1972] |
| East: a **triple** arrangement of half-circles ("exedrae"), the central one being the apse with the synthronon, the two flanking ones columnar conches "extending westward like bent arms" | Paul l. 352–370 and nn. 3–6 | [PaulSilentiary-Mango1972] |
| West: great central portal divided into three; a narthex "as long as the church is broad"; **seven** doors into the narthex (one at the south end, one at the north end, the rest in the west wall) | Paul l. 417–442 | [PaulSilentiary-Mango1972] |
| West of the narthex: an atrium (court) with four aisles and a central fountain | Paul l. 590 | [PaulSilentiary-Mango1972] |
| Side aisles on the north and south, double-storeyed; upper storey is the women's gallery (*gynaikonitis*); the gallery above the narthex "is not like the other two" | Paul l. 580–589; Procopius I.1.55–58 | [PaulSilentiary-Mango1972], [Procopius-Dewing] |
| Interior surfaces: ceiling "overlaid with pure gold"; the roof "compacted of gilded tesserae" | Procopius I.1.54; Paul l. 668 | [Procopius-Dewing], [PaulSilentiary-Mango1972] |
| Sanctuary fenced with silver; **six pairs of columns** sheathed in silver; discs engraved with figures | Paul l. 682– | [PaulSilentiary-Mango1972] |
| Countless hanging lamps on chains lighting aisles, centre, east, west and the summit | Paul l. 884 | [PaulSilentiary-Mango1972] |

**Not found in any source I could open (gaps):** window sizes (width, height) for any window group; the exact number of windows in the semidomes, apse, aisles, galleries and narthex; aisle widths and gallery floor height; narthex depth; the exedra radii and heights. [VanNice1965] is the survey that contains them, but I did not extract numbers from it.

### 1.3 Building history that matters for the model

| Event | Date | Detail | Label | Citation |
|---|---|---|---|---|
| First church finished | 537 | Dedication | reconstructed (secondary) | [Wikipedia-HS] |
| Collapse of the dome | 558 | Earthquake; eastern arch and part of the dome fell | reconstructed | [PaulSilentiary-Mango1972] l. 186–198 (via the excerpt) |
| Rebuilding and second consecration | 562 (24 December) | By Isidore the Younger; the new dome was **higher** than the first; Paul's poem recited early 563 | reconstructed | [PaulSilentiary-Mango1972]; [Wikipedia-HS] for the architect and the 6.25 m rise (that figure is `[UNVERIFIED]`: Wikipedia's own source is not one I could open) |
| First dome was lower | — | The Academia abstract implies a lower first dome; its numeric claims are auto-generated and not used | `[UNVERIFIED]` | [FirstDome2009] |
| Repairs after the earthquakes of 989 and 1346 | 989, 1346 | Dates are from Wikipedia only | `[UNVERIFIED]` | [Wikipedia-HS] |

**Floor history conflict.** Sü Gül says the floor was crushed in 1346 and re-laid; a different reading (also secondary) says the marble was re-laid after 558. Both give a marble floor, so the acoustic assumption is the same either way; the conflict only matters for floor level. `[UNVERIFIED]`

### 1.4 Plans, sections, 3D models and point clouds

| Resource | What it is | License | Notes |
|---|---|---|---|
| [VanNice1965] (Harvard viewer) | The standard measured architectural survey | Viewer terms; copyright of plates `[UNVERIFIED]` | Best source for extracting coordinates. |
| [Commons-GroundPlan] | Ground plan, scale 1:140, SVG | CC BY-SA 4.0 | Vector file; can be measured against the 1:140 scale. I have **not** done this. |
| [Commons-Section1908] | Longitudinal section drawing, dated 1908 | Public domain | Accuracy not checked. |
| [Sketchfab-CCBY] | Three downloadable hobbyist models (CC BY) | CC BY 4.0 (each) | Accuracy `[UNVERIFIED]`; current building with minarets (one without). |
| [DTU-ODEON-Model] | Parametric ODEON model (museum/mosque state) | **Geometry: no license stated**; the recordings are CC BY-NC-SA 4.0 | Do not copy into an MIT repository. |
| Laser-scan point clouds | Only subterranean structures found: a 2020 terrestrial laser scan of the underground network (about 936 m of units) | Not checked | Not useful for the nave. `[UNVERIFIED]` (title and abstract only, seen via Crossref: Diker & Esmer 2021, DOI 10.1515/pdtc-2021-0014) |
| Public BIM / point-cloud of the interior | **None found** | — | A 2024 Turkish "digital twin" press item exists, but I found no downloadable data. `[UNVERIFIED]` |

---

## 2. Materials

### 2.1 What the 6th-century interior was made of

All below is **reconstructed** from [PaulSilentiary-Mango1972] and [Procopius-Dewing] (anchors and lines as in §1.2): marble floor and wall revetment (the green marble "river" bands are in [Majeska1978]); stone piers and columns with carved capitals; gold-glass tesserae on the vaults and dome; glass windows; silver sheathing on the sanctuary screen and columns; hanging lamps; wooden doors; textile hangings (not described in the excerpts I read, `[UNVERIFIED]`).

**What is later and must not be in the 6th-century model:** carpets, mihrab, minbar, imperial loge, calligraphic medallions, plaster over mosaics, scaffolding, the 2014 gypsum-board barrier wall [SuGul2015Thesis] pp. 202–203.

### 2.2 Source tables and what they actually are

- [SuGul2019Acoustics] Table 1 is the material set of the **Süleymaniye Mosque** ray-tracing model (ODEON v14), tuned to field data there. It is the only compact published table with six octave bands plus scattering, so I use it as a **proxy** for Hagia Sophia (estimated [I]). Page number [page unverified].
- [ODEON-Li8] gives the generic textbook values (Harris 1991, Bobran 1973, Kristensen 1984, Beranek & Hidaka 1998). The library lists 63–8000 Hz; I extract 125–4000 Hz.
- [Autio2021] Table A1 (p. 23) gives textile and wood values with scattering. The church there is a Swedish medieval church; it is a proxy for textiles only.
- **No published absorption coefficient for gold-glass tesserae, for 6th-century lime-pozzolan mortar, or for silver sheathing was found.** `[UNVERIFIED]`
- The only fully Hagia-Sophia-specific tuned values (two bands only): upper structure (stone cladding, plaster and mosaic) **0.094 at 1 kHz and 0.080 at 250 Hz** [SuGul2019JASA] p. 2708; re-tuned to **0.094 at 1 kHz and 0.075 at 250 Hz**, marble floor **0.01** (medium and low frequency) [SuGul2021JASA] p. 325 (all estimated, tuned to museum-state field data). Mean absorption of all surfaces at 1 kHz: **0.08 with the marble floor, 0.12 with the carpeted floor** [SuGul2021JASA] p. 323 (estimated). Carpet: 0.38 at 1 kHz and 0.12 at 250 Hz, taken from the CAHRISMA mosque data [SuGul2021JASA] p. 325.
- Weitze et al. conclude that the church, museum and mosque states differ little acoustically except for carpeting [SuGul2021JASA] p. 325 (citing [Weitze2002]).

### 2.3 Ready-to-use table, 6th-century church (octave-band absorption α, 125–4000 Hz, and scattering s)

| Material in the model | 125 | 250 | 500 | 1000 | 2000 | 4000 | s | Source and label |
|---|---|---|---|---|---|---|---|---|
| **Marble floor and wall revetment** | 0.01 | 0.01 | 0.01 | 0.01 | 0.02 | 0.02 | 0.05 | [SuGul2019Acoustics] Table 1 "Marble slabs" = [ODEON-Li8] #2001; calibrated 0.01 at mid/low bands in [SuGul2021JASA] p. 325. **estimated** |
| **Ornamented stone piers, columns, capitals, arches** | 0.05 | 0.05 | 0.06 | 0.09 | 0.11 | 0.11 | 0.20 | [SuGul2019Acoustics] Table 1. **estimated** (Süleymaniye-tuned proxy) |
| **Mosaic and plastered vault and dome surfaces, default** | 0.13 | 0.09 | 0.07 | 0.05 | 0.03 | 0.04 | 0.10 | [SuGul2019Acoustics] Table 1 "Current plasters on brick". **estimated**; used here as the hard-surface proxy for gold tesserae [I]. Alternative: painted plaster 0.02 flat ([ODEON-Li8] #4002). |
| Absorptive upper bound for the same surfaces | 0.10 | 0.17 | 0.23 | 0.29 | 0.32 | 0.32 | 0.10 | [SuGul2019Acoustics] Table 1 "Historical plasters tested in 30% humidity" (its ref. [49]). **estimated**. Use only if the tuned T30 is too long. |
| Glass windows | 0.18 | 0.06 | 0.04 | 0.03 | 0.02 | 0.02 | 0.05 | [SuGul2019Acoustics] Table 1 "Large pane of glass" = [ODEON-Li8] #10005. **estimated**. The real window glazing in 562 is `[UNVERIFIED]`. |
| Wooden doors, furniture | 0.10 | 0.07 | 0.05 | 0.04 | 0.04 | 0.04 | 0.10 | [SuGul2019Acoustics] Table 1. **estimated**. Alternative: [ODEON-Li8] #10007: 0.14 / 0.10 / 0.06 / 0.08 / 0.10 / 0.10. |
| Silver-sheathed screen and columns (proxy) | 0.12 | 0.08 | 0.02 | 0.01 | 0.01 | 0.01 | 0.50 | [SuGul2019Acoustics] Table 1 "Copper decorative elements" as a metal proxy. **estimated** [I]; no silver data found. |
| Silk hangings, if modelled | 0.05 | 0.06 | 0.39 | 0.63 | 0.70 | 0.73 | 0.01 | [Autio2021] Table A1 (p. 23) "Thin silk textile, freely suspended". **estimated**; whether, where and how much is `[UNVERIFIED]`. |
| Bare brick (unrendered) | 0.03 | 0.03 | 0.03 | 0.04 | 0.05 | 0.07 | — | [ODEON-Li8] #1002 (Harris 1991). **estimated** |
| Standing congregation (dense) | 0.62 | 0.72 | 0.80 | 0.83 | 0.84 | 0.85 | — | [ODEON-Li8] #11008 (Beranek & Hidaka 1998), same as [Autio2021] "People". **estimated**; applies per area of floor occupied; crowd size and area are `[UNVERIFIED]`. Alternative: #11001 0.60 / 0.74 / 0.88 / 0.96 / 0.93 / 0.85. |
| *Ottoman carpet (validation only, not 6th c.)* | 0.02 | 0.12 | 0.25 | 0.38 | 0.55 | 0.58 | 0.10 | [SuGul2019Acoustics] Table 1 "Current carpet" (its ref. [3] = CAHRISMA). **estimated** |

Notes:
- Scattering values are those of the cited tables. For the mosaic default I used 0.10 as in the table row; it could plausibly be higher, since tesserae are tilted `[I]`.
- Air absorption is not in these tables. It matters at 4000 Hz and above (T30 at 8000 Hz is about 2.7 s). The standard that should supply it (ISO 9613-1) was **not consulted** `[UNVERIFIED]`.

### 2.4 Sanity arithmetic (mine, [I])

Using [SuGul2019JASA] Table I (V = 145020 m³, S = 38579 m²):
- mean α = 0.08 → Sabine T = 0.161·V/(S·α) = 7.57 s; Eyring T = 7.26 s.
- mean α = 0.094 → Sabine 6.44 s; Eyring 6.13 s.
- The measured 1 kHz T30 is 8.2–9.9 s (§3). To reach 9.8 s with these V and S one needs mean α ≈ 0.062.
- **So statistical formulas under-predict the measured T30 by 1–3 s**: the field is non-diffuse and coupled (multi-slope decay, [SuGul2019JASA]). Tune the ray tracer to the measured T30, not to Sabine or Eyring.

---

## 3. Measured acoustics

### 3.1 What exists and what is downloadable

| Study | What it publishes | Data available | License |
|---|---|---|---|
| [Weitze2002] (CAHRISMA, DTU) | ODEON simulations of church, mosque and museum states; T30 only as Fig. 11 and in the text; V = 255800 m³ and 5937 surfaces (Table 1) | PDF only; **no coefficient table, no IRs** | Not stated |
| ODEON/DTU page for the model ([DTU-ODEON-Model]) | Parametric model, material files and anechoic Alleluia recordings | Downloadable (about 123 MB zip) | Recordings CC BY-NC-SA 4.0; geometry unstated |
| [SuGul2015Thesis] | Table 5.2 (pp. 123–124): INR and T30 in 8 octave bands for 11 source-receiver pairs, 3 excitations. Fig. 6.19 (p. 203): band averages of DTU-2000, UNIFE-2000 and ODTÜ-2014 | Numbers in print; no IRs found | Not stated (`[UNVERIFIED]`) |
| [SuGul2019JASA], [SuGul2021JASA], [SuGul2019Acoustics] | DEM and ray-tracing models, coupling analysis, calibration tables (Table I, III, II) | Numbers in print; no models or IRs found | © ASA; MDPI is CC BY 4.0 |
| [PentchevaAbel2017] and [IconsOfSound] | Balloon-pop IRs under the dome (2010), tetrahedral measurements along ambo to apse and in the narthex | **No IR download link found** on the pages I read. The paper is now open (PDF saved in `src/`) | [PentchevaAbel2017] is CC BY-NC 4.0 (p. S336), non-commercial only |
| [LopezLezcano2013] | The live-auralization system (Bing Concert Hall) | Describes software only | n/a |

### 3.2 T30 targets (measured) for validating the simulator

Octave-band T30 in seconds, building in its museum state (empty, marble floor, no carpets). Values are **measured**.

| Band (Hz) | 125 | 250 | 500 | 1000 | 2000 | 4000 | Source |
|---|---|---|---|---|---|---|---|
| DTU-2000 | 9.8 | 10.6 | 10.7 | 9.8 | 7.6 | 5.2 | [SuGul2015Thesis] Fig. 6.19, p. 203 |
| UNIFE-2000 | 10.2 | 10.8 | 10.7 | 9.9 | 7.7 | 4.9 | same |
| ODTÜ-2014 (scaffolding present) | 8.4 | 9.9 | 9.7 | 8.2 | 6.3 | 4.1 | same; see the 2014 caveat below |
| ODTÜ-2014, my mean of the e-sweep rows of Table 5.2, excluding the entries marked ** (echo / flutter) | 8.72 | 9.80 | 9.61 | 8.18 | 6.31 | 4.48 | computed [I] from [SuGul2015Thesis] Table 5.2, pp. 123–124 |
| Spread (min–max) across the 11 receivers, same table | 8.19–8.97 | 8.99–10.0 | 9.07–10.1 | 7.71–8.85 | 5.89–6.52 | 3.91–4.77 | computed [I] |

Additional measured or simulated points:
- Table 5.2, e-sweep means at 63 Hz and 8000 Hz (computed [I]): 8.14 s and 2.72 s.
- Weitze et al.: empty-church T30 reaches **11.2 s at 250 Hz** (text; the curve is in Fig. 11) [Weitze2002] (estimated, ODEON simulation).
- Pentcheva & Abel write: "It reaches a peak of 12 seconds at frequencies in the range 250–500 Hz, and it reduces to 10 and 8 seconds respectively for frequencies of 1 and 2 kHz." [PentchevaAbel2017] p. S337. **Now verified at the source** (the earlier search excerpt was correct). The footnote for this sentence cites Woszczyk (in Pentcheva, ed., *Aural Architecture in Byzantium*, 2017, pp. 176–197), so these are not the Stanford team's own measurements. The same page says the reverberation "remains uniform ... from 200 Hz–2,000 Hz (Fig. 2)". Later, describing a December 2010 balloon-pop IR recorded about 30 m from the balloon, they say "it takes almost 12 seconds for the impulse response to decay from a comfortable listening level to the threshold of human audibility (approximately 60dB below conversation level)" (p. S346). That is a descriptive figure, not an octave-band T30. The S337 figures exceed the 2000-survey values by about 1.2 s at 250–500 Hz and 0.4 s at 2 kHz.
- Sü Gül's summary: low and mid frequency T30 averages are "around 9 s" and high-frequency averages are "around 5 s" [SuGul2019Acoustics] (section 5.1, page unverified).
- Sü Gül 2021 Table II gives single-slope decay times (field / ray tracing / DEM) of 7.90 / 7.90 / 8.01 s at 1 kHz and 9.60 / 9.90 / 9.80 s at 250 Hz for source S1 and receiver P171 [SuGul2021JASA] p. 325.

**Caveat on the 2014 data.** Sü Gül states that the 2014 values are 1 to 2 s lower than the 2000 values because of scaffolding and a gypsum-board barrier wall along one aisle, which probably acted as a low-frequency membrane absorber below 250 Hz [SuGul2015Thesis] pp. 202–203. Use the 2000 values as the primary targets.

**Decay shape.** Both the field data and the models show double and triple slopes, driven by source–receiver position and by coupling to sub-spaces [SuGul2019JASA], [SuGul2021JASA]. A single-slope T30 target is therefore only valid for receivers in the main volume. In the 2021 study the multi-slope cases weaken in the mosque (carpeted) state.

**Other measured quantities.** The thesis and the 2019 Acoustics paper also give C80 and INR per band (Fig. 11 in [SuGul2019Acoustics]; Table 5.2 for INR). I did not extract C80 values.

**IR timing landmarks (measured).** Direct sound at about 10 ms; first reflection from the main dome near 300 ms; source at the ambo, listener under the dome edge [IconsOfSound].

---

### 3.3 Stanford / Cappella Romana "Lost Voices" methodology

How the Stanford Icons of Sound team and Cappella Romana captured, processed and used Hagia Sophia IRs, for the Bing live auralizations and the 2019 album, is covered in a separate file: [lost-voices-methodology.md](lost-voices-methodology.md). It includes:
- a "Reuse and licensing" section;
- a section on tuning and intervals with Lingas and Boyer.

New sources for that file are in SOURCES.md section F.

## 4. Liturgical positions

### 4.1 How to read this section

- **Origin and axes:** origin = centre of the dome on the floor; +x toward the apse (the church's liturgical east); +y to the left of someone facing east (north); metres. [I]
- **Evidence period:** Paul and Procopius are 6th century (sources for the Justinianic church). [Taft1980] describes the rite around the early 8th century and [Dimitriadou2013] the 10th century. Where I rely on those, I say so. **The Great Church rite is not documented for 562 in the sources I opened.**
- Positions marked **reconstructed** come from [Majeska1978] (floor evidence plus Paul) and are the only ones with a number in a source. All other coordinates are my estimates [I] from the stated dimensions, with the derivation given.

### 4.2 Positions

| Element | x (m) | y (m) | Evidence | Label |
|---|---|---|---|---|
| **Ambo–solea, west end** | **+7.0** | 0 | "approximately 7.0 m. east of the center of the building as marked by the pinnacle of the dome" [Majeska1978] p. 308; Paul places the ambo "in the center of the church, but a bit to the east" (via Majeska p. 308, citing Paul, Friedländer ed. lines 50–51 of the ambo description) | reconstructed |
| Solea width | — | 2.40 wide | [Majeska1978] p. 308 | reconstructed |
| Solea path, ambo to chancel barrier | +7.0 to ≈ +22.8 | 0 | "15.80 m. from the chancel barrier" [Majeska1978] p. 308 → 7.0 + 15.8 = 22.8 [I] | reconstructed |
| **Chancel barrier** (west face; three-sided) | ≈ +22.8 (west face) to ≈ +31.2 (east ends of the sides) | west face ±7.85 | West side about 15.70 m, north and south sides 8.40 m each, total 32.50 m [Majeska1978] p. 305 [page unverified]; extents computed by me [I] | reconstructed |
| Bema (altar zone) | east of the barrier, in the eastern arch zone | — | Paul l. 362–370, n. 3: "the rectangular space of the bema directly in front of the apse" [PaulSilentiary-Mango1972]; numeric extent not found | reconstructed (no coordinates) |
| **Synthronon, patriarch and clergy** | east of the bema, in the apse; x > ≈ +37 if the dome is centred in the 73.5 m length | 0 | Paul l. 362–: priestly seats and steps in ever-widening circles up to silver stalls [PaulSilentiary-Mango1972]; apse depth and radius not found; 37 = 73.5/2 [I] | reconstructed (position only) |
| **Singers in the 6th century** | in the two flanking east conches (exedrae): roughly x +17 to +30, y ±6 to ±15 | ±(6–15) | Paul l. 362–370: the conches "extend westward like bent arms stretched out to embrace within these mansions the band of singers"; Majeska p. 304 repeats this as "the eastern exedrae" [PaulSilentiary-Mango1972], [Majeska1978] | reconstructed (zone); the coordinates are [I] and **low confidence**: x starts at the east great arch (≈ half the 31.25–32.80 m dome width) and the y band is a guess. A plan measurement is needed. |
| Psalmists in the 8th century | chamber beneath the ambo, ≈ (+7 to +13, 0) | 0 | [Taft1980] p. 50 (they intone the introit psalm refrain "in their chamber beneath the ambo"), p. 53 (they leave it and line both sides of the solea for the Great Entrance) | reconstructed; later period |
| Narthex psalmody | inner narthex, across the whole width of the nave, west of the nave wall | x ≈ −37 to −45 [I] | Paul l. 425–437: psalms sung "with alternate voice by the sacred ministers" through the night in the narthex [PaulSilentiary-Mango1972]; narthex depth not found; −37 = −73.5/2 [I] | reconstructed (zone) |
| Patriarch at the introit | in the narthex before the central "royal doors" | x ≈ −37 [I] | [Taft1980] p. 50: he sits "in the narthex before the royal doors" and says the introit prayer there; the emperor and clergy use the three central doors, the people the other six | reconstructed; 8th c. |
| **Emperor's enclosure (metatorion)** | south aisle; in the south-east part of the nave in the 10th century. Zone [I]: x +8 to +30, y −16 to −35 | −16 to −35 | Paul l. 580–585: a walled space in the south aisle for the emperor "on solemn festivals", where he sits on his throne and hears the readings [PaulSilentiary-Mango1972]; Dimitriadou fn. 32: at least two metatoria, one near the Beautiful Gate and one in the south-east part of the nave [Dimitriadou2013]. The y range runs from the south great arch line (≈ −16) to the outer wall (−34.75 if the dome is centred across the 69.5 m width) [I] | reconstructed (zone); numbers [I] |
| Emperor's standing place at the omphalion | just outside the chancel barrier, on the axis: x ≈ +20 to +22.8, y ≈ 0 [I] | 0 | "a round plaque made of porphyry stone set in the floor in close proximity to the chancel barrier" [Dimitriadou2013] fn. 51; a porphyry strip sits on the axis within 0.27 m of the barrier's west line [Majeska1978] p. 305 [page unverified] | reconstructed; 10th c. |
| Women's galleries | first-floor aisles north and south over the side aisles, and over the narthex | gallery floor height: not found (DTU model constant FFH = 14 drawing units ≈ 13.4 m is **my reading** of a script, `[UNVERIFIED]`) | Paul l. 532–540 and 586–589; Procopius I.1.55–58 [PaulSilentiary-Mango1972], [Procopius-Dewing] | reconstructed (zone) |
| Deacon on the ambo | (+7 to +13, 0), elevated | 0 | [Taft1980] pp. 52–53 | reconstructed; 8th c. |
| Great Entrance procession | from the skeuophylakion at the NE corner outside the church, in at the north door "just across from the ambo", then along the solea to the holy doors | enters near y ≈ +35 [I] at x ≈ +7 | [Taft1980] pp. 49, 53 | reconstructed; 8th c. |
| Congregation | nave floor and aisles | — | [Taft1980] p. 50: the people enter through the six side doors | reconstructed |
| Green marble floor bands ("rivers") | the fourth ("eastern") river's break lies 13.20 m from the barrier's west line, extending 2.60 m west, and marks the ambo-solea end [Majeska1978] p. 308 | — | Majeska reads the bands as markings for furniture; useful as visual markers in a render | reconstructed |
| Holy Well | location not in my sources; Dimitriadou fn. 59 points to Antoniades 1907–09 pp. 169–185 | — | not opened | `[UNVERIFIED]` |

**What the measurement studies used.** The Icons of Sound team measured from the ambo and along a line from the ambo to the apse, "similar to where choristers, soloists, deacons, and priests would be during a service", with listeners in the nave and narthex [IconsOfSound]. That is consistent with the ambo and apse axis in the table, and it supports placing the main source around (+7, 0, 1.5).

**Source and receiver heights.** Sü Gül uses a receiver plane at 1.20 m above ground, with further levels L2 = 4.20 m and so on [SuGul2021JASA] p. 324. The DTU script places sources at 1.5 m (units unresolved) [DTU-ODEON-Model]. Use 1.2–1.5 m for standing singers' mouths and ears `[I]`.

---

## 5. Simulator quick-start

Parameters, each traceable to the sections above. Use them as a starting point, then tune to §3.2.

**Geometry**
1. Interior 73.50 × 69.50 m, dome 31.25 × 32.80 m, crown 55 m: §1.1, [SuGul2019JASA] p. 2704.
2. 40 dome-base windows; 8 windows per side tympanum (6th c.): §1.2, [PaulSilentiary-Mango1972].
3. Target enclosed volume: the model volumes disagree (§6). Build from the plan and let the geometry decide, then check the T30 targets in §3.2.
4. Narthex width = nave width; depth unknown (§1.2 gaps).

**Materials** (6 bands, 125 / 250 / 500 / 1000 / 2000 / 4000 Hz): use the table in §2.3, defaults in bold. Start from marble floor and walls, stone piers, the plaster-on-brick proxy for mosaic surfaces, and glass for windows. Add silver and wood proxies for the sanctuary and doors.

**Tuning targets**: §3.2, DTU-2000 and UNIFE-2000 rows, within about ±0.5 s per band. They are 9.8–10.8 s from 125 to 1000 Hz, falling to 7.6–7.7 s at 2000 Hz and 4.9–5.2 s at 4000 Hz. An unoccupied building is assumed.

**Sources**
- Main chant source: ambo at (+7.0, 0, 1.5) m (§4.2; 8th c. psalmists' place, and the main Icons of Sound source).
- 6th-century singers: left and right east conches (+17 to +30, ±6 to ±15, 1.5) m, low confidence.
- Narthex psalmody: (−40, 0, 1.5) m, low confidence.
- Clergy: bema and apse; patriarch at the top tier of the synthronon.
- Emperor: south aisle zone (§4.2).

**Receivers**: 1.20 m height on a grid in the nave, aisles, galleries (height unknown) and narthex, as in [SuGul2021JASA].

**Engine features that matter**: multi-slope (coupled-volume) decay and scattering (use the s column); air absorption above 2000 Hz; do not use Sabine for tuning (§2.4); optional crowd absorption.

**Licensing reminders**: reuse the Autio and Sü Gül (MDPI) tables with attribution; they are CC BY 4.0. The ODEON model geometry and the anechoic recordings are not MIT-compatible (§1.4, [DTU-ODEON-Model]). The Wikimedia SVG plan is CC BY-SA, so a derived dataset would be share-alike.

---

## 6. Discrepancies and gaps

**Discrepancies (unresolved)**
1. Model volume: 255800 m³ ([Weitze2002] Table 1), 145020 m³ ([SuGul2019JASA] Table I, p. 2706), about 150000 m³ (the 2019 Acoustics paper, `[page unverified]`), about 200000 m³ (the thesis, `[page unverified]`). The 2019 JASA figure covers a simplified multi-domain model of the main space; the others may include more of the sub-spaces. I could not reconcile them.
2. Dome diameter: 31.25 × 32.80 m ([SuGul2019JASA]) vs 31.24 and 30.86 m ([Wikipedia-HS] citing [Plachy2016]). **Checked: [Plachy2016] p. 2260 gives only "a diameter of 32 m"**, so Wikipedia's two figures are not supported by the source it cites. [PentchevaAbel2017] p. S336 gives "a maximum diameter of 31.87 meters". A 32 m rounded value is consistent with all of these.
3. Crown height: 55 m ([SuGul2019JASA]) vs 55.6 m ([Wikipedia-HS], [Plachy2016] p. 2260) vs 56.60 m above the floor ([PentchevaAbel2017] p. S336; now checked, replacing the earlier "almost 57 m" from a search excerpt). Different datums are likely.
4. T30: [PentchevaAbel2017] p. S337 (12 s at 250–500 Hz, citing Woszczyk) vs 10.6–10.8 s in the DTU and UNIFE 2000 surveys. Volume: [PentchevaAbel2017] p. S337 gives 255,800 m³, the same figure as [Weitze2002], which it cites.
5. The 2014 band means in Fig. 6.19 (8.4 at 125 Hz, 4.1 at 4000 Hz) differ from my e-sweep means of Table 5.2 (8.72 and 4.48). I do not know how Fig. 6.19 was averaged.
6. Floor re-laying date (558 vs 1346): see §1.3.

**Gaps (not found or not extracted)**
- Window sizes and counts other than the dome (40), the side tympana (8 per side in 562, 12 now), the narthex doors (7 per Paul) and the narthex-to-nave portals (3).
- Narthex depth, aisle widths, gallery floor height, exedra radii, apse depth.
- Coordinates for the exedrae, apse and metatorion: needs a measurement from the Van Nice plate or the 1:140 SVG.
- Any 6th-century material absorption data (tesserae, mortar, silver).
- Downloadable IRs from the 2010 balloon-pop measurements or the CAHRISMA 2000 survey.
- Mathews, Mainstone, Xydis, Fobelli and the full Paul translation.

**Items outside this brief that were not examined**: per-source directivity of the chant voices; occupancy numbers for 562.
