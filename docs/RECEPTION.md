# From a text to its readers

## Authorship

[Authors](https://babel.tokens4humanity.com/#authors) covers the 73 books in the current union of collections. Each [record](../data/authors.json) separates the received name from internal testimony and historical argument. A named narrator, an attributed title, an editor, the author of an embedded letter, a translator and the hand that copied a codex can all be different people. A date for a whole book need not date any individual contribution. Compare each claim with the sources linked at the end of that entry. A traditional attribution may preserve genuine information. Its age and independence also need to be established.

## Interpretation

[Search](https://babel.tokens4humanity.com/#interpret) follows the 66 books of the [reference readers](CONNECTIONS.md#reading-editions). Use a verse address or a contiguous phrase from the displayed edition. Search ignores accents, case and punctuation. It works one verse at a time. Full results are available by narrowing the query when over twelve verses match.

The [five discussions](../data/interpretations.json) are a deliberately small convenience sample. They cover citations, grammar and divine titles. We selected individual arguments to illustrate differing approaches. One answer may discuss several readings and some answers were left out. A selection does not measure agreement among scholars or among religious communities.

The [Stack Exchange API](https://api.stackexchange.com/docs/answers-on-questions) returned [answer](https://api.stackexchange.com/docs/types/answer) IDs, authors, licenses and scores on 25 December 2026. Recheck with [the five questions](https://api.stackexchange.com/2.3/questions/165;63937;81512;13375;8331/answers?site=hermeneutics&sort=votes&order=desc&pagesize=100). Scores can fall or rise. A minimum net score of three is a transparent display preference. Select all to include lower scores. Voting takes place on Biblical Hermeneutics Stack Exchange. We have no measure of voter independence or of how many people read each post.

Each credited summary and its translation adapt the linked answer under the license shown alongside it, [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) or [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). [Stack Exchange licensing](https://stackoverflow.com/help/licensing) applies to these adaptations. The repository code license does not supersede these terms.

## Homily and Mass

Follow [the history of preaching](https://babel.tokens4humanity.com/#homily), [the Roman order](https://babel.tokens4humanity.com/#homily/guide) and [the history of replies](https://babel.tokens4humanity.com/#homily/history). The [register](../manuscripts.md#homily-and-mass) identifies the source for every step and event. Compare historical accounts with the rules in force at a specific time and place. A direction in a missal can tell us what was prescribed. To establish what happened we need independent testimony or a recording.

- The ordinary is the recurring framework. Readings, propers, intercessions, music, choices within the rite and the homily vary. Rubrics direct actions and name participants. The [General Instruction §§34–35, 45, 65–66](https://www.usccb.org/prayer-and-worship/the-mass/general-instruction-of-the-roman-missal/girm-chapter-2) explains dialogue, acclamations, silence and preaching.
- The [52 steps](../data/mass-order.json) give an original guide to one family of Roman Rite celebrations with people present. Some are alternative or optional. Examples preserve local wording. A reader, a deacon, one communicant and the whole congregation have different parts. A Mass for a particular sacrament, day or community can have additional rites.
- [Gahan’s server guide](../public/gahan.txt) and [the Ordinary](../public/gahan-ordinary.txt) were extracted from the [electronic transcription of the 1844 manual](https://www.gutenberg.org/files/62988/old/62988-h/62988-h.htm#Page_330). Their headers record the HTML digest, page intervals, speaker conventions, omissions and apparent errors awaiting comparison with the [scan](https://archive.org/details/CompleteManualOfCatholicPiety/page/n5). Preserve the distinction between an English rendering printed for the reader and the language used at the altar.
- The [service directory](https://babel.tokens4humanity.com/#homily/texts) links to the issuing institutions. For a dated example compare the Vatican Christmas 2024 booklet with the homily and recording. Separate sermon texts also accompany Westminster Abbey and Washington National Cathedral. We link readers to contemporary liturgical texts at the source. These materials retain their own rights. Service orders are not verbatim records of attendees.

To add a service, identify the community, site, date, rite, language and edition. Cite the page markers for each role. Identify gaps and optional passages. Never fill them silently from another edition. For each speech sample document the cue, reply, actual speaker and provenance.

## Audio

[Listen to the English exchanges](https://babel.tokens4humanity.com/#homily/order/audio). On 25 December 2026 Babel used OpenRouter’s Realtime connection to OpenAI’s gpt-realtime-2.1-mini. The 22 [approved takes](../research/voices/) use Cedar for eight cues and Echo and Marin for seven responses each. These voices are illustrative. The reader and the minister share one voice. An individual communicant has a separate mix. The 16 [stereo files](../public/voices/) cover selected lines in 14 of the 52 steps, including repeated replies. Portuguese labels identify the audio as English. Open the hosted page or a local HTTP server to play it.

The [take register](../research/voices/takes.json) stores a request digest and an audio digest per line. The mixer can rebuild the examples directly from that archive with no key. A regenerated performance may differ even with the same prompt. Both original and processed examples are AI-generated.

The [voice manifest](../data/mass-voices.json) records short spoken examples. The visitor never contacts a speech provider. [OpenRouter Realtime](https://openrouter.ai/docs/guides/overview/multimodal/realtime) is the default generation route for [OpenAI GPT-Realtime 2.1 Mini](https://openrouter.ai/openai/gpt-realtime-2.1-mini). Direct [OpenAI Realtime](https://developers.openai.com/api/docs/guides/realtime-conversations) is selectable. Verify model access and charges before running generation.

Install [audio dependencies](../requirements-voices.txt) in a virtual environment. Set OPENROUTER_API_KEY locally in the environment or an ignored .env file. Use OPENAI_API_KEY only for the explicit --provider openai option. No key belongs in public, Git or browser storage.

1. Run `python scripts/voice.py --scene greeting` to see the three planned lines. Use --render to incur API charges. Each approved phrase uses one recorded minister or one or two respondents. A cache stores a digest of model, directions, voice and wording. There is no automatic retry.
2. Listen to the candidates under raw/voices/realtime and compare them word for word. An automatic transcript check alone cannot verify pronunciation. Reject additions, omissions, errors and clipped speech.
3. Only for approved takes, run `python scripts/mix.py --reviewed greeting` then `python scripts/dialogue.py` and `python scripts/bundle.py`. Check the mixed playback before publication. Regenerate the catalogue after changes.
4. The player exposes only scenes with all their WAVs present. A crowd uses staggered starts, stereo placement, pitch variation and a simulated reverberant tail. Communion uses an individual reply. These are synthetic illustrations. No historical recording, location measurement or historic pronunciation is implied.

The [spoken excerpts](https://babel.tokens4humanity.com/#homily/order) keep directions in a separate [guide](https://babel.tokens4humanity.com/#homily/guide). [Assembly script](../scripts/dialogue.py) joins the existing stereo WAVs into MP3 exchanges and a continuous track. [Timing offsets](../data/dialogue-times.json) control line highlighting. The media worker supports HTTP byte ranges. A response without a cue means only that reply is represented in the audio selection. No silence or omitted prayer can be timed from this recording.
