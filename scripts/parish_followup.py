"""Look up alternate conference links and recheck archived detail pages by country."""

from collections import defaultdict, Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import os, json, threading, hashlib
import parish_detail as detail
import parish_discover as discovery
import parish_review as review
import parish_extract as extract
from parish_pack import ROOT, rows, read, valid
from parish_countries import now

lock = threading.Lock()
DIR = ROOT / "followup"
RETRY = ROOT / "retried"
for path in [DIR, RETRY]:
    path.mkdir(parents=True, exist_ok=True)


def append(path, item):
    with lock, path.open("a") as out:
        print(json.dumps(item, ensure_ascii=False), file=out)


def lookup(item):
    kind, r = item
    k = r["see"]
    if kind == "website":
        s = discovery.discover(r)
        append(DIR / "sources.jsonl", s)
        if s["state"] == "directory":
            candidates = extract.rows(s)
            if candidates:
                review.review((k, candidates, s))
        return
    path = discovery.pages(r["url"])
    if not path.exists():
        return
    body = path.read_bytes()
    if r.get("proof") != hashlib.sha256(body).hexdigest():
        return
    staff = detail.extract(r, body)
    if staff:
        r = dict(r, staff=staff, status="verified")
        r.pop("reason", None)
        append(RETRY / "results.jsonl", r)
    append(RETRY / "attempts.jsonl", [k, r["url"], bool(staff)])


def run():
    review.ROOT = DIR
    detail.token = review.token = extract.token = discovery.token = os.environ[
        "OPENROUTER_API_KEY"
    ]
    discovery.AI = True
    index = read(ROOT / "world/index.json")
    primary = {r["see"]: r for r in rows("discovery/sources")}
    consulted = {r["see"] for r in rows("followup/sources")}
    todo = defaultdict(list)
    for r in rows("websites/results"):
        k = r["see"]
        if k not in index or k in consulted or not valid(r["website"]):
            continue
        if r["website"] == primary[k].get("url"):
            continue
        todo[index[k]["country"]].append(("website", r))
    checked = {(k, u) for k, u, _ in rows("retried/attempts")}
    items = list(rows("detail/results"))
    references = Counter((r["see"], r["url"]) for r in items)
    for r in items:
        key = (r["see"], r["url"])
        if r["staff"] or key in checked or references[key] > 1 or not r.get("proof"):
            continue
        todo[index[r["see"]]["country"]].append(("detail", r))
    active = {}
    finished = []

    def emit():
        s = RETRY / "status.json"
        tmp = s.with_suffix(".tmp")
        tmp.write_text(
            json.dumps(
                dict(
                    updated=now(),
                    total=len(todo),
                    finished=finished,
                    active=list(active.values()),
                    passType="detail",
                ),
                ensure_ascii=False,
            )
        )
        tmp.replace(s)

    def group(c):
        def work(item):
            try:
                lookup(item)
            except Exception as e:
                append(
                    RETRY / "errors.jsonl",
                    dict(
                        see=item[1]["see"],
                        reason=type(e).__name__,
                        url=item[1].get("url", item[1].get("website")),
                    ),
                )
            with lock:
                active[c]["done"] += 1
                emit()

        with lock:
            active[c] = dict(country=c, done=0, total=len(todo[c]))
            emit()
        with ThreadPoolExecutor(4) as pool:
            list(pool.map(work, todo[c]))
        with lock:
            del active[c]
            finished.append(c)
            print(c, len(todo[c]), len(finished), len(todo), flush=True)
            emit()

    with ThreadPoolExecutor(6) as pool:
        list(pool.map(group, sorted(todo, key=lambda c: -len(todo[c]))))


if __name__ == "__main__":
    run()
