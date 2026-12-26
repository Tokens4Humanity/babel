# Contribute to Babel

Anyone can start with one passage and one question. Readers, translators, historians and programmers all have a place here. No academic credentials or coding experience are needed to [open an issue](https://github.com/Tokens4Humanity/babel/issues/new/choose).

## Propose new research

Tell us which text you want to explore, where to start reading and why the question matters today. A photograph, shelfmark, catalog entry or link to a trustworthy edition helps another person follow your lead. If you have only the question, bring it anyway.

For example, compare two translations of 仁 in the *Analects*. Which words do they use, and what would a leader do differently under each reading? A proposal can cover a scripture, a philosophical dialogue, a legal text or a tradition we have yet to consider.

## Challenge a reading

1. Identify the passage and edition. A page, folio, column or verse number helps.
2. Describe what you see in the source. Identify a later correction separately. Flag any letters you have supplied or expanded.
3. Give your interpretation and the strongest alternative you know. Tell us which evidence would help decide between them.
4. Link sources and note their reuse terms. If a scan cannot be redistributed, cite the catalog record instead. Keep personal notes and confidential material out of public issues and pull requests.

We welcome disagreement. Be specific about the evidence and respectful of the people and communities who read these texts. An AI suggestion can be a question worth investigating. Please identify the tool and check the wording against a cited source.

## Compare historical records

Use **BC** and **AD** in English and **AC** and **DC** in Brazilian Portuguese. Put the uppercase label after the date, without periods, as in *250 BC–68 AD* and *250 AC–68 DC*. Keep the original wording of quotations, transcriptions and source titles.

Lead each history view with a question and two concise, dated readings. Use **Before** and **After** for a documented change. Use **Earlier account** and **Later account** for independent witnesses. Show parallel traditions by name, without a directional arrow. Keep uncertain dates visible and distinguish an estimated composition from a surviving copy.

Use the [shared timeline](public/history.js) and put the full passage, source links and alternative readings under **Evidence and sources**. The [comparisons](data/history-pairs.json) point to the source records by ID. Keep the pairs in order of the later record and check both sort directions, both themes and narrow screens with [the history tests](tests/timelines.cjs).

## Keep images available

Serve every displayed image from `public/assets/`, including manuscripts, maps and portraits. Preserve the publisher page and original URL in the research record for attribution. Check the reuse terms before publishing. See [image preservation](docs/CHURCH.md#image-preservation) for the Church import process.

## Keep pages discoverable

Use a permanent path for each research page. Reserve fragments for destinations within a page. Describe the specific subject and evidence in the title and description. Follow the [Babel indexing skill](.agents/skills/babel-indexing/SKILL.md) and [release notes](docs/DEPLOYMENT.md#page-indexing).

On a fresh clone, run `git config --local core.hooksPath .githooks` to check staged files before every commit. If you already use custom hooks, call `.githooks/pre-commit` from your existing hook. GitHub also runs the checks on pushes and pull requests.

## Change the project

Fork the repository, create a branch, and open a pull request describing what you changed and how you checked it. Small corrections are welcome.

| Change | Where to start |
| --- | --- |
| An edition series in another language | [Adding a language](docs/LANGUAGES.md) and [edition series](data/series.json) |
| A dating proposal, manuscript or historical list | [Method and submission guidance](docs/CHRONOLOGY.md), [composition dates](data/book-dates.json) and [witness records](data/book-evidence.json) |
| A book, grouping or alternate order | [Collection map](data/collections.json), [book coordinates](data/book-keys.json) and [opening samples](scripts/openings.py) |
| A historical source or a challenge to a claim | [Evidence records](data/evidence.json) and [source notes](docs/SOURCES.md) |
| A manuscript reading or gloss | [witnesses.json](witnesses.json) and [the reading notes](docs/READINGS.md) |
| A date or historical claim | [history.json](history.json) and [history.md](history.md) |
| A word or alternative meaning | [lexicon.json](lexicon.json) and [lexicon.md](lexicon.md) |
| A highlighted phrase | [alignments.tsv](data/alignments.tsv), [method](docs/METHOD.md) and [analysis script](scripts/measure.py) |
| A new source or different tradition | [Source register](docs/SOURCES.md), [input manifest](data/inputs.json) and [extractor](scripts/extract.py) |
| A visual or interaction change | [public/](public/) and [browser checks](tests/browser.cjs) |

Keep the wording of quotations intact. Supply both interface translations when possible, or flag where you need help. Record every source next to the claim it supports. Include shareable primary files in [research/](research/) and register them in [manuscripts.md](manuscripts.md) with `python3 scripts/catalog.py`. Check the generated links and any changes to the checksums. If a new text uses a different way of locating passages, describe that convention instead of forcing it into biblical chapter and verse numbers.

Run these commands from the repository root after changing editorial data.

~~~sh
python3 scripts/bundle.py
python3 tests/check.py
node scripts/pages.mjs
node scripts/pages.mjs --check
~~~

Commit the regenerated public/library.js with its inputs. For changes to passages or alignments, first [rerun the analysis](README.md#reproduce-the-research). Update the sample checks when extending coverage. For interface changes, test the affected interactions and attach desktop and phone screenshots. You can open public/index.html directly without Cloudflare access.

All committed files are public. Keep restricted working notes in the ignored private/ directory and downloaded source archives in raw/. Review the public bundle before submitting. The contributor workflow needs no deployment credentials.
