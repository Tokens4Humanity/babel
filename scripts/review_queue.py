"""Write a reproducible work list. No scores or categories are inferred."""
import argparse
import csv
import json
import sys
import zipfile
from pathlib import Path

root = Path(__file__).resolve().parents[1]
def read(name):
    return json.loads((root / "data" / (name+".json")).read_text())

def pending(book=None):
    seen = {frozenset([x["a"], x["b"]]) for x in read("relations")}
    for row in read("citations"):
        a,b = row["citing"],row["source"]
        key=frozenset([a,b])
        if key in seen:
            continue
        seen.add(key)
        if not book or any(v.startswith(book+".") for v in key):
            yield a,b,row["url"]
    if book:
        with zipfile.ZipFile(root/"research/connections/openbible.zip") as f:
            with f.open("cross_references.txt") as text:
                next(text)
                for line in text:
                    a,b,_=line.decode().lower().split("\t")
                    if not any(v.startswith(book+".") for v in [a,b]):
                        continue
                    key=frozenset([a,b])
                    if key not in seen:
                        seen.add(key)
                        yield a,b,""

if __name__=="__main__":
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--book",choices=read("book-keys"))
    cli.add_argument("--limit",type=int)
    args=cli.parse_args()
    writer=csv.writer(sys.stdout,lineterminator="\n")
    writer.writerow(["a","b","direction_source","level","reason","evidence_url","reviewer"])
    for i,(a,b,source) in enumerate(pending(args.book)):
        if args.limit is not None and i>=args.limit:
            break
        writer.writerow([a,b,source,"","","",""])
