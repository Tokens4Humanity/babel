"""Use P1866 to find P856 leads, then check the actual diocesan site.
A Wikidata URL alone is never evidence for a parish or a clergy assignment.
"""

from pathlib import Path
from collections import defaultdict, Counter
from concurrent.futures import ThreadPoolExecutor
from bs4 import BeautifulSoup
import hashlib, threading, datetime, re, json, os, subprocess
from parish_pack import ROOT, read, valid, rows, normal
import parish_discover as d
import parish_review as review
import parish_extract as extract
from parish_countries import now

DIR = ROOT / "wikidata"
DIR.mkdir(exist_ok=True, parents=True)
lock = threading.Lock()
QUERY = "SELECT DISTINCT ?item ?id ?website WHERE { ?item wdt:P1866 ?id; wdt:P856 ?website . }"


def write(name, obj):
    with lock, (DIR / (name + ".jsonl")).open("a") as f:
        print(json.dumps(obj, ensure_ascii=False), file=f)


def mapping(index):
    path = DIR / "mapping.json"
    if not path.exists():
        subprocess.run(
            [
                "curl",
                "--fail",
                "--silent",
                "--show-error",
                "--max-time",
                "60",
                "--get",
                "--data-urlencode",
                "query=" + QUERY,
                "--data-urlencode",
                "format=json",
                "-H",
                "Accept: application/sparql-results+json",
                "-A",
                d.AGENT,
                "https://query.wikidata.org/sparql",
                "-o",
                str(path),
            ],
            check=True,
        )
    found = defaultdict(dict)
    for r in read(path)["results"]["bindings"]:
        k = "d" + r["id"]["value"]
        u = r["website"]["value"]
        if k not in index or not valid(u):
            continue
        host = d.host(u)
        if re.search(
            r"facebook|youtube|blogspot|instagram|wikipedia|google|vatican.va|wordpress.com|x.com$",
            host,
        ):
            continue
        found[k][host] = dict(see=k, website=u, item=r["item"]["value"])
    return {k: next(iter(v.values())) for k, v in found.items() if len(v) == 1}


def run():
    d.AI = True
    d.token = extract.token = review.token = os.environ["OPENROUTER_API_KEY"]
    review.ROOT = DIR
    index = read(ROOT / "world/index.json")
    sites = mapping(index)
    old = {r["see"]: r for r in rows("world/details")}
    discovery = {r["see"]: r for r in rows("discovery/sources")}
    work = defaultdict(list)
    for k, j in index.items():
        work[j["country"] or "Other jurisdictions"].append(k)
    active = {}
    finished = []
    seen = {r["see"] for r in rows("wikidata/audit")}

    def emit():
        s = DIR / "status.json"
        tmp = s.with_suffix(".tmp")
        tmp.write_text(
            json.dumps(
                dict(
                    updated=now(),
                    total=len(work),
                    finished=finished,
                    active=list(active.values()),
                    passType="websites",
                ),
                ensure_ascii=False,
            )
        )
        tmp.replace(s)

    def lookup(k):
        site = sites.get(k)
        if not site:
            return "no_match"
        current = discovery[k]
        if current["state"] == "directory":
            return "listed"
        url = site["website"]
        if d.host(url) == d.host(old.get(k, {}).get("website", "")):
            return "same_domain"
        s = d.discover(site)
        if s["state"] == "directory":
            home = d.pages(url).read_bytes()
            text = normal(BeautifulSoup(home, "lxml").get_text(" ", strip=True))
            name = normal(re.split(r"\s+[({\[]", index[k]["name"])[0])
            confirmed = (
                len(name) > 3
                and name in text
                and any(
                    w in text
                    for w in [
                        "dioces",
                        "diecez",
                        "obispado",
                        "arquidioc",
                        "cathol",
                        "katol",
                        "bistum",
                        "eparch",
                        "archdioc",
                        "prelazia",
                        "diözes",
                        "arzobispado",
                    ]
                )
            )
            if not confirmed:
                s["state"] = "review"
        write("sources", dict(s, reference=site["item"], website=url))
        if s["state"] == "directory":
            result = extract.rows(s)
            if result:
                review.review((k, result, s))
        return s["state"]

    def group(c):
        def task(k):
            if k not in seen:
                try:
                    state = lookup(k)
                except Exception as exc:
                    state = type(exc).__name__
                write("audit", dict(see=k, country=c, state=state, checked=now()))
            with lock:
                active[c]["done"] += 1
                emit()

        with lock:
            active[c] = dict(country=c, done=0, total=len(work[c]))
            emit()
        with ThreadPoolExecutor(4) as pool:
            list(pool.map(task, work[c]))
        with lock:
            del active[c]
            finished.append(c)
            print(c, len(work[c]), len(finished), flush=True)
            emit()

    with ThreadPoolExecutor(6) as pool:
        list(
            pool.map(
                group,
                sorted(
                    work,
                    key=lambda c: -sum(
                        discovery[k]["state"] != "directory" for k in work[c]
                    ),
                ),
            )
        )


if __name__ == "__main__":
    run()
