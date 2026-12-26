# Babel · Introduction

[Watch Babel](https://babel.tokens4humanity.com/Babel.mp4) · 2 min 8 s · [Legendas em português](Babel.pt-BR.srt)

The film is silent. The English captions are part of the picture. The optional subtitle file adapts them for Brazilian Portuguese. The film follows the visual format of [Project Giza](https://x.com/igmarinelli/status/2135366281561854232). The illustrations, camera moves, charts and page turn were made for Babel.

## Reading the evidence

The opening book is an illustration of a modern collection of facsimiles. The leaves come from separate places in Codex Sinaiticus. Their order, the binding, the title page and the warm tint are design choices. The three full pages and the magnified details that follow are reproductions. All three are from the same fourth-century manuscript. We cannot recover a first draft simply by following the next surviving copy. A second-century quotation can preserve a reading missing from a fourth-century manuscript.

### From the page to the printed text

| Time | What to look for | Evidence |
| --- | --- | --- |
| 0:00–0:13 | Matthew 6:13, Mark 16:8 and John 1:34 | Helen and Kirsopp Lake, 1911 photographic facsimile. [202v](https://archive.org/details/per_the-ancient-biblical-manuscripts_codex-sinaiticus-new-te_helen-and-kirsopp-lake/page/n39/mode/1up), [228r](https://archive.org/details/per_the-ancient-biblical-manuscripts_codex-sinaiticus-new-te_helen-and-kirsopp-lake/page/n92/mode/1up), [247r](https://archive.org/details/per_the-ancient-biblical-manuscripts_codex-sinaiticus-new-te_helen-and-kirsopp-lake/page/n130/mode/1up). The Mark plate is stored here as mark.jpg. The other plates are in [public/assets](../public/assets/). |
| 0:13–0:23 | The first hand and a correction in the margin | [John 1:34 apparatus](https://greeknewtestament.net/jn1-34), including Sinaiticus and Vaticanus. The Greek labels give normalized forms. The marginal mark abbreviates “Son.” Only Sinaiticus is pictured. |
| 0:23–0:33 | Two endings of the Lord’s Prayer | [Matthew 6:13 apparatus](https://greeknewtestament.net/mt6-13) and [Stephanus, 1550](https://biblehub.com/texts/matthew/6-13.htm). The continuous English is Babel’s rendering. “The evil one” is another reading. |
| 0:33–0:50 | A Gospel ends at verse 8 in one copy. An earlier writer quotes verse 19. | [Color photograph](https://commons.wikimedia.org/wiki/File:Shorter_ending_of_Mark_16_from_Codex_Sinaiticus.png), [Mark 16:8](https://greeknewtestament.net/mk16-8), [Stephanus at 16:9](https://biblehub.com/texts/mark/16-9.htm) and [16:20](https://biblehub.com/texts/mark/16-20.htm), [Irenaeus, Against Heresies III.10.5](https://www.newadvent.org/fathers/0103310.htm). The swipe is an editorial English overlay. The timeline orders the evidence. Its spacing is schematic. |

See the [full readings](../docs/READINGS.md), [region map](../data/folios.json) and [image credits](../docs/SOURCES.md#manuscript-overlays). The English glosses invite independent review.

### What changes in translation?

The [edition register](../docs/SOURCES.md), [verse texts](../data/passages.json), [word alignments](../data/alignments.tsv) and [lexicon](../lexicon.md) document these comparisons. Dates label the texts used here. The connections show which words appear in corresponding passages. They do not establish which edition a translator consulted or how often a meaning occurred.

| Time | Evidence |
| --- | --- |
| 0:50–1:01 | Matthew 5:22, Acts 2:27 and Psalm 16:10. King James (1769 text) and World English Bible Classic. The first column uses transliterated Greek and Hebrew headwords. Acts echoes the psalm. |
| 1:01–1:08 | [Webster, 1828, hell](https://webstersdictionary1828.com/Dictionary/hell), senses 1 and 2, paraphrased. |
| 1:08–1:16 | Matthew 16:18 and Acts 19:32, King James. Both use forms of ἐκκλησία in the Greek. |
| 1:16–1:23 | Matthew 3:8, Wycliffite, Geneva and King James. The Greek label is the lemma for μετανοίας. |
| 1:23–1:29 | John 1:29, Wycliffite and King James. The contrast is grammatical. The two forms alone cannot establish a change in doctrine. |
| 1:29–1:39 | Romans 3:22, King James and American Standard. See [the competing interpretations](../lexicon.md#whose-faith--πίστις). |

### When the same English words sound different

The two examples below supplement the film. They are outside the twenty passages scored in the web application. Both use the same [King James](https://raw.githubusercontent.com/scrollmapper/bible_databases/59b18c5af5845728c275d5b7178ad0d024172b1f/formats/json/KJV.json) and [American Standard](https://raw.githubusercontent.com/scrollmapper/bible_databases/59b18c5af5845728c275d5b7178ad0d024172b1f/formats/json/ASV.json) files as the application. The [manifest](../data/inputs.json) pins their hashes. Dictionary senses illustrate a contrast in usage. They do not date a change or imply that earlier readers knew only one sense.

- **1:39–1:46.** [1 Thessalonians 4:15](https://biblehub.com/1_thessalonians/4-15.htm). The older sense of “prevent” is “go before.” The American Standard Version uses “precede.” Compare [Webster, 1828](https://webstersdictionary1828.com/Dictionary/prevent), senses 1 and 6, with [Merriam-Webster](https://www.merriam-webster.com/dictionary/prevent).
- **1:46–1:53.** [Philippians 1:27](https://biblehub.com/philippians/1-27.htm). [Webster, 1828](https://webstersdictionary1828.com/Dictionary/conversation) quotes this passage under conduct. [Merriam-Webster](https://www.merriam-webster.com/dictionary/conversation) marks that sense obsolete.
- **1:53–2:08.** [Explore the pages](https://babel.tokens4humanity.com/manuscripts) or [contribute a reading](https://github.com/Tokens4Humanity/babel).

Sources checked 25 December 2026. [Font credits and terms](../docs/SOURCES.md#model-and-visual-material) include Source Serif 4. The system fonts used for rendering were Helvetica Neue and Times New Roman.

## Render locally

Run from the repository root with Node.js 22 or later, npm and FFmpeg with libx264. The script runs offline after installation. Font substitutions on other systems can affect spacing.

```sh
mkdir -p raw/movie raw/review
npm install --prefix raw/movie --no-save @napi-rs/canvas@0.1.80
export NODE_PATH="$PWD/raw/movie/node_modules"
node film/render.cjs preview 2.8 19 36 58 74 95 104 111 126
node film/render.cjs raw/Babel.mp4
ffmpeg -i raw/Babel.mp4 -an -c:v libx264 -preset medium -crf 24 -movflags +faststart raw/Babel-web.mp4
```

The preview command writes a contact sheet to `raw/review/film.png`. Use up to four times in seconds to also write individual full-size frames. Set `FFMPEG` if the executable is outside your path. The master has 3,072 frames at 1920 × 1080 and 24 fps. No audio track is included.

## The Catholic Church

[Watch the 27-second tour](https://babel.tokens4humanity.com/Church.mp4). A single silent camera move starts with the whole directory, crosses the Roman Curia and follows records in Atlanta and São João da Boa Vista, including Immaculate Heart of Mary and Paróquia Imaculada Conceição. The wide view shows scale. The close views make names readable.

The [capture script](chart-data.cjs) reads the site's chart model and portrait images. The [renderer](chart.cjs) expands the groups and arranges them in columns for the camera. The December 2026 snapshot contains 6,173 distinct people, including emeriti. Multiple listings may describe one person. See [directory methodology](../docs/CHURCH.md), [photograph credits](../data/church-photos.json) and [cardinal portraits](../data/church-cardinals.json).

With Chrome, Node.js and FFmpeg installed, run the following from the repository root. Set BABEL_URL to a preview URL ending in a slash to capture an unpublished revision.

```sh
npm install --prefix raw/movie --no-save playwright @napi-rs/canvas
export NODE_PATH="$PWD/raw/movie/node_modules"
node film/chart-data.cjs
node film/chart.cjs raw/Church.mp4
```
