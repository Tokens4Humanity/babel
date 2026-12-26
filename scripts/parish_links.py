"""Follow parish pages from secondary country sources with one country per worker."""

from collections import defaultdict, Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import os, json, threading, hashlib
import parish_detail as detail
import parish_discover as discovery
from parish_pack import ROOT, rows, read, valid, normal
from parish_countries import now

DIR = ROOT / "linked"
DIR.mkdir(exist_ok=True, parents=True)
lock = threading.Lock()


def queue():
    todo = defaultdict(list)
    index = read(ROOT / "world/index.json")
    done = {
        (r["see"], r["url"]) for s in ["detail", "linked"] for r in rows(s + "/results")
    }
    blocked = {
        discovery.host(r["url"])
        for s in ["detail", "linked"]
        for r in rows(s + "/results")
        if r.get("reason") in ["HTTP 429", "HTTP 403", "HTTP 202"]
    }
    for folder in ("countries", "followup", "global", "wikidata"):
        sources = {s["sha256"]: s for s in rows(folder + "/sources") if "sha256" in s}
        groups = defaultdict(list)
        for r in rows(folder + "/results"):
            if r.get("proof") in sources and not r["staff"]:
                groups[r["proof"]].append(r)
        for digest, items in groups.items():
            src = sources[digest]
            k = src["see"]
            if discovery.host(src["url"]) in blocked:
                continue
            links = detail.links(k, items, src)
            counts = Counter(link for r, link in links)
            for r, link in links:
                if counts[link] != 1 or (k, link) in done:
                    continue
                done.add((k, link))
                todo[index[k]["country"] or "Other jurisdictions"].append((r, link))
    return todo


def run():
    detail.DIR = DIR
    detail.token = os.environ["OPENROUTER_API_KEY"]
    todo = queue()
    active = {}
    finished = []

    def emit():
        s = DIR / "status.json"
        tmp = s.with_suffix(".tmp")
        tmp.write_text(
            json.dumps(
                dict(
                    updated=now(),
                    total=len(todo),
                    finished=finished,
                    active=list(active.values()),
                    passType="pages",
                ),
                ensure_ascii=False,
            )
        )
        tmp.replace(s)

    def group(c):
        def work(batch):
            for item in batch:
                detail.lookup(item)
                with lock:
                    active[c]["done"] += 1
                    emit()
                if any(
                    r["url"] == item[1]
                    and r.get("reason")
                    in ("HTTP 202", "HTTP 403", "HTTP 429", "robots exclusion")
                    for r in rows("linked/results")
                ):
                    break

        with lock:
            active[c] = dict(country=c, done=0, total=len(todo[c]))
            emit()
        domains = defaultdict(list)
        for item in todo[c]:
            domains[discovery.host(item[1])].append(item)
        with ThreadPoolExecutor(4) as pool:
            list(pool.map(work, domains.values()))
        with lock:
            del active[c]
            finished.append(c)
            print(c, len(todo[c]), len(finished), len(todo), flush=True)
            emit()

    print("Queue", len(todo), sum(map(len, todo.values())), flush=True)
    with ThreadPoolExecutor(6) as pool:
        list(pool.map(group, sorted(todo, key=lambda c: -len(todo[c]))))


if __name__ == "__main__":
    run()
