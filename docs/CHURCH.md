# Church and prayer research

## Reading the chart

Babel’s [organization chart](https://babel.tokens4humanity.com/#church) is a snapshot for 25 December 2026. A solid path runs from Rome to a diocesan bishop and then to a local pastor. The bishop has ordinary authority in the diocese. Parish ministry is entrusted locally. Dashed branches indicate service and counsel. The pope and the college of bishops, the Synod, the Curia and the cardinals exercise different functions. The [roles and primary sources](../data/church-roles.json) include the relevant canons. Canon 838 helps explain who approves translations of liturgical books.

The [Curia selection](../data/curia.json) covers the Secretariat of State, 16 dicasteries, three bodies for justice, four economic bodies and two other offices. The named person holds the role printed beside the name. The [Eastern Churches](../data/east.json) have distinct traditions and arrangements for self-government. The conventional 23 entries include complicated cases, especially the Ruthenian jurisdictions and Croatia and Serbia. Latin rules cannot simply be projected onto them. The [historical timeline](../data/church-history.json) selects examples of institutional change. A later legal text cannot by itself establish practice in an earlier century.

## Worldwide index

[Wikipedia contributors, List of Catholic dioceses, revision 1390504464](https://en.wikipedia.org/w/index.php?title=List_of_Catholic_dioceses&oldid=1390504464), 9 December 2026. Babel adapted the six continental lists into a [searchable index](../data/church-atlas.json) under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). The same license applies to the index in the offline bundle. Titles retain the source language. The 3,101 rows link to 3,094 distinct article targets. Some jurisdictions appear in more than one group. The extraction selects linked titles by wording, so it can miss entries or include a historical one. A parent number describes list nesting. A conference heading or provincial grouping cannot establish a chain of command. See canons 436, 447 and 455.

Save the HTML of the linked revision and run `python3 scripts/atlas.py path/to/revision.html` with Beautiful Soup and lxml installed. The extractor records the group number, displayed title, article target and optional parent row number. Check coverage and compare the file before updating a revision.

## Local directories

The [local records](../data/church-parishes.json) include source pages for each entry. Atlanta’s [priest directory](https://archatl.com/about/our-priests/) was grouped by assignment and town for pastors, administrators and parochial vicars. São João da Boa Vista entries follow the diocesan town pages, using parish or shrine headings and named staff. The two featured parishes include additional deacons. These 188 listings are a selection. They do not enumerate all clergy, deacons, staff or vacancies. A person may have multiple assignments. An empty list means no name was extracted.

When sources disagree, record the effective date. At [Immaculate Heart of Mary](https://ihmatlanta.org/parish-clergy) the [December appointment notice](https://georgiabulletin.org/news/2026/12/archbishop-hartmayer-makes-appointment-announcements/) takes effect on 1 January 2027. For [Mogi Guaçu](https://diocesesaojoao.org.br/mogi-guacu-sp/) compare the pastor’s name with the [diocesan curia](https://diocesesaojoao.org.br/curia-diocesana/). Directory entries can change between checks.

[Image references](../data/church-photos.json) pair a remote image with its publication page. The host can change or withdraw a picture. Images remain subject to their own rights and are loaded directly from the publisher. Initials remain available offline. Please supply an identifiable institutional source before attaching a person’s photograph. Do not include private contact details.

## Prayer histories

[Liturgical texts](../data/prayers-liturgy.json) and [devotions](../data/prayers-devotion.json) separate early evidence, attribution, use and subsequent changes. Evidence for one line of a prayer does not date the entire modern text. A reported origin, church approval, spread of a devotion and a mandate to recite it are distinct claims. Each dated entry has its own citations.

These summaries and directory extractions are AI-assisted and open to correction. To expand the research, cite the particular passage, edition, decree or dated appointment. Preserve uncertainty and identify the tradition and location. Add the record and its source list, then run `python3 scripts/bundle.py`, `python3 scripts/catalog.py` and `python3 tests/check.py`. The [research catalog](../manuscripts.md#church-and-prayers) indexes the underlying sources.
