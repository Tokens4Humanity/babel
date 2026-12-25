# Babel research archive

Open [manuscripts.md](../manuscripts.md) for a passage index, page links and provenance. Research files are public on GitHub. Cloudflare serves only the separate [public directory](../public/).

- [Cross-references](connections/openbible.zip) preserves the 21 December 2026 OpenBible.info data. [Method, attribution and reproduction](../docs/CONNECTIONS.md).
- [Editions](editions/) contains the 18 text inputs as received, including five MorphGNT books, ten Scrollmapper files, two eBible archives and the CrossWire Almeida 1911 module. The [download manifest](../data/inputs.json) pins their sources and checksums. The remaining two entries are external model files. Run `python3 scripts/fetch.py` to prepare a working copy.
- [Scans](scans/) contains research pages from printed books and a photographic facsimile. Pages already present in [the viewer](../public/assets/) and [the film](../film/) have a single copy. The n-numbers are Internet Archive reader positions. Use the catalogue to match them to particular passages.
- [Full scans of the 1681, 1819 and 1828 printings](https://github.com/Tokens4Humanity/babel/releases/tag/research-volumes-2026-12-25) are available as GitHub release downloads.
- [Volume records](volumes.json) preserve the provider’s filenames, links, sizes and digests for complete volumes and search aids. The [OCR directory](ocr/) holds search text, layout data and page indexes. OCR helped locate passages. Read the photographs to check the transcription. The 1681 XML is stored as gzip and hashes to the provider’s XML digest after decompression.
- [Review](review/) contains the current shuffled [packets](review/packets.jsonl) and a separate [key](review/key.json). They are prompts for independent review. No completed independent review is implied. Regenerate with `python3 scripts/audit.py --output research/review`.

Third-party files retain their original terms. Consult the [credits and license register](../docs/SOURCES.md#exact-editions-and-attribution), [Scrollmapper license](../docs/scrollmapper-license.txt) and [GNU GPL](GPL-2.0.txt). Keep private notes and credentials outside this directory.

After adding evidence, run `python3 scripts/catalog.py`, inspect the catalogue and checksum diff, then run `python3 scripts/catalog.py --check`. The checksums cover the stored texts, page images, OCR, annotations, maps, review packets and edition metadata.
