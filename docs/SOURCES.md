# Source register

Research and file retrieval date · 25 December 2026

The [input manifest](../data/inputs.json) records the exact download URLs and SHA-256 digests of the 18 inputs consumed by the extraction and embedding scripts. The [passage file](../data/passages.json) preserves the excerpts used in the analysis, including the surrounding English context. The [alignment table](../data/alignments.tsv) records the editorial selection for every passage and edition. A blank is missing evidence.

## Claim-level references

- [History of the texts](../history.md) · Dates, first publications, source languages and revisions. Each event has its own citations in [history.json](../history.json).
- [Greek readings and translations](READINGS.md) · The individual references, glosses and links to transcriptions for John 1:34, Matthew 6:13 and Mark 16:8–9. See [witnesses.json](../witnesses.json) for the corresponding records. The Codex Sinaiticus Project viewer can time out or lose its place across sessions. Use the British Library folio numbers and linked apparatus to relocate the text.
- [Lexicon and historical usage](../lexicon.md) · Sources for each lemma and English dictionary comparison. [lexicon.json](../lexicon.json) contains the bilingual reading notes. Historical dictionaries document attested or recognized senses within their own editorial traditions.
- [Institute for New Testament Textual Research, Münster](https://www.uni-muenster.de/INTF/Genealogical_method.html) and its [CBGM introduction](https://www.uni-muenster.de/INTF/en/forschung/cbgm/index.html) explain why copy dates alone cannot establish genealogy. Babel does not implement CBGM.
- [Dunham Bible Museum](https://hc.edu/museums/dunham-bible-museum/tour-of-the-museum/past-exhibits/biblical-manuscripts/) discusses the loss of autographs and the evidence of copies.

## Exact editions and attribution

**Greek.** Michael W. Holmes, ed., *The Greek New Testament: SBL Edition*, © 2010 Society of Biblical Literature and Logos Bible Software, [CC BY 4.0](https://sblgnt.com/license/). The Greek base for comparisons is a modern critical edition. James K. Tauber, ed. (2017), [MorphGNT: SBLGNT Edition, v6.12](https://doi.org/10.5281/zenodo.376200), [repository](https://github.com/morphgnt/sblgnt), provides morphological and lemma annotations under [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Those annotations retain this license in the JSON and offline bundle. Each retained token carries surface text, lemma and parsing code. Babel joins tokens with spaces and strips the apparatus signs ⸀ ⸂ ⸃ for reading. Source coordinates combine book, chapter and verse. The manuscript exercises use separate readings and their own apparatus citations.

**Lookup identifiers.** The manually paired Strong’s numbers link to [G1067](https://biblehub.com/greek/1067.htm), [G86](https://biblehub.com/greek/86.htm), [H7585](https://biblehub.com/hebrew/7585.htm), [G3340](https://biblehub.com/greek/3340.htm), [G3341](https://biblehub.com/greek/3341.htm), [G4102](https://biblehub.com/greek/4102.htm), [G266](https://biblehub.com/greek/266.htm) and [G1577](https://biblehub.com/greek/1577.htm). These are index keys. The English labels in the graph are transliterations, with the familiar spelling Gehenna.

**Scrollmapper.** The [fixed repository snapshot](https://github.com/scrollmapper/bible_databases/tree/59b18c5af5845728c275d5b7178ad0d024172b1f/formats/json) supplies the JSON text for the nine modules below. Its [repository license](https://github.com/scrollmapper/bible_databases/blob/master/LICENSE) covers the project. Individual texts retain their own terms. CrossWire records describe the corresponding modules and their editorial backgrounds. Exact upstream revisions cannot always be established from the JSON, so cite the digest and passage alongside the module name.

| Module and editorial record | What the comparison uses |
| --- | --- |
| [WLC](https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=WLC) | Westminster Leningrad Codex, Westminster Hebrew Institute. Hebrew points, cantillation and attached prefix retained. The whole written form לִשְׁא֑וֹל is highlighted. |
| [VulgClementine](https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=VulgClementine) | Clementine Vulgate. The module cites La Editorial Católica, Madrid 1946 and M. Tweedale. This cannot tell us exactly what Jerome wrote in the fourth century. |
| [Wycliffe](https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=Wycliffe) | Wycliffite Bible, c. 1395 by the file label. Preserve the digital transcription’s spelling. |
| [Tyndale](https://crosswire.org/sword/modules/ModInfo.jsp?modName=Tyndale) | Composite 1525/1530 module. The complete NT appeared in 1526. “Repet” and “repentauce” are transcribed as delivered and may reflect missing abbreviation marks. Do not treat either spelling as a doctrinal innovation. |
| [Geneva1599](https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=Geneva1599) | Geneva Bible, 1599, electronic edition edited by Mark Langley. The graph retains “graue”. |
| [DRC](https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=DRC) | Douay–Rheims, Challoner revision, dated here by the revision of 1749–50. |
| [KJV](https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=KJV) | King James Version, labeled 1769 by the JSON. See [Cambridge’s rights information](https://assets.cambridge.org/97805211/63347/copyright/9780521163347_copyright_info.pdf#page=1) for territory-specific terms. |
| [ASV](https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=ASV) | American Standard Version, 1901. |
| [PorBLivre](https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=PorBLivre) | Bíblia Livre, SWORD module dated 2017. Selected verses retained with editorial highlighting. |

Todas as citações bíblicas em português no comparador são da **Bíblia Livre (BLIVRE)**, © Diego Santos, Mario Sérgio e Marco Teles, [projeto](https://github.com/blivre/BibliaLivre), [CC BY 3.0 Brasil](https://creativecommons.org/licenses/by/3.0/br/). As traduções curtas da seção Manuscritos são interpretações editoriais do Babel.

**eBible.org.** [Revised Version with Apocrypha, 1895](https://ebible.org/Bible/details.php?id=eng-rv) and [World English Bible Classic](https://ebible.org/Bible/details.php?id=eng-web), public-domain USFM archives. The first RV New Testament appeared in 1881. The complete OT and NT followed in 1885. The WEB [preface](https://ebible.org/pdf/eng-web/eng-web_all.pdf#page=4) documents its distinct textual choices. The importer removes notes, USFM formatting, word metadata and extra whitespace from the selected verses. These archives can be repackaged. Check the manifest before replacing them.

**Other modern translations.** [NIV](https://www.biblegateway.com/versions/New-International-Version-NIV-Bible/) and [NRSVue](https://www.biblegateway.com/versions/New-Revised-Standard-Version-Updated-Edition-NRSVue-Bible/) are linked by exact passage in the alignment panel. Their text is excluded from distribution and all calculations.

## Versification and omissions

The default locator is the displayed book, chapter and verse. See [extract.py](../scripts/extract.py) for each exception.

- Psalm 16:10 maps to 15:10 in VulgClementine, Wycliffe and DRC. In the first two files the same record includes the next sentence, which is separated as the following context. Acts 2:27 echoes this psalm, so these rows are dependent evidence.
- Wycliffe Romans 6:23 is the part of its 6:22 record beginning “For the wagis”. The preceding context ends immediately before it. The analysis stops at chapter boundaries.
- The supplied Tyndale file has no usable text for Galatians 2:16 or Psalm 16:10. No interpolation or zero score is used. A missing digital record does not establish a manuscript omission.
- The comparison of *pistis* includes the English preposition to expose a grammatical decision. Galatians 2:16 contains two matching nouns. The corresponding Latin forms are fidem and fide. The verb of believing stays outside the alignment. Text with a vertical bar in the TSV lists alternative forms within a single verse.
- Only a few passages have been checked. The USFM parser and the boundary rules target this sample. Review additional books before expanding the research.

## Model and visual material

- Liang Wang et al., [Multilingual E5 Text Embeddings: A Technical Report](https://arxiv.org/abs/2402.05672), [model card](https://huggingface.co/intfloat/multilingual-e5-small), [quantized ONNX conversion by Xenova](https://huggingface.co/Xenova/multilingual-e5-small). The manifest pins the tokenizer and model. The [analysis](../scripts/measure.py) uses a Babel-specific token heuristic. The published E5 results do not validate that heuristic.
- [ONNX Runtime](https://onnxruntime.ai/), [Hugging Face Tokenizers](https://github.com/huggingface/tokenizers) and [NumPy](https://numpy.org/) run the local calculation. [Ollama generate API](https://docs.ollama.com/api/generate) is an optional path for another reading. Its output is never silently merged into this edition.
- [Codex Sinaiticus, British Library, end of Mark](https://commons.wikimedia.org/wiki/File:Shorter_ending_of_Mark_16_from_Codex_Sinaiticus.png), [original file](https://upload.wikimedia.org/wikipedia/commons/2/25/Shorter_ending_of_Mark_16_from_Codex_Sinaiticus.png), marked public domain on Wikimedia Commons. The file title uses “shorter ending.” Here the precise observation is that Mark stops at 16:8. This differs from the separate textual addition often called the Shorter Ending.
- [Inter](https://github.com/google/fonts/tree/main/ofl/inter) and [Source Serif 4](https://github.com/google/fonts/tree/main/ofl/sourceserif4), SIL Open Font License 1.1. See [Inter license](../public/assets/inter-license.txt) and [Source Serif license](../public/assets/serif-license.txt). The tower symbol and charts were drawn for Babel.
- [Tokens4Humanity](https://tokens4humanity.com/) wordmark and creator credit follow [Geowatch](https://geowatch.tokens4humanity.com/). The [wordmark](https://geowatch.tokens4humanity.com/tokens.webp) is served locally, unchanged.

## Manuscript overlays

Babel uses three pages of the same fourth-century codex. The comparative readings follow [the evidence dossier](READINGS.md). The [interactive region map](../data/folios.json) contains the coordinates, edition links and words placed on top of each page. The viewer keeps the scans unchanged. The overlays align verse regions, not individual glyphs.

- Helen and Kirsopp Lake, [Codex Sinaiticus, New Testament](https://archive.org/details/per_the-ancient-biblical-manuscripts_codex-sinaiticus-new-te_helen-and-kirsopp-lake), Clarendon Press, 1911. Public-domain photographic facsimile, Internet Archive scans retrieved 25 December 2026. [Matthew 6:13, folio 202v](https://archive.org/details/per_the-ancient-biblical-manuscripts_codex-sinaiticus-new-te_helen-and-kirsopp-lake/page/n39/mode/1up) is in column two. [John 1:34, folio 247r](https://archive.org/details/per_the-ancient-biblical-manuscripts_codex-sinaiticus-new-te_helen-and-kirsopp-lake/page/n130/mode/1up) is in column four. The overlays use the first hand in John, expand abbreviations, and normalize spelling and punctuation. The correction at the right is a separate reading. [Mark 16:8, folio 228r](https://archive.org/details/per_the-ancient-biblical-manuscripts_codex-sinaiticus-new-te_helen-and-kirsopp-lake/page/n92/mode/1up) appears in the second column.
- The color detail of Mark uses the Commons file credited above. Compare [16:2](https://greeknewtestament.net/mk16-2), [16:3](https://greeknewtestament.net/mk16-3), [16:4](https://greeknewtestament.net/mk16-4), [16:5](https://greeknewtestament.net/mk16-5), [16:6](https://greeknewtestament.net/mk16-6) and [16:8](https://greeknewtestament.net/mk16-8). The region for verse 6 stops after the opening speech formula. The ending in the right column begins partway through verse 8. Ellipses show the gap in the image.
- The modern glosses are Babel’s editorial translations and await independent review. Latin excerpts come from the VulgClementine input above, identified by book, chapter and verse. The Latin is comparative evidence, with no assumption that its translators used these pages. Its Matthew includes Amen and its John reads Filius. Latin punctuation at excerpt boundaries is editorial.
