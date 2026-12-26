# Bible cross-references

[Explore the map](https://babel.tokens4humanity.com/bible/connections) · [Genesis 1:1 and John 1:1–3](https://babel.tokens4humanity.com/bible/connections/gen?chapter=1&verse=1&to=john) · [Download the full chart](../public/assets/connections.png)

## Two different datasets

[Chris Harrison and Christoph Römhild](https://www.chrisharrison.net/index.php/Visualizations/BibleViz) began their collaboration in 2007. Their graphic displays 63,779 cross-references collected by Römhild. Harrison describes an image without a caption. Interpretive captions circulating with it are separate claims. Babel uses their published design principles and draws a new chart from independently available data. Neither their artwork nor a reconstruction of their particular list is included.

[OpenBible.info](https://www.openbible.info/labs/cross-references/) provides the [source ZIP](https://a.openbible.info/data/cross-references.zip) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Its account identifies the Treasury of Scripture Knowledge as the main contributor and describes other inputs to the initial votes. The [archived copy](../research/connections/openbible.zip) was retrieved on 25 December 2026. Its text header dates it to 21 December 2026. SHA-256 `eb555c29fd4e27c1c6bde5c8271a20147e834ba9dcdba93101ae8b36aca49192`. The online file can change.

## Which way does a citation run?

The [archive](../research/connections/openbible.zip) retains 344,799 directed rows and their votes. The reader and poster count **314,921 distinct connections** after merging 29,878 exact reciprocal pairs. We treat whole endpoints as units. A link to John 1:1–3 covers a different passage from a link to John 1:1. Partial overlaps remain separate. The original data includes 88,150 ranges and 15,115 rows whose endpoints begin in the same chapter.

The [citation register](../data/citations.json) records selected pairs where a later passage uses the earlier text. The build checks each direction against a specific cross-reference note in the [archived World English Bible](../research/editions/web.zip). The initial 76 cases are a curated subset. These are editorial judgments about textual reuse. They leave open which physical copy or textual tradition the author used. A vote score, chronology or similar vocabulary alone cannot identify a quotation. A higher score would have selected the reverse direction in 20 of the 76 cases.

- [Matthew 4:4](https://ebible.org/eng-web/MAT04.htm#V4) introduces a quotation of [Deuteronomy 8:3](https://ebible.org/eng-web/DEU08.htm#V3). See Γέγραπται in the [Greek transcription](../research/editions/61-Mt.txt), verse code 010404. Opening either record shows Matthew citing Deuteronomy.
- [Hosea 11:1](https://ebible.org/eng-web/HOS11.htm#V1) looks back to Israel in Egypt. [Matthew 2:15](https://ebible.org/eng-web/MAT02.htm#V15) reuses the line in the story of Jesus. [Research on Matthew’s use of Exodus traditions](https://hts.org.za/index.php/hts/article/view/10693/28420) discusses this interpretation. Establishing reuse does not establish a prediction or the author's intent to deceive.
- The archive links [Jeremiah 31:31](https://ebible.org/eng-web/JER31.htm#V31) to [Hebrews 9:15](https://ebible.org/eng-web/HEB09.htm#V15) in only one direction. Both speak of a new covenant. The entry records an editor’s association. [Hebrews 8:8–12](https://ebible.org/eng-web/HEB08.htm#V8) actually quotes a longer section of Jeremiah.

One-way entries in the index can be misleading. Of 31,116 single-verse links from Old Testament to New Testament, 4,021 have exact reverse rows, 1,815 more have a reverse range containing the Old Testament verse, and 25,280 have neither. This checks only rows starting at the exact New Testament verse. It leaves out links from neighboring verses, including the end of a quotation. The [audit](../tests/check.py) runs offline.

## From coordinates to arcs

1. Place the 1,189 chapters of the 66-book King James order at equal intervals. Use the [archived KJV](../research/editions/KJV.json) to count 31,102 verses. Each bar grows downward in proportion to its chapter length. Psalm 119 has 176 verses. Alternating tones distinguish books. Genesis and Matthew are white.
2. Connect the centres of the source and first target chapters with a semicircle. Its radius is half their separation. Color interpolates across a spectral palette by absolute chapter distance. A same-chapter link receives a minimum radius so it can be seen. Ranges stay intact in the reader, even across books.
3. The rows occupy 143,180 distinct unordered chapter pairs. At each pair, the renderer raises the number of overlapping links to the power 0.9 and accumulates their light. Tone mapping keeps crowded intersections visible. Filters adjust exposure for legibility. Brightness cannot be used to compare counts across views.
4. For a reciprocal pair, either starting point finds the same result. Only a documented citation receives an arrow from the citing text toward its source. Unresolved pairs default to collection order. The reader sorts by the matching verse and then by its descending vote score. Votes do not determine the geometry. Clicking an overlapping curve opens the first matching record in this order. Use filters and the arrows to reach other rows. Selecting a chapter bar limits the source chapter. The destination filter uses the first verse of the target range.
5. The URL path identifies the source book. Query parameters store chapter, verse, destination book, optional zero-based position, classification and date filter. Omitted filters mean all. Positions are specific to the snapshot. For a durable citation, include both verse addresses and the snapshot date.

## Reading editions

The graph always uses the same reference coordinates. The reader offers the [King James module](https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=KJV) and [Bíblia Livre](https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=PorBLivre). These are separate readings of the coordinates. OpenBible's displayed English Standard Version text is outside this dataset. Switching editions changes the displayed wording and leaves the graph intact. Individual verse boundaries can differ. The reader includes no automated renumbering or translations.

- King James text distributed by CrossWire Bible Society © 2003–2023, [GPL](../research/GPL-2.0.txt). See the [edition register](SOURCES.md#exact-editions-and-attribution) for territory and text notes.
- [Bíblia Livre](../research/editions/PorBLivre.json) by Diego Santos, Mario Sérgio and Marco Teles, [CC BY 3.0 Brazil](https://creativecommons.org/licenses/by/3.0/br/). Both archived texts come via [Scrollmapper](https://github.com/scrollmapper/bible_databases/tree/59b18c5af5845728c275d5b7178ad0d024172b1f/formats/json). Babel extracts and reindexes their verse strings without rewriting the text.
- The source uses 3 John 15 in five records. The King James module ends at 14 and Bíblia Livre supplies an empty slot at 15. The reader flags the missing number. Bíblia Livre also leaves Psalm 46:3 empty and numbers Revelation 12:18 separately. Chapter bar lengths always follow the King James module.

## Reproduce offline

Use Python 3 and Node.js 20 or newer. From the repository root run `python3 scripts/connections.py`, followed by `python3 scripts/catalog.py` and `python3 tests/check.py`. No requests to the source site are needed. The [packer](../scripts/connections.py) validates the archive and every verse coordinate. Each row in [reference-data.js](../public/reference-data.js) occupies eight bytes before Base64 encoding. Three little-endian unsigned 16-bit integers give zero-based source, target start and target end offsets. A signed 16-bit integer carries the score. Separate maps keyed by row retain reverse scores and reviewed citation evidence. The two reader files are separate ordered arrays. The browser only requests the map data on this page and loads the selected reading edition on demand.

The [rasterizer](../public/arcs.js) powers both the interactive canvas and the 3,600 × 2,016 PNG. The [interface](../public/connections.js) handles filtering and selection. With Playwright and Chrome installed, run `node tests/connections.cjs` to check desktop, touch, direct links, edition changes and missing coordinates.

## Evidence filters

The [first review](../data/relations.json) classifies 51 pairs. Each has a reason and a source. The starting view shows every link. Individual filters show 37 explicit quotations (A) and three strong parallels (B). Further filters show three possible allusions (C), four links through a person or event (D), and four thematic links (E). These categories describe the relationship. No numerical probability is implied. Selections favor conspicuous examples and cannot estimate proportions across the entire corpus.

Direction and classification have independent evidence. The 76 directed citation checks can overlap the 51 reviewed pairs. They must never be added as independent discoveries. Open [the entire archive](https://babel.tokens4humanity.com/bible/connections) for the broadest view. Legacy links to a specific passage also include unclassified matches. A filtered URL can append a class code and signed year to the five fields described above.

The optional year filter compares the upper end of each book’s [estimated composition interval](CHRONOLOGY.md) with the selected year. It cannot date an individual sentence, prove that a copy circulated in that year, or date a relationship recognized by a later reader.
