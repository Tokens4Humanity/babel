# Bible cross-references

[Explore the map](https://babel.tokens4humanity.com/#connections) · [Genesis 1:1 → John 1:1–3](https://babel.tokens4humanity.com/#connections/gen/1/1/john) · [Download the full chart](../public/assets/connections.png)

## Two different datasets

[Chris Harrison and Christoph Römhild](https://www.chrisharrison.net/index.php/Visualizations/BibleViz) began their collaboration in 2007. Their graphic displays 63,779 cross-references collected by Römhild. Harrison describes an image without a caption. Interpretive captions circulating with it are separate claims. Babel uses their published design principles and draws a new chart from independently available data. Neither their artwork nor a reconstruction of their particular list is included.

[OpenBible.info](https://www.openbible.info/labs/cross-references/) provides the [source ZIP](https://a.openbible.info/data/cross-references.zip) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Its account identifies the Treasury of Scripture Knowledge as the main contributor and describes other inputs to the initial votes. The [archived copy](../research/connections/openbible.zip) was retrieved on 25 December 2026. Its text header dates it to 21 December 2026. SHA-256 `eb555c29fd4e27c1c6bde5c8271a20147e834ba9dcdba93101ae8b36aca49192`. The online file can change.

Babel retains **344,799 directed rows** including negative and zero votes. Each row has a source verse, a target verse or passage, and a vote score. There are 88,150 passage ranges and 15,115 rows whose endpoints start in the same chapter. Reversing a link can produce a separate record. The count depends on editorial selection, grouping and direction. It cannot measure agreement among authors or establish inspiration. A proposed link needs individual research into dating, wording, possible quotations, translation and context.

## From coordinates to arcs

1. Place the 1,189 chapters of the 66-book King James order at equal intervals. Use the [archived KJV](../research/editions/KJV.json) to count 31,102 verses. Each bar grows downward in proportion to its chapter length. Psalm 119 has 176 verses. Alternating tones distinguish books. Genesis and Matthew are white.
2. Connect the centres of the source and first target chapters with a semicircle. Its radius is half their separation. Color interpolates across a spectral palette by absolute chapter distance. A same-chapter link receives a minimum radius so it can be seen. Ranges stay intact in the reader, even across books.
3. The rows occupy 143,180 distinct unordered chapter pairs. At each pair, the renderer raises the number of overlapping links to the power 0.9 and accumulates their light. Tone mapping keeps crowded intersections visible. Filters adjust exposure for legibility. Brightness cannot be used to compare counts across views.
4. The reader sorts by source verse and then by descending vote score within a verse. Votes do not determine the geometry. Clicking an overlapping curve opens the first matching record in this order. Use filters and the arrows to reach other rows. Selecting a chapter bar limits the source chapter. The destination filter uses the first verse of the target range.
5. The URL fragment stores the source book, chapter, verse, destination book and optional zero-based position in the filtered ordering. Empty fields mean all. Positions are specific to the snapshot. For a durable citation, include both verse addresses and the snapshot date.

## Reading editions

The graph always uses the same reference coordinates. The reader offers the [King James module](https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=KJV) and [Bíblia Livre](https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=PorBLivre). These are separate readings of the coordinates. OpenBible's displayed English Standard Version text is outside this dataset. Switching editions changes the displayed wording and leaves the graph intact. Individual verse boundaries can differ. The reader includes no automated renumbering or translations.

- King James text distributed by CrossWire Bible Society © 2003–2023, [GPL](../research/GPL-2.0.txt). See the [edition register](SOURCES.md#exact-editions-and-attribution) for territory and text notes.
- [Bíblia Livre](../research/editions/PorBLivre.json) by Diego Santos, Mario Sérgio and Marco Teles, [CC BY 3.0 Brazil](https://creativecommons.org/licenses/by/3.0/br/). Both archived texts come via [Scrollmapper](https://github.com/scrollmapper/bible_databases/tree/59b18c5af5845728c275d5b7178ad0d024172b1f/formats/json). Babel extracts and reindexes their verse strings without rewriting the text.
- The source uses 3 John 15 in five records. The King James module ends at 14 and Bíblia Livre supplies an empty slot at 15. The reader flags the missing number. Bíblia Livre also leaves Psalm 46:3 empty and numbers Revelation 12:18 separately. Chapter bar lengths always follow the King James module.

## Reproduce offline

Use Python 3 and Node.js 20 or newer. From the repository root run `python3 scripts/connections.py`, followed by `python3 scripts/catalog.py` and `python3 tests/check.py`. No requests to the source site are needed. The [packer](../scripts/connections.py) validates the archive and every verse coordinate. Each row in [reference-data.js](../public/reference-data.js) occupies eight bytes before Base64 encoding. Three little-endian unsigned 16-bit integers give zero-based source, target start and target end offsets. A signed 16-bit integer carries the score. The two reader files are separate ordered arrays. The browser only requests the map data on this page and loads the selected reading edition on demand.

The [rasterizer](../public/arcs.js) powers both the interactive canvas and the 3,600 × 2,016 PNG. The [interface](../public/connections.js) handles filtering and selection. With Playwright and Chrome installed, run `node tests/connections.cjs` to check desktop, touch, direct links, edition changes and missing coordinates.
