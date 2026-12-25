# Babel

**[English](#read-a-passage) · [Português do Brasil](#ler-uma-passagem) · [Source register](docs/SOURCES.md)**

Babel is a Tokens4Humanity project for studying how ancient texts travel through manuscripts, translations and changing languages. This first study covers 11 biblical passages, five groups of words and three Greek textual variants. It runs offline in a browser. Open **index.html** from a checkout or [download the repository](https://github.com/Tokens4Humanity/babel/archive/refs/heads/main.zip) and unzip it first.

![Babel compares three terms across Geneva, the King James Version and the World English Bible](docs/preview.png)

## Read a passage

1. Open **Manuscripts** and choose Mark. Read the continuous Greek, switch on word spacing, then look for ΓΑΡ near the top of the second column of the scan. Reveal the gloss and the 1550 printed reading. The date of a physical copy cannot establish the date of every reading it contains.
2. In **Translations**, follow *Hades* through Acts 2:27 and *Sheol* through Psalm 16:10. One passage quotes the other. In these examples the KJV uses “hell” twice, while the WEB distinguishes them. This is observable evidence of a shared English label. Whether a reader imagined one destination is an open question.
3. Choose **Church**, then Matthew 16:18. Compare the source and KJV. Open **Check the alignment** to see how easily a modern model confuses “gates” and “church” in the same verse.
4. Choose a heatmap cell to read both verses. Compare the control with the target hidden. A shift in spelling, sentence structure or underlying Greek can change a score even when the sense stays close.

The app defaults to English. **PT-BR** switches the interface, history, explanations and manuscript glosses to Brazilian Portuguese. Historical quotations remain in their source languages. Choose **Bíblia Livre** in a comparison column to read a Portuguese translation.

## Ler uma passagem

Abra **index.html** e selecione **PT-BR**. Em **Manuscritos**, escolha Marcos e experimente ler o grego sem espaços. Compare a reprodução com o fim do Evangelho no Códice Sinaítico. Depois revele a leitura impressa em 1550. Uma cópia posterior pode preservar uma tradição mais antiga.

Em **Traduções**, escolha **Igreja** e compare Mateus 16:18 com Atos 19:32. Selecione **Bíblia Livre** para ler em português. Abra **Conferir o alinhamento** para verificar as sugestões do modelo. As cores indicam diferenças calculadas pelo modelo. Elas não comprovam que o significado ou a crença mudou. Os textos históricos mantêm o idioma e a grafia das fontes.

## Evidence and limits

- [Readings](docs/READINGS.md) compare specific copies and printed texts. The continuous Greek is a normalized exercise. Only Mark has a facsimile in this study. No surviving manuscript can give direct access to an author's first draft or a first reader's experience.
- [History](history.md) separates milestones from modern electronic editions. [Lexicon](lexicon.md) records alternative interpretations and compares English dictionary entries from 1828 and today.
- [Sources and licenses](docs/SOURCES.md) document text, images, fonts, model and transformations. [Method](docs/METHOD.md) describes the calculations, known mistakes and a protocol for independent review.
- This is a purposive pilot. It cannot date a doctrinal shift, measure its prevalence, reconstruct a family tree or establish a translator’s motives. The examples, glosses and annotations were assembled with AI assistance. They await independent specialist review.

## Reproduce the study

Opening the app needs no server, account, model or API key. To check the shipped sample from the project root, run the following with Python 3.9 or later.

~~~sh
python3 tests/check.py
python3 scripts/audit.py
~~~

The second command exports shuffled annotation packets to an ignored directory. For a full rebuild use Python 3.12 and curl. The pinned analysis inputs take about 225 MB before installing dependencies.

~~~sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python scripts/fetch.py
.venv/bin/python scripts/extract.py
.venv/bin/python scripts/measure.py
.venv/bin/python scripts/bundle.py
.venv/bin/python tests/check.py
~~~

The fetch script checks all 18 digests. eBible regenerates archives, so the script stops on upstream changes. The checked-in passage files are sufficient to rerun measurements with just the model and tokenizer in raw/. Regenerate library.js after changing data. To exercise the UI with Google Chrome installed, run `npm install --no-save --package-lock=false playwright`, then `node tests/browser.cjs`. Screenshots go to raw/review/.

## Extending Babel

A new tradition can supply its own text importer, source identifiers, contextual units, variant witnesses, glosses, and term alignments. Keep a quoted passage distinct from its source and identify shared textual ancestry. Document each normalization and use an explicit gap where evidence runs out. The current book mapping, lookup identifiers and English comparison sequence are specific to this biblical pilot.

Original software is under [Apache 2.0](LICENSE). Third-party texts, annotations, images and fonts retain [their own terms](docs/SOURCES.md), including the [Scrollmapper notice](docs/scrollmapper-license.txt).
