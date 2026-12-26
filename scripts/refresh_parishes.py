"""Incrementally research global parish directories in an isolated checkout.
Collect without credentials. Reconcile only the new local files, then conditionally publish.
"""

from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from collections import defaultdict
from datetime import datetime, timezone, timedelta
import gzip, hashlib, json, os, re, sys, subprocess, threading
from parish_pack import ROOT, pack, rows, valid, read, normal
from parish_archive import archive
import parish_discover as discovery
import parish_detail as detail
import parish_world as world
import parish_it as italy
import parish_review as review
import parish_extract as extract
import parish_model

JOB = Path("raw/parish-job")
CURRENT = "https://babel.tokens4humanity.com/api/church/parishes"
NOW = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, ensure_ascii=False))


def write(folder, name, data):
    path = ROOT / folder / (name + ".jsonl")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("".join(json.dumps(r, ensure_ascii=False) + "\n" for r in data))


def read_site(item):
    profile = world.details(item)
    result = discovery.discover(profile)
    if result["state"] != "directory" and item.get("priorDirectory"):
        try:
            url = item["priorDirectory"]
            final, body = discovery.fetch(url)
            result.update(
                state="directory",
                url=final,
                cache=discovery.key(url),
                sha256=hashlib.sha256(body).hexdigest(),
                label=item["name"],
                reason="",
            )
        except Exception:
            pass
    return profile, result


def by_country(items, country, run):
    # A worker holds only one country. When the group is exhausted it takes
    # another from the ordered queue. Maintain the same limit for both stages.
    queues = defaultdict(list)
    for item in items:
        queues[country(item)].append(item)

    lock = threading.Lock()
    active = {}

    def report():
        path = JOB / "workers.json"
        tmp = path.with_suffix(".tmp")
        save(
            tmp,
            dict(
                phase="extract" if run.__name__ == "inspect" else "directory",
                active=list(active.values()),
            ),
        )
        tmp.replace(path)

    def group(group):
        name = country(group[0])
        with lock:
            active[name] = dict(country=name, done=0, total=len(group))
            report()
        output = []
        try:
            for item in group:
                if (JOB / "stop").exists():
                    break
                output.append(run(item))
                with lock:
                    active[name]["done"] += 1
                    report()
        finally:
            with lock:
                del active[name]
                report()
        return output

    with ThreadPoolExecutor(6) as pool:
        return [v for chunk in pool.map(group, queues.values()) for v in chunk]


def baseline():
    if (world.ROOT / "index.json").exists():
        raise RuntimeError("Run in a clean checkout to protect research captures")
    JOB.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        [
            "curl",
            "-fsS",
            "--compressed",
            "--max-time",
            "60",
            "--retry",
            "2",
            "-D",
            str(JOB / "headers"),
            CURRENT + "?batch=" + NOW,
            "-o",
            str(JOB / "prior.json"),
        ],
        check=True,
    )
    prior = read(JOB / "prior.json")
    assert len(prior["units"]) >= 3206 and len(prior["rows"]) >= 25000
    index = {
        u["id"]: dict(
            see=u["id"],
            name=u["name"],
            country=u["country"],
            kind=u["kind"],
            priorDirectory=u["url"] if u["stage"] == "directory" else "",
        )
        for u in prior["units"]
    }
    assert all(re.fullmatch(r"d[\w-]+", i) for i in index)
    save(world.ROOT / "index.json", index)
    # First revisit directories with no local entries, then ones without any names.
    # Last attempt takes priority, so a difficult site cannot starve the queue.
    named = set(r[0] for r in prior["rows"] if r[5])
    known = set(r[0] for r in prior["rows"])
    us = sorted(
        prior["units"],
        key=lambda u: (
            u.get("attempted", ""),
            u["id"] in named,
            u["id"] in known,
            u["stage"] != "directory",
            u["id"],
        ),
    )
    # Continue unfinished countries first. A country hands off its slot once
    # every eligible jurisdiction in that country has an attempt in this round.
    cutoff = (
        (datetime.now(timezone.utc) - timedelta(days=1))
        .isoformat(timespec="seconds")
        .replace("+00:00", "Z")
    )
    groups = defaultdict(list)
    partial = set()
    for u in us:
        if u.get("attempted", "") >= cutoff:
            partial.add(u["country"])
        else:
            groups[u["country"]].append(u)
    return prior, index, groups, partial, cutoff


def stream():
    # A single credential-free producer keeps six independent country queues
    # alive across R2 publication boundaries. Each completed capture has one
    # atomic marker. Readers never see a partially written document.
    prior, index, groups, partial, _ = baseline()
    ready = JOB / "ready"
    ready.mkdir()

    def capture(item):
        pair = read_site(item)
        temp = ready / (item["see"] + ".tmp")
        save(temp, pair)
        temp.replace(temp.with_suffix(".json"))

    order = sorted(groups, key=lambda c: (c not in partial, -len(groups[c]), c))
    selected = [index[u["id"]] for country in order for u in groups[country]]
    print(
        "Eligible",
        len(selected),
        "jurisdictions in",
        len(groups),
        "country groups",
        flush=True,
    )
    by_country(selected, lambda u: u["country"], capture)


def collect():
    prior, index, groups, partial, cutoff = baseline()
    if not groups and not (JOB / "prepared.json").exists():
        (JOB / "caught-up").touch()
        return
    selected = []
    # Include more groups than workers so that the next country can start as
    # soon as a slot frees up. Continue long queues in the next checkpoint.
    order = sorted(groups, key=lambda c: (c not in partial, -len(groups[c]), c))
    per_country = 4 if len(order) > 6 else 8
    for country in order:
        selected.extend(
            index[u["id"]]
            for u in groups[country][: min(per_country, 48 - len(selected))]
        )
        if len(selected) >= 48:
            break
    if (JOB / "prepared.json").exists():
        pairs = read(JOB / "prepared.json")
        assert 1 <= len(pairs) <= 48
        assert all(p["see"] == s["see"] and p["see"] in index for p, s in pairs)
    else:
        pairs = by_country(selected, lambda u: u["country"], read_site)
    print("Selected", list(dict.fromkeys(p["country"] for p, s in pairs)), flush=True)
    write("world", "details", [p for p, s in pairs])
    write("discovery", "sources", [s for p, s in pairs])
    # Retry a rotating sample of individual parish failures. Require the parish
    # name on the fetched page and a current role next to the named person.
    failures = sorted(
        (
            r
            for r in prior["failures"]
            if r["name"] and r["see"] in index and r.get("attempted", "") < cutoff
        ),
        key=lambda r: r.get("attempted", ""),
    )
    attempts = []

    def retry(r):
        r = {**r, "attempted": NOW}
        try:
            url, body = discovery.fetch(r["url"])
            r.update(
                cache=discovery.key(r["url"]), proof=hashlib.sha256(body).hexdigest()
            )
        except Exception as e:
            r["reason"] = str(e)[:70] if type(e) is ValueError else type(e).__name__
        return r

    # Check previously unnamed parishes as well as requests that failed.
    # A unique page can be rechecked directly. A shared directory belongs
    # to the directory readers so its first pastor cannot be assigned to all.
    from collections import Counter

    counts = Counter(r[4] for r in prior["rows"])
    sites = {row["id"]: row for row in prior["units"]}
    tried = prior.get("pageChecks", {})
    candidates = [
        r
        for r in prior["rows"]
        if not r[5]
        and r[7] in ("detail", "na", "review", "pl_a", "pl_c", "ie", "es", "au")
        and counts[r[4]] == 1
        and prior["urls"][r[4]] != sites[r[0]]["url"]
        and tried.get(r[1], "") < cutoff
    ]
    candidates.sort(key=lambda r: (tried.get(r[1], ""), r[1]))
    pages = [
        dict(see=r[0], name=r[2], city=r[3], url=prior["urls"][r[4]], id=r[1])
        for r in candidates[:24]
    ]
    with ThreadPoolExecutor(6) as pool:
        attempts = list(pool.map(retry, failures[:12] + pages))
    save(JOB / "attempts.json", attempts)
    # CEI supplies a paged, structured national directory.
    mapping = italy.see_map()
    start = prior.get("nextItaly", 1)
    captured = []
    for page in [1 + (start - 1 + i) % 1272 for i in range(12)]:
        try:
            _, body = discovery.fetch(italy.BASE + "?pagina=" + str(page))
            captured.extend(italy.parse(page, body, mapping))
        except Exception as exc:
            print("CEI", page, type(exc).__name__)
    write("it", "results", captured)
    print(
        "Jurisdictions",
        len(pairs),
        "directories",
        sum(s["state"] == "directory" for p, s in pairs),
        "individual retries",
        len(attempts),
        "CEI rows",
        len(captured),
    )


def readers(prior):
    # This step only reads captured documents. No credentials in the collection step.
    extract.token = review.token = detail.token = os.environ.get(
        "OPENROUTER_API_KEY", ""
    )
    protected = {r[0] for r in prior["rows"] if r[7] not in ("review", "detail")}
    sources = {
        s["see"]: s
        for s in rows("discovery/sources")
        if s["state"] == "directory" and s["see"] not in protected
    }

    def inspect(s):
        try:
            candidates = extract.rows(s)
            if candidates:
                review.review((s["see"], candidates, s))
        except Exception as e:
            print("Reader", s["see"], type(e).__name__, getattr(e, "code", ""))

    direct = []
    for attempt in read(JOB / "attempts.json"):
        if not attempt.get("cache"):
            continue
        try:
            staff = detail.extract(
                attempt, (discovery.CACHE / (attempt["cache"] + ".html")).read_bytes()
            )
            if staff:
                direct.append(
                    dict(attempt, staff=staff, status="verified", date=NOW[:10])
                )
        except Exception as e:
            print("Individual lookup", attempt["see"], type(e).__name__)
    write("detail", "results", direct)
    place = {u["id"]: u["country"] for u in prior["units"]}
    by_country(sources.values(), lambda s: place[s["see"]], inspect)
    print("Reader calls", parish_model.calls)


def merge(prior, incoming, attempts):
    urls = {url: n for n, url in enumerate(prior["urls"])}
    entries = {r[1]: r for r in prior["rows"]}
    alias = defaultdict(list)
    for r in entries.values():
        alias[(r[0], normal(r[2]))].append(r)
    units = {u["id"]: u for u in prior["units"]}
    successes = 0
    for u in incoming["units"]:
        if u["stage"] == "pending":
            continue
        current = units[u["id"]]
        current["attempted"] = NOW
        if u["stage"] == "directory":
            successes += 1
        if current["stage"] == "directory" and u["stage"] in (
            "not_found",
            "no_site",
            "review",
        ):
            continue
        for key in ["stage", "reason", "url", "year", "reported"]:
            if u[key] is not None and (key != "url" or u[key]):
                current[key] = u[key]
    solved = set()
    for r in incoming["rows"]:
        if r[-1] == "base":
            continue
        url = incoming["urls"][r[4]]
        old = entries.get(r[1])
        if old is None:
            options = alias.get((r[0], normal(r[2])), [])
            if options and (not r[3] or any(not item[3] for item in options)):
                if len(options) != 1:
                    continue
                old = options[0]
                r[1], r[3] = old[1], old[3]
        if old:
            if len(old) > 8:
                continue
            if old[7] == "base" or (old[5] and not r[5]):
                continue
            if old[7] == "it" and old[2] == r[2] and old[3].endswith(", " + r[3]):
                r[3] = old[3]
            if old[5] and r[7] != old[7]:
                continue
        if r[5] and r[7] == "detail":
            solved.add((r[0], url))
        if len(r) > 8:
            r[8] = urls.setdefault(incoming["urls"][r[8]], len(urls))
        r[4] = urls.setdefault(url, len(urls))
        entries[r[1]] = r
    updates = {(f["see"], f["url"]): f for f in attempts}
    remaining = []
    checks = prior.get("pageChecks", {})
    failures = {(f["see"], f["url"]): f for f in prior["failures"]}
    for item in attempts:
        if not item.get("id"):
            continue
        checks[item["id"]] = NOW
        if not item.get("cache"):
            failures.setdefault(
                (item["see"], item["url"]),
                {
                    key: item.get(key, "")
                    for key in ("see", "name", "city", "reason", "url")
                },
            )
    for f in failures.values():
        key = (f["see"], f["url"])
        if key in solved:
            continue
        if key in updates:
            hit = updates[key]
            f.update(
                attempted=NOW,
                reason=(
                    "No named appointment confirmed"
                    if hit.get("cache")
                    else hit["reason"]
                ),
            )
        remaining.append(f)
    if not successes and not any(r[-1] != "base" for r in incoming["rows"]):
        raise ValueError("No directory could be read. Keeping previous snapshot.")
    return dict(
        checkedAt=NOW,
        pageChecks=checks,
        countryPass=prior.get("countryPass"),
        pagePass=prior.get("pagePass"),
        passes=prior.get("passes", []),
        latestBatch=list(
            dict.fromkeys(
                u["country"] for u in units.values() if u.get("attempted") == NOW
            )
        ),
        urls=list(urls),
        rows=list(entries.values()),
        units=list(units.values()),
        failures=remaining,
        nextItaly=1 + (prior.get("nextItaly", 1) + 11) % 1272,
    )


def reconcile():
    prior = read(JOB / "prior.json")
    readers(prior)
    data = merge(prior, pack(), read(JOB / "attempts.json"))
    encoded = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
    compressed = gzip.compress(encoded, compresslevel=7, mtime=0)
    save(ROOT / "detail/attempts.json", read(JOB / "attempts.json"))
    docs = archive(JOB / "sources.zip")
    count = lambda payload: sum(bool(r[5]) for r in payload["rows"])
    assert (
        len(data["rows"]) >= len(prior["rows"])
        and count(data) >= count(prior)
        and docs > 0
    )
    assert len({r[1] for r in data["rows"]}) == len(data["rows"])
    assert len({u["id"] for u in data["units"]}) == len(data["units"])
    assert all(valid(url) for url in data["urls"])
    info = dict(
        previous=prior["checkedAt"],
        checkedAt=NOW,
        total=len(data["rows"]),
        named=count(data),
        attempted=sum(1 for _ in rows("discovery/sources")),
        sources=docs,
        length=len(compressed),
    )
    (JOB / "expected.json").write_bytes(encoded)
    (JOB / "release.bin").write_bytes(
        json.dumps(info).encode()
        + b"\n"
        + compressed
        + (JOB / "sources.zip").read_bytes()
    )
    match = re.findall(
        r'(?im)^etag: (?:W/)?("[a-zA-Z0-9-]+")', (JOB / "headers").read_text()
    )
    assert match
    (JOB / "etag").write_text(match[-1])
    print(info)


if __name__ == "__main__":
    {"collect": collect, "reconcile": reconcile, "stream": stream}[sys.argv[1]]()
