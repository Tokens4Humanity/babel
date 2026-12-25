"""Generate reproducible, edition-blinded packets for a second human or LLM reading.

Optionally run a locally installed Ollama model. This script never replaces the
published editorial audit. Inspect disagreements before revising any annotation.
"""
import argparse
import csv
import json
from pathlib import Path
import random
from urllib.request import Request, urlopen

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--model", help="Installed Ollama model name. Omit for offline packet export only.")
parser.add_argument("--seed", type=int, default=19)
parser.add_argument("--output", type=Path, default=Path("raw/audit"))
args = parser.parse_args()
args.output.mkdir(exist_ok=True, parents=True)
rng = random.Random(args.seed)
lexicon = json.loads(Path("lexicon.json").read_text())
alignments = {r["id"]:r for r in csv.DictReader(open("data/alignments.tsv"), delimiter="\t")}
questions = {
    "hell": "Is the source place name retained? Distinguish name, general place and unclear.",
    "metanoia": "Does the phrase explicitly name a change of life, a practice, an emotion, or leave this open?",
    "pistis": "Does the grammar specify the object of trust, the faithful agent, or leave the relation open?",
    "hamartia": "Is the expression singular or plural? Does the context present an act, a power, or neither clearly?",
    "god": "Does the selected phrase give a name, a title or a general term? Which expression in this passage does it represent?",
    "christ": "Does the expression translate anointing, retain a messianic title or accompany a personal name? What readings overlap?",
    "ekklesia": "Does the context suggest a civic gathering, a religious community, a building, or an unclear referent?",
}
series = json.loads(Path("data/series.json").read_text())
targets = {ed for group in series.values() for ed in group["editions"]}
cases = []
for r in json.loads(Path("data/passages.json").read_text()):
    for ed in r["verses"]:
        if ed not in targets or not r["verses"][ed]: continue
        cases.append((r,ed))
rng.shuffle(cases)
key = {}
with (args.output/"packets.jsonl").open("w") as packets:
    for i,(r,ed) in enumerate(cases):
        key[i] = [r["id"],ed]
        entry = lexicon[r["concept"]]
        packet = dict(id=i, lemma=r["lemma"], original=r["verses"]["source"],
                      target=r["verses"][ed], phrase=alignments[r["id"]][ed],
                      occurrences=r.get("occurrences",{}).get(ed),
                      references=entry["sources"], question=questions[r["concept"]])
        packets.write(json.dumps(packet,ensure_ascii=False)+"\n")
(args.output/"key.json").write_text(json.dumps(key,indent=2))
if args.model:
    instruction = (
        "Compare only the supplied text. URLs are for later checking. Do not claim to have opened them. "
        "Do not infer a translator's intention or a historical trend. Return JSON with keys reading, "
        "exact_quote, alternative, uncertainty, evidence_needed. Abstain if unclear.\n"
    )
    with (args.output/"responses.jsonl").open("x") as responses:
        for i,packet in enumerate((args.output/"packets.jsonl").read_text().splitlines()):
            body = dict(model=args.model,prompt=instruction+packet,format="json",stream=False,
                        options=dict(temperature=0,seed=args.seed))
            req = Request("http://127.0.0.1:11434/api/generate",json.dumps(body).encode(),
                          {"Content-Type":"application/json"})
            with urlopen(req, timeout=300) as res:
                result = json.load(res)
            answer = json.loads(result["response"])
            quote = answer.get("exact_quote")
            valid = bool(quote and quote in json.loads(packet)["target"])
            responses.write(json.dumps(dict(id=i,model=result["model"],answer=answer,
                                            quote_found=valid),ensure_ascii=False)+"\n")
