# SOURCES — Hagia Sophia acoustic ray-tracing simulator

Every `[Anchor]` below is cited inline in `research.md` (in this folder). License cautions in brief are collected in `LICENSE-NOTES.md` (in this folder).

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
- **Access:** **not opened.** The fetch (doi.org to Elsevier) returned an empty page that needs JavaScript. The dome-diameter figures of 31.24 and 30.86 m are known only as quoted by [Wikipedia-HS], which cites this paper.
- **Used for:** the secondary dome-diameter check, flagged `[UNVERIFIED at source]`.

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
- **Access:** **not opened.** The fetch got a 403 from journals.uchicago.edu (also from academia.edu); a second fetch timed out. Only search-engine excerpts were seen. The figures "12 s at 250–500 Hz, 10 s at 1 kHz, 8 s at 2 kHz" are as excerpted and are `[UNVERIFIED]` against the paper. Page numbers: [page unverified].
- **License / reuse:** the journal page says "Open access"; the specific license was not seen.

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
