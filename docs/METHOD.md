# How to challenge a result

## Start with the manuscript

Record a passage, witness, hand, location and date range before proposing a translation. Check the image where available. Keep a correction distinct from the first hand. In John 1:34 the earlier and corrected readings occur on the same page. This is direct evidence of a change on that page. It does not show that the corrected reading originated there.

A second copy may transmit the same source, an older reading, a mixture of branches or an independent revision. Compare unrelated witnesses, early translations, quotations, grammar and contemporary usage. State when these lines of evidence depend on one another. A translation can narrow the range of possible source readings, but several source expressions may yield the same translation. For the scholarly background see the [source register](SOURCES.md) and [reading dossier](READINGS.md).

## Know which comparison is on screen

The streams group the highlighted forms by case-insensitive spelling. Each color tracks one verse, including when a source word repeats in different contexts. Thickness has no quantitative meaning. The three columns can be reordered freely. No link asserts descent. The chart and heatmap use the selected language. English and Portuguese have separate distance matrices. The fixed heatmap orders follow edition or module dates, independently of chart reordering. The Portuguese series compares Almeida (1911 reprint), Bíblia Livre (2017 module) and NVA (2024 module). These dates cannot date a change in meaning. Douay–Rheims represents a distinct Latin-based tradition. Latin is available for verse comparison only.

The first sample was chosen because variation was expected. A passage is the unit of comparison, not every occurrence in a corpus. The term family for repentance includes a verb and a noun. The “hell” group includes different lemmas and two related passages. Spellings and inflections are data. The graph intentionally keeps *graue* as printed in the transcription. No total drift score combines these groups.

## Computation

1. [Extraction](../scripts/extract.py) retains each base verse and up to one adjacent verse in the same edition on either side within the chapter. Surface alignment is a separate [TSV](../data/alignments.tsv). It was checked against the quoted wording before the model output was assessed. It has not been independently adjudicated.
2. [Candidate generation](../scripts/measure.py) runs the quantized multilingual E5 small encoder locally. For each string, subtract its mean non-special-token vector from a candidate’s mean subword vector and normalize. Rank target words by cosine against the first selected source occurrence. Keep the top three words, character offsets and cosine scores. Modern multilingual retrieval training is a poor proxy for ancient philology.
3. The first suggestion is a whitespace-delimited word of the selected expression in **63 of 130** available verse–translation pairs. This lenient diagnostic accepts partial matches and can miss hyphenated forms. The data informed the choice of centering. This is an in-sample check with no held-out accuracy estimate. For example, the model often picks “Christ” in Romans 3:22. Its predictions never move the highlights.
4. For contextual scoring, prefix the passage window with “query: ”. Average final hidden-state subtokens overlapping the aligned phrase and L2-normalize. For multiple occurrences average the normalized vectors and normalize again. Compute one minus the cosine of the two edition vectors, rounded to five decimal places. The heatmap rounds to three. A displayed zero can conceal a small difference.
5. The control replaces every aligned phrase in the central verse with X and scores the first X. The other words can still change its vector. This is a sensitivity check. Subtracting the control would not isolate a causal effect. Scores are in [0,2]. Shading saturates at 0.250 for readability. Numerical values can vary with ONNX runtime and processor.

## Interpretation and independent review

The initial [AI-assisted readings](../data/audit.json) were written with knowledge of the proposed hypotheses. To avoid false precision, the visible counts encode inspectable wording such as “faith in” or an explicit reference to changing one's life. Each tally is the number of available verses with a listed expression divided by the number available. The commentary proposes alternatives. No score assigns guilt, orthodoxy, cognitive belief or political allegiance to a person.

For an independent pass, run `python3 scripts/audit.py`. Give the shuffled packets file to two readers separately. Keep the key and previous answers apart. The 86 English and 33 Portuguese examples omit explicit edition names and dates. Style and recognizable phrases can still disclose the edition. Ask each reader for a direct quotation, the strongest competing reading, uncertainty and evidence that could change the decision. Verify the cited lexicon entries and collect period parallels. Save disagreements before discussion. Assign abstentions explicitly.

With an independently installed local Ollama model, the optional `--model` argument submits these packets to localhost and records JSON answers separately. It checks quotation containment, not truth. The local model cannot consult the URLs through this script. Preserve the model digest, prompt, version and seed with any reported results. Comparing blinded and dated packets, switching model families and holding out entire source traditions are future research on validation. No independent reader or second-model result is claimed here.
