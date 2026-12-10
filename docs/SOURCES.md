# SOURCES — Hagia Sophia acoustic ray-tracing simulator

Drop-in for `docs/SOURCES.md`. Every `[Anchor]` below is cited inline in `research.md`.

**Citation style.** `[Anchor]` — Author(s). Year. *Title.* Venue volume(issue):pages. DOI / URL. Then:
- **Access:** what was actually opened on 2026-12-10 (America/Chicago), and how.
- **License / reuse:** only what was seen on the source page. "Not stated" means I saw no license text.
- **Used for:** the research.md sections that rely on it.

**Page-number rule.** A page, table or figure number appears only if I saw it in the text I opened. Otherwise it is marked `[page unverified]`. When a number was printed in a PDF as running-footer text, the page is the page that footer closes.

**Evidence labels used in research.md.**
- `measured` — an instrument or survey result reported by the cited study.
- `estimated` — a value tuned, assumed, taken from a generic table, or computed by me from cited inputs.
- `reconstructed` — a position or form inferred from literary and archaeological evidence.
- `[I]` — my own inference or calculation, not stated by any source.
- `[UNVERIFIED]` — a claim I could not check at the source.

---

## A. Geometry, plans, models

### [SuGul2019JASA]
Sü Gül, Z.; Odabaş, E.; Xiang, N.; Çalışkan, M. 2019. *Diffusion equation modeling for sound energy flow analysis in multi domain structures.* J. Acoust. Soc. Am. 145(4):2703–2717. DOI 10.1121/1.5095877.
- **Access:** full PDF, from the Bilkent repository copy, read via pdftotext.
- **License / reuse:** © Acoustical Society of America (page footer). The repository copy carries no open license that I saw. Cite it and quote numbers with attribution; do not redistribute the PDF.
- **Used for:** the interior dimensions (p. 2704), Table I volumes and areas (p. 2706), Table III T30 (p. 2708), and the tuned absorption values (p. 2708).

### [SuGul2021JASA]
Sü Gül, Z. 2021. *Exploration of room acoustics coupling in Hagia Sophia of İstanbul for its different states.* J. Acoust. Soc. Am. 149(1):320–339. DOI 10.1121/10.0002971.
- **Access:** full PDF from `https://yoksis.bilkent.edu.tr/pdf/files/15199.pdf`, read via pdftotext. (The `http://` URL gave no response; `https://` worked.)
- **License / reuse:** © Acoustical Society of America. Repository copy; no open license seen.
- **Used for:** the church / museum / mosque equivalence (p. 325, citing Weitze 2002), the 0.08 / 0.12 mean absorption at 1 kHz (p. 323), the re-tuned upper-structure absorption of 0.094 (1 kHz) and 0.075 (250 Hz), marble 0.01, and the CAHRISMA carpet values (all p. 325), plus Table I domain volumes.

### [SuGul2019Acoustics]
Sü Gül, Z. 2019. *Acoustical Impact of Architectonics and Material Features in the Lifespan of Two Monumental Sacred Structures.* Acoustics 1(3):493–516. DOI 10.3390/acoustics1030028. https://www.mdpi.com/2624-599X/1/3/28
- **Access:** the HTML via curl (the fetch tool got a 403 from MDPI), plus a PDF. Table 1 was read from the HTML. **Page numbers inside the 493–516 range were not visible in the HTML, so cite it as "Table 1" [page unverified].**
- **License / reuse:** CC BY 4.0 (statement on the page: "© 2019 by the author. Licensee MDPI … Creative Commons Attribution (CC BY) license").
- **Important caveat:** the text says the ray-tracing results presented are for the Süleymaniye Mosque model (ODEON v14). Table 1 is that model's material set, tuned to Süleymaniye field data. Applying it to Hagia Sophia is a proxy [I].
- **Used for:** the absorption and scattering table, and the 2014 T30 comparison (Fig. 10; text "mid and low frequency T30 averages are around 9 s and high frequency averages are around 5 s").

### [SuGul2015Thesis]
Sü Gül, Z. 2015. *Assessment of non-exponential sound energy decays within multi-domed monuments by numerical and experimental methods.* PhD thesis, Middle East Technical University, Ankara. https://open.metu.edu.tr/handle/11511/24473 (file index.pdf).
- **Access:** full PDF via curl, read via pdftotext.
- **License / reuse:** the repository page has a "Copyright, Embargo and License" tab; no license text was visible to me. Treat as all rights reserved `[UNVERIFIED]`.
- **Used for:** Table 5.2 (pp. 123–124; printed page numbers from running footers 122/123), Fig. 6.19 (p. 203), and the note that the 2014 measurements were done with scaffolding and a gypsum-board barrier wall (pp. 202–203).

### [AustralianAcoustics2018]
Sü Gül, Z.; Çalışkan, M.; Tavukçuoğlu, A.; Xiang, N. 2018. *Assessment of Acoustical Indicators in Multi-domed Historic Structures by Non-exponential Energy Decay Analysis.* Acoustics Australia 46:181–192. DOI 10.1007/s40857-018-0136-9.
- **Access:** PDF downloaded; only the abstract and metadata were reviewed. No numbers from it are used here. **[Not used]**
- **License / reuse:** © Australian Acoustical Society; not checked beyond that.

### [Plachy2016]
Plachý, J.; Musílek, J.; Podolka, L.; Karková, M. 2016. *Disorders of the Building and its Remediation – Hagia Sophia, Turkey the Most the Byzantine Building.* Procedia Engineering 161:2259–2264. DOI 10.1016/j.proeng.2016.08.825.
- **Access:** **now opened.** Karl supplied the PDF: `src/plachy-2016.pdf` (6 PDF pages = printed 2259–2264). The earlier fetch had returned a JavaScript page.
- **License / reuse:** CC BY-NC-ND 4.0 (p. 2259). Non-commercial use only, and no derivatives.
- **What it says (checked):** "The main dome of the temple situated in the middle has a diameter of 32 m and extends up to 55.6 meters" (p. 2260). The dome "was is lifted about six meters at the central part" in the 558–62 rebuilding and "supplemented with 40 ribs" (p. 2261; repeated p. 2263).
- **Correction:** **the paper does not contain 31.24 m or 30.86 m.** Those figures appear only in [Wikipedia-HS], which cites this paper for them. They should be treated as unsupported.
- **Used for:** the secondary dome-diameter and height check in research.md §1.1 and §6.

### [Wikipedia-HS]
"Hagia Sophia." English Wikipedia, wikitext fetched 2026-12-10. https://en.wikipedia.org/wiki/Hagia_Sophia
- **Access:** raw wikitext read.
- **License / reuse:** CC BY-SA 4.0 (Wikipedia). Secondary (tertiary) source: use only as a pointer, never as the sole basis for a number.
- **Used for:** crown height 55.6 m, the "arcade of 40 arched windows", the dome-diameter range, and the repair dates.

### [FirstDome2009]
[Authors unverified; the page lists Rabun Taylor, and the abstract says the team includes engineers and Byzantine Greek scholars.] 2009. *The structural configuration of the first dome of Justinian's Hagia Sophia (A.D. 537–558): An investigation based on structural and literary analysis.* Soil Dynamics and Earthquake Engineering [volume and pages unverified]. https://www.academia.edu/21172410/
- **Access:** the Academia landing page only (abstract and reference list). The "28 versus 48 Byzantine feet" figures on that page come from an auto-generated "key takeaways" panel and are **not** treated as sourced.
- **Used for:** only as a pointer that the first (537) dome was lower than the second, and for its reference list, which names Majeska 1978, Xydis 1947 and Van Nice's state plan. `[UNVERIFIED]`

### [VanNice1965]
Van Nice, R. L. 1965–1986. *Saint Sophia in Istanbul: An Architectural Survey.* 2 vols (plates and text). Washington, DC: Dumbarton Oaks.
Harvard digital viewer: https://iiif.lib.harvard.edu/manifests/view/drs:49313982$22i
- **Access:** link located only. No dimension was read from the plates for this report. **[page/plate unverified]**
- **License / reuse:** Harvard viewer terms apply; the copyright status of the plates is `[UNVERIFIED]`. It is the standard measured survey and the best source for reading coordinates.
- **Used for:** pointer for anyone who needs to extract coordinates directly (see the gaps in research.md).

### [Commons-GroundPlan]
Greek Strategos. 2015. *Hagia Sophia ground plan scale 1:140* (SVG). Wikimedia Commons. https://commons.wikimedia.org/wiki/File:Hagia_Sophia_ground_plan_scale_1_140.svg
- **Access:** metadata via the Commons API (license and date). The drawing's accuracy was not checked.
- **License / reuse:** CC BY-SA 4.0 (Commons metadata). Share-alike applies to derivatives.

### [Commons-Section1908]
*Hagia-Sophia-Laengsschnitt.jpg* (longitudinal section, dated 1908 in the Commons metadata). Wikimedia Commons. https://commons.wikimedia.org/wiki/File:Hagia-Sophia-Laengsschnitt.jpg
- **Access:** metadata via the Commons API. The drawing's accuracy and dimensions were not checked.
- **License / reuse:** public domain (Commons metadata).

### [Sketchfab-CCBY]
Three downloadable Sketchfab models are licensed CC Attribution (license field via the Sketchfab public API, 2026-12-10). Geometric accuracy is `[UNVERIFIED]`; they are hobbyist models of the current building.
- mikaillbayramm18, "Hagia Sophia (Ayasofya-i Kebir Camii)", 440544 faces: https://sketchfab.com/3d-models/none-04b270ff57b34b10a787eadb7081366e
- firkancelebi, "Hagia Sophia": https://sketchfab.com/3d-models/none-63d3b49f01be4f4995cc08b7f8b66ada
- tijmen_h, "Hagia Sophia without minarets": https://sketchfab.com/3d-models/none-2acd8f29fa8e47209bdd1e7bf59d802f
- Not downloadable or no license shown (do not use): the 3dgorkem, bsmeher1986, Theo.Derory, science2see ("Hagia Sophia 537 AD") and other entries.
- One more downloadable model, kubo.kocica "Hagia Sophia Mosaics", is CC BY-NC; it is not usable if the simulator might be commercial.

### [DTU-ODEON-Model]
Odeon A/S / DTU. n.d. *HagiaSophia-Byzantine_Alleluia_assets* (ODEON model, parametric `.Par` script, material and receiver files), from https://odeon.dk/the-church-hagia-sophia/ (download archive linked from that page; the Dropbox URL is on the page).
- **Access:** downloaded and unzipped; the `.Par` script, `.Mat`, `.PcS` and `.Licenses` files were read.
- **License / reuse:** the anechoic **recordings** are CC BY-NC-SA 4.0 (per the `.Licenses` file), with extra restrictions listed there. **No license is stated for the model geometry** → do not copy it into an MIT repository without asking Odeon. The model is the museum / mosque state, not the 6th-century church.
- **Used for:** cross-checking dimensions that I derived from the script (research.md §1.4). Source positions in the `.PcS` file are in unresolved model coordinates and are **not** used as historical positions.

### [ODEON-Li8]
Odeon A/S. *Material.Li8* (ODEON material library, 594 lines of text), as distributed with the ODEON material downloads: https://odeon.dk/downloads/materials/ (exact download link not recorded).
- **Access:** file parsed locally. Entries cited by ID in research.md: 1002 brick; 2001 marble; 3002 parquet; 4000 lime cement plaster; 4002 painted plaster; 7004 heavy carpet; 8010 heavy velour; 10005 glass; 10007 wooden door; 11001 and 11008 audience. Original sources named in the entries: Harris 1991, Bobran 1973, Kristensen 1984, Beranek & Hidaka 1998.
- **License / reuse:** not stated. The coefficients are standard textbook values; cite the original books if the table is published.

## B. Measured acoustics

### [Weitze2002]
Weitze, C. A.; Rindel, J. H.; Christensen, C. L.; Gade, A. C. 2002. *The Acoustical History of Hagia Sophia revived through Computer Simulation.* Forum Acusticum Sevilla 2002 (PACS 43.55.Ka). PDF from the ODEON site: https://odeon.dk/the-church-hagia-sophia/ (linked paper).
- **Access:** full PDF read. It has no absorption tables and no numeric T30 table; T30 appears only in Fig. 11 and in the text. [page unverified; the PDF is an unpaginated conference paper]
- **License / reuse:** not stated; © authors.
- **Used for:** the volume 255800 m³ and 5937 surfaces (Table 1), the empty-church T30 peak of 11.2 s at 250 Hz, and the evidence that the church, museum and mosque states differ little acoustically.

### [PentchevaAbel2017]
Pentcheva, B. V.; Abel, J. S. 2017. *Icons of Sound: Auralizing the Lost Voice of Hagia Sophia.* Speculum 92(S1):S336–S360. DOI 10.1086/693439 (open access per the journal page seen in search results). https://www.journals.uchicago.edu/doi/10.1086/693439
- **Access:** **now opened.** Karl supplied the PDF: `src/pentcheva-abel-2017.pdf` (25 PDF pages = printed S336–S360). Earlier attempts (403 from journals.uchicago.edu and academia.edu, then a timeout) are superseded.
- **Page map (PDF → printed):** 1 = S336, 2 = S337, … 25 = S360.
- **License / reuse:** CC BY-NC 4.0, printed on p. S336: "This work is licensed under a Creative Commons Attribution-NonCommercial 4.0 International License (CC BY-NC 4.0), which permits non-commercial reuse of the work with attribution." Commercial use goes to journalpermissions@press.uchicago.edu.
- **What it says (checked):**
  - Dome: the rebuilt dome (558–62) "rises 56.60 meters above the floor and has a maximum diameter of 31.87 meters" (p. S336).
  - Volume: "The vast interior volume of the nave is 255,800 m3" (p. S337, citing Weitze et al.).
  - RT: "It reaches a peak of 12 seconds at frequencies in the range 250–500 Hz, and it reduces to 10 and 8 seconds respectively for frequencies of 1 and 2 kHz" (p. S337). Footnote 9 cites Woszczyk's chapter in *Aural Architecture in Byzantium* (2017).
  - Balloon pops: "recorded by Bissera Pentcheva in May and December 2010" (p. S341). On 7 May 2010 the balloon was under the southern periphery of the dome and Pentcheva stood six meters away with two omnidirectional microphones clipped in her hair above her ears. On 7 December 2010 the balloon was on a tripod under the dome, slightly to the south; two pops were recorded from the northwestern exedra at the back of the nave, next to the onyx vase (p. S341 fn. 18).
  - Recovered IR (December 2010, listener about 30 m from the balloon): "almost 12 seconds" to decay to the threshold of audibility; large peak around 100 ms; wash building to a wide peak around 300 ms (p. S346).
  - Spatial measurements: "In 2014–15 Turgut Ercetin recorded the acoustics of Hagia Sophia using sine sweeps driving loudspeakers as well as balloon pops. He used a pair of omnidirectional microphones and one A-format microphone" (pp. S342–S343).
  - Live auralization at Bing: 2011 studio, then 1 February 2013 and 4 November 2016 (p. S336 fn. 3; p. S348). The 2013 rig had 15 performers (12 melody chanters and 3 ison chanters) with Countryman B2D microphones. Loudspeakers were around the perimeter, with twelve hung from the ceiling. For recording there were eight DPA room mics (p. S349). Four statistically independent, Bing-corrected Hagia Sophia IRs formed each melody chanter's wet cluster, placed using Ambisonics (pp. S349–S350).
- **Used for:** the dome dimensions and RT comparison in research.md §1.1, §3.2 and §6, and the methodology in lost-voices-methodology.md.

### [IconsOfSound]
Stanford CCRMA, Icons of Sound project. *Auralization.* https://ccrma.stanford.edu/wp/iconsofsound/auralizations/
- **Access:** page read in full on 2026-12-10.
- **Content:** four balloon-pop recordings made by Pentcheva under the dome (5 and 6 May 2010 and 9 December 2010); the page says "more than 10 seconds of reverberation"; direct sound at 10 ms and the first main-dome reflection near 300 ms in a measured IR (ambo source, listener under the dome edge); tetrahedral-array measurements from the ambo along a line to the apse, and in the narthex.
- **No impulse responses are offered for download on this page.** The page links a performance video.
- **License / reuse:** not stated on the page; assume all rights reserved.

### [LopezLezcano2013]
Lopez-Lezcano, F.; Skare, T.; Wilson, M. J.; Abel, J. S. 2013. *Byzantium in Bing: Live Virtual Acoustics Employing Free Software.* Linux Audio Conference 2013. [exact proceedings URL not recorded]
- **Access:** PDF read in part. It describes the live-auralization system, not the room data. It confirms the ">10 seconds" statement and that Abel et al. (AES conventions) estimated IRs from balloon pops.
- **Used for:** the context only.

## C. Materials beyond the above

### [Autio2021]
Autio, H.; Barbagallo, M.; Ask, C.; Bard Hagberg, D.; Lindqvist Sandgren, E.; Strinnholm Lagergren, K. 2021. *Historically Based Room Acoustic Analysis and Auralization of a Church in the 1470s.* Appl. Sci. 11(4):1586. DOI 10.3390/app11041586.
- **Access:** full PDF; Table A1 is on p. 23 of 25.
- **License / reuse:** CC BY 4.0 (stated in the front matter, "creativecommons.org/licenses/by").
- **Used for:** silk, linen, velvet, wool and wooden-construction absorption and scattering values (rows labelled "From an ODEON standard material" in its footnotes); the Vadstena church is a Latin medieval church and is only a proxy source of textile values.

### [Sengpiel]
Sengpiel Audio. n.d. *Absorption coefficients of building materials and finishes.* https://sengpielaudio.com/ [exact page URL not recorded]
- **Access:** page fetched; not used for any number reported here. **[Not used]**

## D. Primary texts and liturgical scholarship

### [PaulSilentiary-Mango1972]
Paul the Silentiary. *Descriptio S. Sophiae* (recited early 563), English translation in Mango, C. 1972. *The Art of the Byzantine Empire 312–1453: Sources and Documents.* Englewood Cliffs, NJ: Prentice-Hall, pp. 80–91 (page range printed on the Columbia page; individual line numbers appear in square brackets in the excerpt). Greek text: Friedländer 1912. Web copy of the Mango excerpt: https://projects.mcah.columbia.edu/medieval-architecture/htm/or/ma_or_gloss_essay_paul.htm
- **Access:** page read in full. The line numbers cited in research.md ([352], [362]–, [425]–, [438]–, [489]–, [506], [532], [580]–, [586]–, [682]–) are those shown in brackets in that excerpt.
- **License / reuse:** the translation is copyrighted (© Mango per the page). Quote sparingly and paraphrase.
- **Caveat:** an excerpt, not the full poem; the full translation was not consulted.

### [Procopius-Dewing]
Procopius. *Buildings* (De Aedificiis) I.1, trans. H. B. Dewing, Loeb Classical Library, 1940. https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Procopius/Buildings/1A*.html (LacusCurtius)
- **Access:** page read. Passages used: I.1.40–47 (arches, circular structure, dome), I.1.54 (gold ceiling), I.1.55–58 (side aisles and the women's galleries, "gynaikonitis").
- **License / reuse:** the 1940 Loeb translation; Thayer's site states its own terms. Quote briefly.

### [Majeska1978]
Majeska, G. P. 1978. *Notes on the Archeology of St. Sophia at Constantinople: The Green Marble Bands on the Floor.* Dumbarton Oaks Papers 32:299–308. https://www.jstor.org/stable/1291426 ; full issue scan: https://archive.org/details/dop-32-1978
- **Access:** OCR text of the issue (archive.org) read. Even-numbered page headers survived in the OCR; the odd-page headers did not. Therefore: the passage on the "7.0 m east of the center" and the 2.40 m, 13.20 m and 15.80 m figures is on **p. 308**; the 15.70 m and 8.40 m barrier dimensions are on **p. 305 [page unverified, inferred from header spacing]**; the eastern-exedrae passage is on **p. 304 [page ±1 unverified]**.
- **License / reuse:** © Dumbarton Oaks; open scan; quote only.

### [Taft1980]
Taft, R. F. 1980–81. *The Liturgy of the Great Church: An Initial Synthesis of Structure and Interpretation on the Eve of Iconoclasm.* Dumbarton Oaks Papers 34/35:45–75. https://www.doaks.org/resources/publications/series/dopapers/for-readers/past-issues/volume-34-35
- **Access:** OCR text of the article read. The running headers of pp. 49, 50, 52 and 53 were seen.
- **Passages used:** p. 49 (skeuophylakion off the northeast corner); p. 50 (the narthex royal doors and the other six doors; psalmists "in their chamber beneath the ambo"); p. 53 (psalmists leave the chamber beneath the ambo and line both sides of the solea at the Great Entrance); p. 52 (patriarch and clergy descend the synthronon).
- **Period caveat:** this is the rite of the early 8th century (Germanus), not Justinian's.

### [Dimitriadou2013]
Dimitriadou, E. 2013 [PDF file name says 2013; the Russian National Electronic Library lists a 2011 Indrik (Moscow) volume]. *From the Great Palace to the Great Church: Art and Light in the Context of Court Ritual in Tenth-Century Constantinople.* Chapter in a "Hierotopy" volume (Moscow). Starts p. 147. http://hierotopy.ru/contents/HierotopyOfFire_8_Dimitriadou_PalaceToChurch_2013_EngRus.pdf — [volume title, editor and exact year unverified]
- **Access:** full text read. Passages: footnote 32 (two metatoria: one by the Beautiful Gate, one in the southeast of the nave); footnote 51 (the omphalion, a porphyry disc near the chancel barrier); footnote 53; text on the emperor standing at the omphalion.
- **Period caveat:** 10th-century ceremonial (*De Cerimoniis*).

### [Xydis1947]
Xydis, S. G. 1947. *The Chancel Barrier, Solea, and Ambo of Hagia Sophia.* Art Bulletin 29:1–24.
- **Access:** **not opened.** Known only through citations in [Majeska1978] (pp. 304–308) and the reference list in [FirstDome2009]. Used only as a pointer.

## E. Not opened (needed to close gaps)

Bibliographic details in this section are from memory and **were not verified**; check them before citing.

- Mainstone, R. J. 1988. *Hagia Sophia: Architecture, Structure and Liturgy of Justinian's Great Church.* London: Thames & Hudson. Primary modern synthesis; a login-gated copy at moodle2.units.it was not used.
- Mark, R.; Çakmak, A. S. (eds) 1992. *Hagia Sophia from the Age of Justinian to the Present.* Cambridge University Press. Includes Van Nice's state plan as plate 1 (as cited in [FirstDome2009] ref. 17).
- Mathews, T. F. 1971. *The Early Churches of Constantinople: Architecture and Liturgy.* Pennsylvania State University Press.
- Kleinbauer, W. E.; Matthews, H.; White, A. 2004. *Hagia Sophia.* London: Scala. Listed on henrymatthews.com; not opened.
- Fobelli, M. L. 2005. *Un tempio per Giustiniano: Santa Sofia di Costantinopoli e la Descrizione di Paolo Silenziario.* Rome: Viella. Not opened.
- Atmospheric-attenuation standard (ISO 9613-1) for the air absorption at 4000 Hz and above: not consulted `[UNVERIFIED]`.

## F. Lost Voices of Hagia Sophia methodology and chant tuning

These sources are used by `lost-voices-methodology.md`. Local copies are in `lv/` unless noted.

### [AbelWerner2017]
Abel, J. S.; Werner, K. J. 2017. *Live Auralization of Cappella Romana at the Bing Concert Hall, Stanford University.* Chapter 10 (pp. 198–223) in Pentcheva, B. V. (ed.), *Aural Architecture in Byzantium: Music, Acoustics, and Liturgy.* Abingdon: Routledge.
- **Access:** PDF read (`lv/aw2017.pdf`). PDF page n maps to printed page n + 181 (PDF 18 = p. 199).
- **Content:** balloon-pop IR estimation; Memorial Church validation; 2011 headphone studio session (March 2011); 2013 Bing rig with 24 full-range loudspeakers and 6 subwoofers; "extended negotiations with the local museum authorities" (p. 207); recovered December 2010 IR, "roughly 11 seconds", listener "about 10 meters from the balloon" (pp. 208–209).
- **License / reuse:** © Routledge / authors; no open license seen.

### [RVA2017]
Abel, J. S.; Canfield-Dafilou, E. K. 2017. *Recording in a Virtual Acoustic Environment.* AES 143rd Convention, New York, Convention Paper 9854.
- **Access:** PDF read (`lv/rva2017.pdf`).
- **Content:** hybrid recording with close mics for live loudspeaker auralization and room mics for natural sound; cancelling the loudspeaker-played virtual acoustics from the room-mic tracks.
- **License / reuse:** AES, all rights reserved.

### [CanfieldDafilou2021]
Canfield-Dafilou, E. K. 2021. *Performing, Recording, and Producing Immersive Music in Virtual Acoustics.* PhD dissertation, Stanford University. http://purl.stanford.edu/tz043pz7136
- **Access:** PDF read (`lv/diss.pdf`); chapter 3 covers Byzantine chant in Hagia Sophia. Printed page = PDF page − 13.
- **Content:** 2013 vs 2016 Bing schemes; album recorded on the CCRMA Stage, stereo mixed at Perfect Record (Minneapolis), 5.1.4 mixed at Skywalker Sound (p. 54); low-level loudspeaker auralization during recording (pp. 55–56); the canceller was not used for the album (p. 56 fn. 7).
- **License / reuse:** "© 2021 by Elliot Kermit Canfield-Dafilou. All Rights Reserved."

### [M222slides]
Canfield-Dafilou, E. K. *Lost Voices of Hagia Sophia: Recording and Production in Live Virtual Acoustics.* CCRMA Music 222 lecture slides.
- **Access:** PDF read (`lv/m222.pdf`).
- **Content:** "For recording: all speakers use statistically similar IRs"; "For production: spatial IRs are used"; directional IRs synthesized for the 5.1.4 mix; three live mixes; "Ison (drones) tune higher partials to resonances in the reverberation".
- **License / reuse:** not stated.

### [LV-booklet]
Cappella Romana. 2019. *Lost Voices of Hagia Sophia: Medieval Byzantine Chant Sung in the Virtual Acoustics of Hagia Sophia.* 40-page album booklet.
- **Access:** PDF read (`lv/booklet.pdf`). The PDF page equals the printed page.
- **Content:** acoustics essay with IR features (direct path 10 ms, dome reflection near 300 ms) and tetramic direction-of-arrival maps (pp. 26–27); listening guide (p. 28); production credits and copyright lines (p. 38).
- **License / reuse:** "Original recordings: ℗ & © 2019 Cappella Romana. All rights reserved."; "Booklet content and design: © 2019 by Cappella Romana, Inc. All rights reserved."

### [CR-AlbumPage]
Cappella Records. *Lost Voices of Hagia Sophia: Medieval Byzantine Chant* (product page). https://cappellarecords.com/recording/lost-voices-of-hagia-sophia-medieval-byzantine-chant/ and the Cappella Romana news post "Lost Voices of Hagia Sophia is Out TODAY!" (29 November 2019).
- **Access:** read 2026-12-10 (local copies `lv/fcf33b.html`, `lv/372175.html`).
- **Content:** release date 15 November 2019; CR-420; CD + Blu-ray with stereo, surround and Dolby Atmos; documentary film.
- **License / reuse:** commercial recordings; all rights reserved.

### [AbelEtAl2010]
Abel, J. S.; Bryan, N. J.; Huang, P. P.; Kolar, M. A.; Pentcheva, B. V. 2010. *Estimating Room Impulse Responses from Recorded Balloon Pops.* AES 129th Convention, San Francisco.
- **Access:** PDF read (`lv/balloon.pdf`).
- **Content:** synthesizes an IR from the echo density (NED) and frequency-band energies estimated over the balloon-pop recording; validated informally against swept-sine IRs.
- **License / reuse:** AES: "Reproduction of this paper … is not permitted without direct permission." The method can be re-implemented from the description.

### [BryanAbel2010]
Bryan, N. J.; Abel, J. S. 2010. *Methods for Extending Room Impulse Responses Beyond Their Noise Floor.* AES 129th Convention, San Francisco.
- **Access:** PDF read (`lv/extend.pdf`).
- **License / reuse:** AES, all rights reserved. The method can be re-implemented from the description.

### [US10812902]
Abel, J. S.; Callery, E. F.; Canfield-Dafilou, E. K. 2020. *System and method for augmenting an acoustic space.* US Patent 10,812,902 B1, granted 20 October 2020; assignee The Board of Trustees of the Leland Stanford Junior University; 16 claims.
- **Access:** PDF read (`lv/patent1.pdf`).
- **Content:** real-time auralization over loudspeakers with room microphones, whose outputs are processed by a canceller that removes the synthetic reverberation, which suppresses feedback.
- **License / reuse:** patent rights are held by Stanford. A free re-release that uses the canceller approach should check the claims.

### [Lingas2003]
Lingas, A. 2003. *Performance Practice and the Politics of Transcribing Byzantine Chant.* Acta Musicae Byzantinae 6:56–76.
- **Access:** PDF read (`lv/lingas2003.pdf`). Printed page = PDF page + 55.
- **Content:** critiques the early MMB restorationism and Wellesz's claim that Byzantine music was diatonic before "Arabo-Turkish" influence (pp. 72, 74–75).
- **License / reuse:** not stated.

### [Lingas2019]
Lingas, A. 2019. *Canonising Byzantine Chant as Greek Art Music.* In Tambakaki, P. et al. (eds), *Music, Language and Identity in Greece.* Abingdon: Routledge, pp. 31–53. Accepted version: https://openaccess.city.ac.uk/id/eprint/21530/
- **Access:** PDF read (`lv/lingas_city.pdf`). Printed page = accepted-version page + 30.
- **License / reuse:** City Research Online: personal research, study, educational or not-for-profit use with credit; otherwise copyright holder.

### [BIR-booklet]
Cappella Romana. 2007/08. *Byzantium in Rome: Medieval Byzantine Chant from Grottaferrata.* 2-CD booklet. https://cappellarecords.com/assets/uploads/2014/05/614511754620_booklet.pdf
- **Access:** PDF read (`lv/bir_booklet.pdf`).
- **Content:** "Performance Practice" note signed "—Alexander Lingas" (p. 9): "non-Western tunings, chromatic inflections … the absence of 'soft' chromatic modes". Editions: "© Ioannis Arvanitis" (p. 21).
- **License / reuse:** all rights reserved.

### [Boyer-site]
*Byzantine Chant: The Received Tradition – A Lesson Book by John Michael Boyer.* https://byzchantlessonbook.com/
- **Access:** read 2026-12-10 (`lv/boyer_site.html`), including seven sample-page images (`lv/boyer_p*.jpg`).
- **Content:** author biography; book details (622 pages, ISBN 979-8-9859306-0-3, Cappella Romana Publications 2023). The soft-diatonic scale on printed p. 11 is 12, 10, 8, 12, 8, 10, 12 units. The hard-diatonic Grave Mode on printed p. 393 is a 12-12-6 tetrachord.
- **License / reuse:** © Cappella Romana Publications; no open license.

### [CR-BoyerAnnounce]
Cappella Romana. 2023. *Announcing Byzantine Chant: The Received Tradition – A Lesson Book by John Michael Boyer.* https://cappellaromana.org/announcing-byzantine-chant-the-received-tradition-a-lesson-book-by-john-michael-boyer/ (18 January 2023).

### [Boyer-Epic2026]
*Byzantine Chant's Reforms and Revivals with John Michael Boyer – Epic Conversations* (Farya Faraji), YouTube, 13 July 2026. https://www.youtube.com/watch?v=vcskxtpFikU (also https://archive.org/details/byzantine-chants-reforms-and-revivals-with-john-michael-boyer-epic-conversations)
- **Access:** the YouTube auto-generated transcript was read (local copy `lv/boyer_epic.txt`). Auto-captions garble names, e.g. "Yanis Vaniti" = Ioannis Arvanitis.
- **Content:** Ottoman influence as two-way; Arvanitis's piece-by-piece use of hard chromatic vs Pythagorean intervals in medieval repertoire.

### [Boyer-POB2025]
*The Mystery of Greek Orthodox Chant: an interview with Byzantine chant expert John Michael Boyer.* The Pursuit of Beauty podcast (Matthew Wilkinson), 17 March 2025. https://www.youtube.com/watch?v=GwUOAcZJNi4
- **Access:** the YouTube auto-generated transcript was read (local copy `lv/boyer_pob.txt`).
- **Content:** soft-diatonic third and seventh "ever so slightly low"; "fantastic soft chromatic tuning system"; the Eastern sound "associated with the … Turkish yoke".

### [Skoulios2012]
Skoulios, M. 2012. *Modern Theory and Notation of Byzantine Chanting Tradition: A Near-Eastern Musicological Perspective.* NEMO-Online 1(1):15–34. Copy: https://archive.org/download/2011_20200816/SKOULIOS-MODERN%20THEORY%20AND%20NOTATION%20OF%20BYZANTINE%20CHANTING%20TRADITION.pdf
- **Access:** PDF read (`lv/skoulios.pdf`); tables read from page images.
- **Content:** Chrysanthos's 68-part octave vs the Patriarchal committee's 36-part octave and the modern 72-part octave (p. 18); Table 5, interval ratios in three arithmetic systems (p. 20); Tables 6a–6c, mild-diatonic and chromatic tetrachords in tmimata (p. 21).
- **License / reuse:** no license found.

### [Delviniotis2008]
Delviniotis, D.; Kouroupetroglou, G.; Theodoridis, S. 2008. *Acoustic analysis of musical intervals in modern Byzantine Chant scales.* JASA 124(4):EL262–EL269. DOI 10.1121/1.2968299.
- **Access:** **not opened** (ResearchGate 403; Unpaywall: not open access). Only search excerpts were seen, e.g. "a 72-tone equal temperament system, with steps named 'moria,' each representing a frequency ratio of 2^(1/72)". `[UNVERIFIED at source]`
