# Add a language to Babel

Start with two editions of a passage and the question you want to test. Record the originals, dates, source language, editorial interventions and access terms. A partial set of sources is welcome as a research contribution. The interactive chart currently displays three or four columns.

## Keep the reader and the text separate

The reader chooses an interface language and a series of historical editions independently. The query parameter `lang` controls interface strings. The `editions` parameter selects a key in [series.json](../data/series.json). Switching the interface must preserve the evidence, including original spelling and gaps. Glosses are optional and need their own attribution.

## Register a series

1. Choose a language tag and stable edition IDs. The series key groups works for comparison. Document every edition’s language, period, region, text family, source and license in the [source register](SOURCES.md). Supply the readings you can verify rather than assuming a source from the date.
2. Add one entry per edition in [editions.json](../data/editions.json). The array fields are display name, edition date, HTML language tag, credit and an optional source URL. Supply the URL for any source outside the existing providers.
3. Add a series to [series.json](../data/series.json). The first entry is the default. Use the existing shape. `label` names the series in each interface language. `editions` orders the comparisons, `columns` selects three or four distinct editions, and `pair` selects two readings available throughout the sample. Optional `pairs` override that choice for individual topics. Document the order without implying direct descent.
4. Save shareable originals in [research/editions](../research/editions/). Pin each URL and SHA-256 digest in [inputs.json](../data/inputs.json). The standard importer reads Scrollmapper-style JSON named after the edition ID. Other formats need a reader in [extract.py](../scripts/extract.py). Record verse mapping exceptions there. A missing verse stays empty.
5. For page-only editions add `verseOnly` IDs to the series and [transcribe](../data/transcriptions.json) the selected passages. Include the scan URL, local `scan` path, year, exact text and alternate reference where needed. Keep damaged letters and editorial expansions distinct. The entire series then has a common single-verse comparison. Adjacent-verse analysis uses only editions with that context.
6. Extend [alignments.tsv](../data/alignments.tsv) with the exact words in each edition. Enter an empty cell for missing evidence. Add a language-specific reading, comparison axis and positive terms under each topic in [audit.json](../data/audit.json). Have another reader check the original terms, particularly senses that collapse into a single target word.
7. For the Books view, list available complete editions in `openings`. See [book coordinates](../data/book-keys.json) and [the opening verse importer](../scripts/openings.py). Missing books are shown as gaps. Document any unaligned verse boundaries.

Run the [rebuild commands](../README.md#reproduce-the-research), refresh review packets with `python3 scripts/audit.py --output research/review`, then run `python3 scripts/catalog.py` and inspect the diff. Verify a missing passage, a full comparison, an edition switch and a language switch. New writing systems may need typography, text direction or tokenization work. Report those limits alongside the evidence.

## Translate the interface

An interface translation is a separate contribution. The current reader has two locales. Add localized strings and a locale option in [app.js](../public/app.js) and [explore.js](../public/explore.js), supply translated editorial text in the data records and extend [browser checks](../tests/browser.cjs). Keep quotes in the language and spelling of the witness. Support for a new edition series does not depend on translating the interface.
