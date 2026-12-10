# Lost Voices of Hagia Sophia (Cappella Romana, 2019) and the Stanford "Icons of Sound" project: how it was done

Compiled 2026-12-10 (CT). Companion to `research.md`; citations are in `SOURCES.md` (section F).

**Labels.** "measured" and "reported" mean the source states it. `[I]` marks my own inference or arithmetic. `[UNVERIFIED]` marks a claim I could not check at the source.
**Page numbers.** "p. S341" is the printed page of [PentchevaAbel2017]. For other papers I give the printed page where one is visible, otherwise the PDF page.

---

## 0. Findings in brief

1. **Impulse responses (IRs).** The first IRs came from balloon pops that Pentcheva recorded in Hagia Sophia in May and December 2010. The pops were converted to IRs with Abel et al.'s estimation method, then extended below the noise floor. In 2015 Turgut Erçetin made spatial measurements with sine sweeps into a 4-capsule tetrahedral microphone. Those gave directional IRs for positions around the ambo and along a line from the ambo to the apse.
2. **Live auralization.** Singers wore close headset or forehead microphones (Countryman B2D). Real-time convolution (jconvolver, Ardour2, JACK, SuperCollider, Ambisonics, all open-source) drove 24 loudspeakers at Bing in 2013. Feedback was held down with many loudspeakers, statistically independent IRs, and directional close mics.
3. **Album.** It was recorded on the CCRMA Stage (Stanford), not at Bing. The live auralization over loudspeakers was kept quiet, only loud enough for the singers to react to. The Hagia Sophia acoustics were re-applied in post-production with directional IRs. Formats are stereo, 5.1.4 surround and Dolby Atmos on Blu-ray.
4. **Reverberation figures.** Stanford reports "roughly 11" or "almost 12" seconds of decay for the recovered December 2010 IR. Pentcheva & Abel also quote a peak of 12 s at 250–500 Hz, 10 s at 1 kHz and 8 s at 2 kHz, citing Woszczyk. The measured T30 targets in research.md §3.2 are lower: about 10.6–10.8 s at 250–500 Hz.
5. **Public data.** I found no downloadable Stanford Hagia Sophia IRs, auralization code, or free editions of the chant.
6. **Tuning.** No source I read states which tuning *Lost Voices* used. Lingas and Boyer both reject the idea that the chromatic and "soft" intervals are an Ottoman corruption, and both see Greek sacred and Ottoman secular music as overlapping.

---

## 1. Capturing impulse responses

### 1.1 Balloon pops, 2010
- **Who and when.** "Icons of Sound's first acoustic measurements were based on balloon pops … recorded by Bissera Pentcheva in May and December 2010 in Hagia Sophia" [PentchevaAbel2017] p. S341.
- **7 May 2010.** "the balloon was held in the nave in the space under the southern periphery of the dome. Pentcheva stood six meters away next to the opus sectile mosaic. She had two omnidirectional microphones clipped on her hair right above her ears" (p. S341 fn. 18).
- **7 December 2010.** "the balloon was set on a tripod under the dome, slightly to the south. Pentcheva recorded two pops; in both cases, she stood at the back of the nave, in the northwestern exedra next to the onyx vase" (p. S341 fn. 18).
- **CCRMA project page.** It lists four balloon-pop recordings under the dome (5 and 6 May 2010, and 9 December 2010) [IconsOfSound]. The dates differ slightly from the paper's 7 May and 7 December. `[discrepancy, unresolved]`
- **Equipment.** "only a handheld recorder, a set of omnidirectional microphones that can easily be worn on the body … and a balloon" (p. S341). Recorder make and model are not given.
- **Permission.** Access was hard to get: "extended negotiations with the local museum authorities" [AbelWerner2017] p. 207. The paper gives no details of the permission.

### 1.2 Spatial measurements, 2014–15
- "In 2014–15 Turgut Ercetin recorded the acoustics of Hagia Sophia using sine sweeps driving loudspeakers as well as balloon pops. He used a pair of omnidirectional microphones and one A-format microphone" [PentchevaAbel2017] pp. S342–S343.
- For the album, "These measurements were taken using a spatial microphone array having four directional elements in a tetrahedral configuration and using logarithmically swept sinusoids … made by Turgut Erçetin in 2015." The paths ran "between the location of a privileged listener and points around the ambo and along a line from the ambo to the apse" [CanfieldDafilou2021] pp. 49–50; album booklet pp. 26–27.
- Direction-of-arrival analysis of these spatial IRs produced the plan and elevation maps in the booklet (p. 27) and dissertation (Fig. 3.3).
- The dissertation also says "Stanford made measurements in Hagia Sophia in 2011 and 2015" (p. 51). I found no other description of a 2011 campaign. `[UNVERIFIED]`

---

## 2. Processing the impulse responses

1. **Balloon pop → IR.** A balloon pop is an "N-wave", and its spectrum has nulls. Rather than inverse-filtering the recording, the method synthesizes a new IR. It estimates normalized echo density (NED) and octave- or frequency-band energies in running windows over the pop, then builds an echo sequence with that density and those band energies [AbelEtAl2010] abstract.
   - The method was validated in Stanford Memorial Church. A dry singer was convolved with an IR estimated from balloon pops, and the result was compared with the real room-mic recording. They were "very similar in the mid-frequencies and above"; the low frequencies differed because of heating-system noise [AbelWerner2017] pp. 207–208.
2. **Extending the IR below the noise floor.** Two methods are published. Both estimate frequency-dependent decay rates, levels and noise floors, then extrapolate the decay toward silence. One crossfades the bands into a synthesized Gaussian-noise late field; the other imposes the decay rates on the original bands [BryanAbel2010] abstract.
3. **Statistically independent IRs.** Several copies of the Hagia Sophia IR are generated that are statistically independent, so that their feedback loops do not add up coherently [CanfieldDafilou2021] pp. 52–53.
4. **Compensating for the room the loudspeakers are in.** Bing has a reverberation time of about 2.5 s with its curtains deployed, so "the auralizing impulse responses were adjusted so that the resulting acoustics—the actual acoustics of the Bing combined with the virtual acoustics presented over the loudspeakers—produced a faithful rendering of Hagia Sophia" [PentchevaAbel2017] p. S349. In 2016 the team made calibration measurements in Bing and added room-compensation filters from DRC [CanfieldDafilou2021] pp. 53–54.
5. **Hybrid.** The approach is convolution-based throughout. It is hybrid only in the sense that a live room (Bing or the studio) adds its own acoustics, which are compensated for or kept low.

### 2.1 Decay figures reported by Stanford

| Figure | What it is | Source |
|---|---|---|
| "roughly 11 seconds for the impulse response to decay from a comfortable listening level to the threshold of human audibility (approximately 60 dB … below conversation level)"; listening position "about 10 meters from the balloon" | recovered December 2010 balloon-pop IR, descriptive | [AbelWerner2017] pp. 208–209 |
| "almost 12 seconds" for the same decay; listening position "about 30 m from the balloon" | same IR family, descriptive | [PentchevaAbel2017] p. S346 |
| "a peak of 12 seconds at frequencies in the range 250–500 Hz, and it reduces to 10 and 8 seconds respectively for frequencies of 1 and 2 kHz" | RT quoted from Woszczyk (2017) | [PentchevaAbel2017] p. S337 fn. 9 |
| "lingers for more than 10 seconds" | album listening guide | album booklet p. 28 |
| Measured T30, 2000 surveys: 10.6–10.8 s at 250 Hz, 10.7 s at 500 Hz, 9.8–9.9 s at 1 kHz, 7.6–7.7 s at 2 kHz | octave-band T30 | research.md §3.2 |

- **Conflict.** Pentcheva & Abel give about 30 m for the source–receiver distance, while Abel & Werner give about 10 m. `[discrepancy, unresolved]`
- **The decay phrases are not T30.** "Comfortable listening level to threshold of audibility" is not a defined decay range, so these figures cannot be compared directly with T30. The quoted 12 / 10 / 8 s comes from Woszczyk, not from Stanford's own analysis.

---

## 3. Live auralization (2011 studio, 2013 and 2016 Bing, and others)

### 3.1 2011 studio session, headphones
- March 2011, CCRMA Stage, 13 members of Cappella Romana [AbelWerner2017] p. 210 (Fig. 10.8 caption).
- Countryman B2D headset mics gave one dry track per singer. MOTU Digital Performer recorded them. The dry stereo mix was convolved in real time with stereo left and right statistically independent IRs derived from the December 2010 balloon pops. Earbud headphones gave each singer a dry/wet mix with individual balance control (pp. 209–211; [PentchevaAbel2017] pp. S346–S347).

### 3.2 2013 Bing concert, loudspeakers
- *From Constantinople to California*, 1 February 2013, "just two weeks after the hall opened" [PentchevaAbel2017] p. S348.
- **Loudspeakers.** "twenty-four full-range loudspeakers and six subwoofers. Twelve of the loudspeakers were arranged around the perimeter of the hall and twelve were hung from the ceiling, forming a 'dome' of loudspeakers" [AbelWerner2017] p. 213. The dissertation describes three rings: 10 on stands in the terraces, 10 flying above, and 4 in a higher ring [CanfieldDafilou2021] pp. 51–52.
- **Singers.** 15 performers (12 melody chanters and 3 ison chanters) with Countryman B2D mics and radio transmitters. For recording, eight DPA room mics: two on stage and six flown [PentchevaAbel2017] p. S349.
- **Processing.** Each of the 12 melody chanters' dry signals went through four statistically independent, Bing-corrected Hagia Sophia IRs, forming a "cluster" that was placed and sized with Ambisonics. Each ison chanter was mixed with the four associated melody chanters before convolution (pp. S349–S350).
- **Software.** Linux (Fedora 17 plus Planet CCRMA with an RT kernel), JACK 1.9.9 at 256×2 and 48 kHz, Ardour2, 4 instances of jconvolver ("a total of 48 16-second-long convolutions"), 3rd-order Ambisonics panners, jack-mamba, SuperCollider [LopezLezcano2013] §4; [CanfieldDafilou2021] p. 52.
- **Latency.** "The nature of the system being simulated did not require ultra low latency" [LopezLezcano2013] §4.2. No latency figure is given. `[I]` At 256×2 and 48 kHz the buffering is about 10.7 ms, before hardware and network delays.

### 3.3 2016 Bing concert
- Used the 2015 spatial (tetramic) IRs. One directional IR was synthesized per loudspeaker, with singer-to-speaker energy weighting done in SuperCollider; Ambisonics was not used. Room-compensation filters from DRC were added [CanfieldDafilou2021] pp. 53–54.
- Other virtual-acoustics concerts: San Francisco Ritz-Carlton 2014, Portland Museum of Art 2018, and Pop-Up Magazine 2019 [CanfieldDafilou2021] p. 52 fn. 3.

### 3.4 Feedback and monitoring
- **Many loudspeakers.** Each plays quietly, so each mic–loudspeaker loop is weak.
- **Statistically independent IRs.** The parallel loops do not add up coherently.
- **Directional close mics.** Hypercardioid mics were taped to the singers' foreheads and pointed down at the mouth, so the loudspeaker sound from the sides and above is suppressed. The team found this "sufficient to eliminate problematic feedback, even when simulating very reverberant environments such as Hagia Sophia" [PentchevaAbel2017] p. S348.
- **Canceller.** [RVA2017] and US Patent 10,812,902 describe cancelling the loudspeaker-played virtual acoustics from room-mic tracks. For *Lost Voices*, the team "ended up not using the method … as we did not have enough time to make the necessary calibration measurements" [CanfieldDafilou2021] p. 56 fn. 7.
- **Performer experience.** Singers said the virtual Hagia Sophia sounded "like a real space" and "held its pitch". The ison singers enjoyed how the space responded to high-frequency harmonics [PentchevaAbel2017] p. S350.

---

## 4. The album *Lost Voices of Hagia Sophia* (2019)

- **Release.** Released 15 November 2019 (CR-420). Cappella Romana calls it "the first vocal album in the world to be recorded entirely in live virtual acoustics" [CR-AlbumPage].
- **Where recorded.** On the CCRMA Stage, Stanford [CanfieldDafilou2021] p. 54; booklet credits p. 38. It was not recorded at Bing.
- **Capture.** Close mics for each singer, plus room mics "positioned to capture a relatively dry mix of the full ensemble". Loudspeakers played the live auralization "loud enough for the musicians to hear and react to the virtual acoustics, but quiet enough to prevent the reverberation from having a significant presence in the room microphones" [CanfieldDafilou2021] pp. 55–56.
- **Live mixes.** There were three: the room auralization for the performers, an extra dry mix for the producer, and a balanced mix for the recording engineer. During recording, "all speakers use statistically similar IRs" [M222slides].
- **Post-production.** Dry takes were spliced. A base "dry" spatial mix of panned close mics and room mics fed "banks of spatial impulse responses". In production, spatial IRs were used "both to place singers in different spots of HS and to provide 3d spatial cues" [M222slides]. The team could "place soloists, deacons, priests, and the choirs in multiple locations of Hagia Sophia, making use of a larger number of HS measurements than we did in the concerts" [CanfieldDafilou2021] p. 56.
- **Credits** (booklet p. 38):
  - Executive producer: Mark Powell.
  - Recording, mixing, mastering and surround producer, and digital editor: Steve Barnett.
  - Recording engineer: Elliot K. Canfield-Dafilou.
  - Live virtual acoustics for recording, and auralization and surround engineers: Jonathan S. Abel and Canfield-Dafilou.
  - Mixing: Preston Smith (Perfect Record, Minneapolis) and Canfield-Dafilou. Mastering: Smith.
  - Surround mixing at Skywalker Sound (Marin County); assistant post-production engineers Dann Thompson and Robert Gatley.
  - Editing plot preparation: John Michael Boyer.
  - Performing editions: Alexander Lingas (tracks 1–2, 4–10, 12 parts 1 & 5, 13) and Spyridon Antonopoulos (tracks 3, 11, 12 part 4).
- **Formats.** Stereo CD, and Blu-ray with high-resolution stereo, 5.1, 5.1.4 and Dolby Atmos, plus the 24-minute documentary *The Voice of Hagia Sophia* [CR-AlbumPage]; booklet pp. 2–3. "Statistically independent, directional impulse responses were synthesized for the 5.1.4 immersive mix" [M222slides].
- **Repertoire.** Medieval Constantinopolitan cathedral-rite chant for the Feast of the Exaltation of the Holy Cross (sung vespers and matins) and the Divine Liturgy. Manuscripts include Athens 2062, Grott. Γ.γ.1, Patmos 221 and Sinai gr. 1280 (booklet pp. 2–3).

---

## 5. Tuning and intervals: Lingas and Boyer

### 5.1 What *Lost Voices* itself says
- The booklet's listening guide says: "The long reverberation time dictates the slow tempi, and the musicians tune their harmonies to the resonances of Hagia Sophia" (p. 28). The lecture slides say "Ison (drones) tune higher partials to resonances in the reverberation" [M222slides]. Both are about tuning to the room's resonances, not about a scale system.
- **None of the album, booklet, papers or dissertation I read states a tuning system (moria scale, Pythagorean, and so on) for *Lost Voices*.** `[not stated]`

### 5.2 Alexander Lingas
- **Orientalist dismissal of the received tradition (historiography).** Lingas describes how Wellesz held "that Byzantine music was diatonic before the Empire came under the overwhelming influence of Arabic, and, even more, of Turkish music" (quoting Wellesz). Lingas treats this as part of a restorationist agenda: "With everything distasteful thus reassuringly dismissed as 'Arabo-Turkish' accretions, its new Western curators could ensure that Byzantine music 'in all its original purity' assumed its rightful place alongside Gregorian chant." He then asks whether the MMB method "was fatally compromised by the Orientalist programme of its creators" and answers "negative, provided that the method is recognised clearly as a means to produce diplomatic transcriptions" [Lingas2003] pp. 72 and 74–75.
- **Continuity and overlap with Ottoman music.** In 2019 Lingas describes Chrysanthos as a theorist who set Greek ecclesiastical chant "in relation to contemporary practice in Ottoman secular music", and who discussed "correspondences between the modal 'shades' (chroai) of Greek chant and Ottoman makams". He also reports 19th-century Greek editors who wanted to show the chant was "the Music of the ancient Greeks" and were "willing to excise elements of received traditions that they perceived to be of foreign origin" [Lingas2019] pp. 34 and 47.
- **Medieval vs received tuning in performance.** In the booklet for *Byzantium in Rome: Medieval Byzantine Chant from Grottaferrata* (2007/08), signed "—Alexander Lingas" under "Performance Practice", with editions by Arvanitis: "Listeners accustomed to plainchant sung in the ethereal style of Solesmes will notice non-Western tunings, chromatic inflections … Those schooled in the received tradition of Byzantine chanting will detect unfamiliar melodic formulas and the absence of 'soft' chromatic modes" [BIR-booklet] p. 9.
- **Summary.** Lingas does not attribute the chromatic and soft intervals to Ottoman corruption. He presents that view as an Orientalist assumption of Wellesz and the early MMB, and treats Greek chant and Ottoman music as intertwined. For medieval repertoire performed by Cappella Romana, he notes the absence of the "soft" chromatic modes, so he does not claim that medieval and modern tunings are identical either.

### 5.3 John (Michael) Boyer: identity and books
- **Identity.** John Michael Boyer is Protopsáltis (First Cantor) of the Greek Orthodox Metropolis of San Francisco, director of the Saint John Koukouzélis Institute of Liturgical Arts, founder of PRÓTO, and (at the time of the site text) Associate Music Director of Cappella Romana. He studied from age 14 with Lingas, then with Lykourgos Angelopoulos and Ioannis Arvanitis [Boyer-site]. In a 2026 interview he says he is interim musical director of Cappella Romana [Boyer-Epic2026].
- **Books.**
  - *Byzantine Chant: The Received Tradition – A Lesson Book*, Cappella Romana Publications, Portland, 2023, ISBN 979-8-9859306-0-3, 622 pages. The contents include "Modal theory: soft-diatonic modes", "soft- & hard-diatonic modes" and "chromatic modes" [Boyer-site]; [CR-BoyerAnnounce]; library record (Michigan eLibrary).
  - Also *Sun of Justice* (Christmas, English) and a projected *Resurrectionary* (English Anastasimatarion) [Boyer-site].
- **Cappella Romana credits.** On *Lost Voices* he is listed among the singers, typeset the editions (booklet p. 21), and prepared the editing plot (credits p. 38).

### 5.4 Boyer on tuning
- **Book, soft-diatonic scale (sample page, printed p. 11).** The scale has steps "Nη to Πα … twelve units, or the same as an equal tempered major tone. Πα to Βου is ten units, slightly less than a major tone. This puts the third degree of the scale at one-third of a semitone lower than an equal-tempered major third." The diagram reads 12, 10, 8, 12, 8, 10, 12 from the bottom [Boyer-book-samples]. The seven steps sum to 72 `[I]`, so the book uses the 72-part octave of the Patriarchal Music Committee (1881/1883), not Chrysanthos's 68.
- **Book, hard-diatonic Grave Mode (sample page, printed p. 393).** It shows a fixed "12 – 12 – 6 tetrachord", with the Ajém phthora applied locally [Boyer-book-samples].
- **Ottoman influence (interview, 2026).** "I'm also not one of these people that say, 'Oh … everything that is in Byzantine music was ours before the Turks came in and they just stole everything we had.' No, of course … both the Byzantine Empire and then the Ottoman Empire were multicultural … entities … you're going to have influence cross over one direction to the other". On the hard chromatic: "it is there in the chromatic genus of ancient Greek music … there is virtually no functional distinction musicologically between Greek and Turkish music for a while" [Boyer-Epic2026] (YouTube auto-transcript).
- **Medieval vs received (same interview).** "Yanis [Ar]vanitis chose to interpret some instances of nano as hard chromatic even in those those earlier melodies … whereas in other cases not so much … the last ant[i]phon uh for pentecost kneeling vespers from our … gro[ttaferrata] CD uh the entire thing is in … plagal second uh mode which in the modern tradition would be hard chromatic and we do the entire thing uh in in essentially Pythagorean uh intervals uh without any chromaticism whatsoever and it works" [Boyer-Epic2026]. The Grottaferrata album lists "Teleutaion (final antiphon) of the Kneeling Vespers (Ps. 18)" from MS Florence Ashburnhamensis 64 [BIR-booklet] p. 3.
- **Soft chromatic (interview, 2025).** "you've got this fantastic soft chromatic tuning system that you couldn't even attempt to play on a piano". Of the soft-diatonic third and seventh: "just ever so slightly low". He also says: "in the school that I come from we call the soft d[i]atonic scale a lot of other schools in [Byzantine] music simply call it the dionic scale" [Boyer-POB2025] (YouTube auto-transcript).
- **Summary.** Boyer does not attribute the chromatic or soft intervals to Ottoman influence. He treats Greek and Ottoman music as a shared Constantinopolitan tradition. He treats medieval tuning as decided piece by piece: Arvanitis used hard chromatic in some medieval pieces and Pythagorean intervals in the Pentecost teleutaion.

### 5.5 The 72-moria Patriarchal committee scale vs Chrysanthos's 68
- **Chrysanthos.** He "introduced the arithmetic representation of intervals assigning 12 tmimata (lit. 'parts') to the major tone … such as that of the 68 tmimata for the octave, 9 for the 12/11 and 7 for the 88/81 neutral seconds, do not constitute a mathematically consistent system and were rejected by most subsequent scholars including the Patriarchical committee" [Skoulios2012] p. 18.
- **Patriarchal committee (1881).** It produced "a system dividing the octave into 36 parts". The standard system in use today combines the two: it divides "the octave in 72 dodekatemoria … assigning 12 dodekatemoria (or tmimata …) to the major tone, 10 to the minor and 8 to the so-called 'least' tone" (p. 18).
- **Equal temperament or not.** Delviniotis et al. (JASA 2008) describe the committee's system as "a 72-tone equal temperament system, with steps named 'moria,' each representing a frequency ratio of 2^(1/72), or 16.667 cents". They say the committee's interval values were rounded to 12, 10, 8, 14, 6, 20 and 4 moria. Seen only as a search excerpt; the PDF was not opened (ResearchGate 403; Unpaywall: not open access). `[UNVERIFIED at source]`

### 5.6 Tuning tables usable in a synthesizer
Intervals in Byzantine tmimata/moria, octave = 72. Cents = moria × 16.667 `[I]`. Source for all rows except the last: [Skoulios2012] Tables 5, 6a–6c, pp. 20–21 (read from the page images).

| Genus / tetrachord | Steps (moria) | Cents (approx.) | Attributed to |
|---|---|---|---|
| Soft (mild) diatonic, 1st scheme (Rast-type) | 12 – 10 – 8 | 200 – 167 – 133 | Patriarchal committee; = Boyer's soft-diatonic, p. 11 |
| Soft diatonic, 2nd scheme (Uşşak-type) | 10 – 8 – 12 | 167 – 133 – 200 | Patriarchal committee |
| Soft diatonic, 3rd scheme (Segah-type) | 8 – 12 – 10 | 133 – 200 – 167 | Patriarchal committee |
| Soft diatonic, Chrysanthos arithmetic | 12 – 9 – 7 | 200 – 150 – 117 | Chrysanthos (in a 68-part octave) |
| Soft diatonic, Misaelides | 12 – 11 – 7 | 200 – 183 – 117 | Misaelides |
| Hard (tense) diatonic schemes | 6-12-12, 12-6-12, 12-12-6 | — | text, p. 21; = Boyer's hard-diatonic 12-12-6, p. 393 |
| Tense ("hard") chromatic | 6 – 20 – 4 | 100 – 333 – 67 | Patriarchal committee, Table 6c |
| Mild ("soft") chromatic | 8 – 14 – 8 | 133 – 233 – 133 | Patriarchal committee, Table 6c |

- A tetrachord spans 30 moria, which is a perfect fourth (498 cents). The disjunctive tone between tetrachords is 12 moria.
- **In a synthesizer,** set the frequency ratio of a pitch k moria above the tonic to 2^(k/72) if you adopt the equal 72-division reading. If you follow the committee's underlying ratios instead, use the ratios in Skoulios Table 5 (for example 9/8 for 12 moria, 10/9 for about 11, 27/25 for about 8).
- **Licenses.** Skoulios 2012 (NEMO-Online 1/1) carries no license statement that I found; treat it as all rights reserved. The numbers themselves are facts about historical theory, so re-deriving a tuning table from them is not reproducing the article's text. Boyer's book is © Cappella Romana Publications 2023; I used only the publisher's sample-page images.

---

## 6. Reuse and licensing

Karl intends to reproduce or improve on this work and release it under a free license. This section covers what that allows. It is not legal advice.

| Asset | Holder / license | Can a free re-release use or redistribute it? |
|---|---|---|
| Stanford Hagia Sophia IRs (balloon-pop-derived 2010; tetramic 2015) | Stanford / Icons of Sound. No download or license found on [IconsOfSound]. | **No public copy found.** Using them would need Stanford's permission. Re-measuring independently (balloon pops or sweeps) is open to anyone with access. |
| Balloon-pop IR estimation method | Published in [AbelEtAl2010] (AES; "Reproduction of this paper … is not permitted without direct permission"). | The paper's text is copyrighted, but **the method is described well enough to re-implement**: NED → absolute echo density → echo-sequence synthesis, then band-energy shaping. I found no patent on it. |
| IR extension below the noise floor | Published in [BryanAbel2010] (AES). | Same: re-implementable from the paper. |
| Live auralization with a canceller | **US Patent 10,812,902 B1**, "System and method for augmenting an acoustic space", Abel, Callery and Canfield-Dafilou; assignee The Board of Trustees of the Leland Stanford Junior University; granted 20 Oct 2020; 16 claims. | **Possible patent restriction** on the room-mic canceller approach in the US. A plain real-time convolution auralizer over loudspeakers, without the canceller, is not what the abstract describes. Check the claims or ask a patent attorney before commercial use. Note that *Lost Voices* itself did not use the canceller. |
| Live system software | Ardour2, jconvolver, JACK, SuperCollider, Ambisonics plugins (free/open-source) [LopezLezcano2013]. | **Yes.** These are open-source tools that anyone can use. Their configurations for Bing are not published. |
| Album recordings | "Original recordings: ℗ & © 2019 Cappella Romana. All rights reserved." (booklet p. 38) | **No.** |
| Album booklet text and images | "Booklet content and design: © 2019 by Cappella Romana, Inc. All rights reserved." | **No.** |
| Documentary film | "© 2018 Bissera V. Pentcheva"; "No part of this film may be used … without prior written permission" (CCRMA page). | **No.** |
| Performing editions of the chant | Medieval manuscripts. The booklet credits "Performing editions: Alexander Lingas … and Spyridon Antonopoulos". For *Byzantium in Rome*: "All musical editions from medieval Byzantine sources © Ioannis Arvanitis" [BIR-booklet] p. 21. | **No free license found** for the Lingas, Antonopoulos or Arvanitis editions. The medieval notation itself is public domain. A new transcription or edition made from the manuscripts would be the transcriber's own work. |
| Pentcheva & Abel 2017 (Speculum) | CC BY-NC 4.0 (p. S336) | **Non-commercial only.** A free, non-commercial release can quote it with attribution. Commercial use needs permission. |
| Plachý et al. 2016 | CC BY-NC-ND 4.0 (p. 2259) | Non-commercial, no derivatives. Facts (dimensions) can be cited. |
| Canfield-Dafilou dissertation 2021 | "© 2021 by Elliot Kermit Canfield-Dafilou. All Rights Reserved." | Cite only. |
| Boyer's lesson book | © 2023 Cappella Romana Publications | Cite only. The tuning numbers can be restated as facts. |
| Skoulios 2012 | No license found | Cite only. The tuning numbers can be restated as facts. |

**Practical route for a free release** `[I]`:
- Measure your own IRs (balloon pops or sweeps).
- Re-implement the balloon-pop estimation and tail extension from the AES papers.
- Use open-source convolution (jconvolver and similar).
- Record your own performances of your own editions transcribed from manuscripts.
- Avoid the patented room-mic canceller, or check its claims.

---

## 7. Gaps
- No source states the tuning system used on *Lost Voices*.
- Balloon-pop dates differ between the CCRMA page (5 and 6 May, 9 December 2010) and Pentcheva & Abel (7 May, 7 December 2010).
- The source–receiver distance for the December 2010 IR is given as about 30 m by Pentcheva & Abel and about 10 m by Abel & Werner.
- The dissertation's "2011" measurement campaign is not described elsewhere.
- No latency figure is published for the live system.
- I did not find Boyer's or Lingas's views on 72 vs 68 moria specifically. The 72 vs 68 comparison above comes from Skoulios.
