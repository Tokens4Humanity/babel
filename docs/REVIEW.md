# Review a cross-reference

Babel’s initial [51 classifications](../data/relations.json) are provisional AI-assisted research judgments. They have not received independent scholarly review. OpenBible votes measure a reader’s judgment about a link. Votes in the interpretation viewer belong to individual Stack Exchange answers. Neither determines the evidence label.

## Pick the next pair

Start with the [queue of citations awaiting classification](../research/review/citation-queue.csv). Each has a note identifying the source passage. The first release starts with 39 such pairs. Confirm that the citation covers the exact verse boundaries before assigning a category.

Run `python3 scripts/review_queue.py` to reproduce this queue. For a wider batch run `python3 scripts/review_queue.py --book matt --limit 25`. [Book IDs](../data/book-keys.json) use lower case. The wider queue starts with documented directions and then follows archive order. Reciprocal matches appear once. Without a direction source the columns simply locate the passages. Keep ranges intact. Flag ranges for individual research before assigning a single-verse label.

## Decide what the text supports

| Label | Evidence needed |
| --- | --- |
| A · Explicit quotation | Identify a quotation signal and matching language in the earlier text. Specify the textual tradition and boundaries. |
| B · Strong parallel | Cite distinctive shared language or structure and a specialist discussion or annotated edition. Explain any uncertainty over direction or common ancestry. |
| C · Possible allusion | Describe a specific echo and a plausible competing explanation. |
| D · Person or event | Identify a shared referent. Similar names alone can mislead. |
| E · Shared theme | State the interpretive theme and why these specific verses illustrate it. |

These describe different relationships. Leave unsettled pairs open. Never assign E by elimination. For instance, [Isaiah 2:4](https://bible.usccb.org/bible/isaiah/2) and [Micah 4:3](https://bible.usccb.org/bible/micah/4) share a sequence of images. This supports a close parallel while leaving open who borrowed from whom or whether both drew on older material.

## Submit evidence

1. Read the surrounding passage. Compare the original languages, textual variants, alternate verse numbering and relevant ancient translations. Identify exactly which witness supports the proposed label. Record the source URL and section.
2. Open a pull request with one entry per exact pair in [relations.json](../data/relations.json). Include both IDs, the category, a short reason in each interface language, the citation title and direct URL. If working in one language, ask for help with the other in the pull request. Discuss disagreement in the review. Document direction separately in [citations.json](../data/citations.json) when supported by a specific archived WEB note.
3. Ask a second reader to check the source, evidence category and direction independently. Record their assessment in the pull request. Leave the proposal open if unresolved.
4. Rebuild with `python3 scripts/connections.py`, `python3 scripts/review_queue.py > research/review/citation-queue.csv`, and `python3 scripts/catalog.py`. Run `python3 tests/check.py` and `node tests/connections.cjs`. Update documented coverage and count assertions when the review set changes.
