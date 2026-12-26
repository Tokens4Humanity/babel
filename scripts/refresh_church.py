"""Reconcile the dated Church directory, event indexes and Vatican notices.

Runs outside the request path. It prepares a private release in raw/ and
never modifies the offline snapshot. Only the publisher needs a credential.
"""

import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
import hashlib
import json
from pathlib import Path
import re
import shutil
import subprocess
import time
from zipfile import ZipFile, ZIP_DEFLATED

from bs4 import BeautifulSoup
import appointments
import roster

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "raw/church-refresh"
BASE = "https://www.catholic-hierarchy.org/"
HOST = "https://babel.tokens4humanity.com"
INITIAL = date(2026, 12, 25)


def download(url):
    # All publisher paths below are constructed from known hosts and fixed formats.
    return subprocess.check_output(
        [
            "curl",
            "-fsS",
            "--max-time",
            "30",
            "--max-filesize",
            "12000000",
            "--retry",
            "2",
            "--proto",
            "=https",
            url,
        ],
        timeout=110,
    )


def collect(directory, sources):
    def save(item):
        name, url = item
        time.sleep(0.35)
        body = download(url)
        if b"</html>" not in body.lower():
            raise ValueError(f"No complete document from {url}")
        (directory / name).write_bytes(body)
        return name, {
            "url": url,
            "sha256": hashlib.sha256(body).hexdigest(),
            "retrieved": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        }

    with ThreadPoolExecutor(3) as pool:
        return dict(pool.map(save, sources.items()))


def months(start, end):
    d = start.replace(day=1)
    while d <= end:
        yield d
        d = (d + timedelta(days=32)).replace(day=1)


def capture(directory, first, today):
    # Discover pagination again, including new letter suffixes.
    inventory = {}
    todo = {"ll"}
    while todo:
        if len(inventory) + len(todo) > 85:
            raise ValueError("Unexpected directory pagination")
        inventory.update(
            collect(
                directory, {k: BASE + "bishop/" + k + ".html" for k in sorted(todo)}
            )
        )
        linked = set()
        for k in todo:
            linked.update(
                re.findall(
                    r'href="(ll[a-z][0-9]?)\.html"', (directory / k).read_text("cp1252")
                )
            )
        todo = linked - inventory.keys()
    if not all("ll" + c in inventory for c in "abcdefghijklmnopqrstuvwxyz"):
        raise ValueError("Incomplete alphabetical index")
    indexes = {}
    for d in months(first, today):
        stem = f"b{d.year}" + (chr(96 + d.month) if d.month > 1 else "")
        indexes[stem] = BASE + "events/" + stem + ".html"
        indexes[f"{d:%Y-%m}.html"] = appointments.BASE + f"{d:%Y/%m}.html"
    inventory.update(collect(directory, indexes))
    bulletins = {}
    for name in indexes:
        if not name.endswith(".html"):
            continue
        page = BeautifulSoup((directory / name).read_bytes(), "lxml")
        for a in page.select("a[href]"):
            if not re.search("Resignations? and Appointments?", a.get_text(), re.I):
                continue
            url = appointments.DOMAIN + a["href"]
            relative = url.removeprefix(appointments.BASE)
            if not re.fullmatch(r"\d{4}/\d\d/\d\d/[a-zA-Z0-9]+\.html", relative):
                raise ValueError("Unrecognized bulletin URL")
            if first <= date.fromisoformat(relative[:10].replace("/", "-")) <= today:
                bulletins[relative.replace("/", "-")] = url
    if not bulletins:
        raise ValueError("No appointment bulletins in the overlapping months")
    inventory.update(collect(directory, bulletins))
    return inventory


def source_date(pages):
    dates = [datetime.strptime(d, "%d %b %Y").date() for d in pages.values()]
    if not dates or max(dates) - min(dates) > timedelta(days=7):
        raise ValueError("Inconsistent source dates")
    return min(dates)


def reconcile(last, directory, today):
    pages, people = roster.parse(directory)
    prior = last["people"]
    stamp = source_date(pages)
    if stamp < source_date(last["pages"]) or stamp > today:
        raise ValueError("Stale or future directory")
    active = prior.keys() - last.get("missing", {}).keys()
    if not pages.keys() >= last["pages"].keys():
        raise ValueError("A directory page disappeared")
    if (
        len(active & people.keys()) < len(active) * 0.98
        or len(people) > len(active) * 1.03
    ):
        raise ValueError("Abrupt roster change requires review")
    if "bprevost" not in people or not people["bprevost"][1].startswith("Pope "):
        raise ValueError("Papal succession needs an identity review")
    # Preserve the reviewed mapping. New cardinal identities require a source and portrait check.
    cards = {c["name"]: i for i, c in enumerate(last["cardinals"])}
    identities = roster.read("identity")
    for key, row in people.items():
        if not row[0] or not row[1] or any(c in row[0] + row[1] + row[3] for c in "<>"):
            raise ValueError("Unexpected directory text")
        if not re.fullmatch(r"b[\w-]+", key, re.ASCII) or not re.fullmatch(
            r"[\w-]*", row[2], re.ASCII
        ):
            raise ValueError("Unexpected identifier")
        row[-1] = cards.get(identities.get(key))
    # Never infer a termination or a replacement from a missing entry.
    missing = {
        k: last.get("missing", {}).get(k, stamp.isoformat())
        for k in prior.keys() - people.keys()
    }
    for key in sorted(missing):
        people[key] = prior[key]
    events = {k: list(rows) for k, rows in last["events"].items()}
    if not any(b"/bishop/" in p.read_bytes() for p in directory.glob("b20*")):
        raise ValueError("No directory records in monthly event indexes")
    for key, rows in roster.events(people, directory).items():
        for row in rows:
            if row[0] <= today.isoformat() and row not in events.setdefault(key, []):
                events[key].append(row)
        events[key].sort(key=lambda row: row[0])

    def identity(e):
        return tuple(e[k] for k in ("date", "person", "type", "from", "to"))

    notices = {identity(e): e for e in last["changes"]}
    unclassified = 0
    for f in sorted(directory.glob("????-??-??-*.html")):
        day = date.fromisoformat(f.name[:10])
        if not INITIAL <= day <= today:
            continue
        url = appointments.BASE + f.name.replace("-", "/", 3)
        doc = BeautifulSoup(f.read_text(), "lxml")
        for p in doc.select("p"):
            text = " ".join(p.get_text().split())
            event = appointments.parse(day.isoformat(), url, text)
            if event:
                notices.setdefault(identity(event), event)
            elif text.startswith("The Holy Father has "):
                unclassified += 1
    changes = sorted(notices.values(), key=lambda e: e["date"], reverse=True)
    for k in events:
        for d, _, _, page in events[k]:
            if not re.fullmatch(r"b\d{4}[b-l]?", page):
                raise ValueError("Unexpected monthly index")
            when = date.fromisoformat(d + "-01" if len(d) == 7 else d)
            if page != f"b{when.year}" + (
                chr(96 + when.month) if when.month > 1 else ""
            ):
                raise ValueError("Career date does not match the source month")
    print(
        f"{len(people)} roster IDs, {len(missing)} unlisted, {len(changes)} notices, {unclassified} unclassified paragraphs"
    )
    return dict(
        pages=pages,
        people=people,
        events=events,
        changes=changes,
        cardinals=last["cardinals"],
        missing=missing,
        asOf=stamp.isoformat(),
    )


def snapshot():
    script = (ROOT / "public/personnel.js").read_text()
    return json.loads(script.removeprefix("window.PERSONNEL=").removesuffix(";\n"))


def previous():
    # A missing pointer produces HTTP 204 on the initial run. Treat all errors as failures.
    body = download(HOST + "/api/church/records")
    base = snapshot()
    if not body:
        return base
    last = json.loads(body)
    if last["checkedAt"][:10] < INITIAL.isoformat() or len(last["people"]) < 5600:
        raise ValueError("Invalid prior release")
    last["cardinals"] = base["cardinals"]
    # Preserve new reviewed notices and corrections from the offline edition.
    last["changes"].extend(base["changes"])
    return last


def encode(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(",", ":")).encode()


def package(records, inventory, previous_check, folder):
    directory = folder / "sources"
    rendered = folder / "rendered"
    (folder / "records.json").write_bytes(encode(records))
    subprocess.run(
        ["node", "scripts/pages.mjs", "--refresh", str(folder)], check=True, cwd=ROOT
    )
    with ZipFile(folder / "sources.zip", "w", ZIP_DEFLATED) as z:
        z.writestr("inventory.json", encode(inventory))
        for filename in sorted(inventory):
            z.write(directory / filename, filename)
    files = {"/api/church/records": folder / "records.json"}
    for p in sorted(rendered.rglob("*")):
        if p.is_file():
            files["/" + p.relative_to(rendered).as_posix().removesuffix(".html")] = p
    # The last member is private research evidence with no public route.
    files["sources.zip"] = folder / "sources.zip"
    index = dict(
        checkedAt=records["checkedAt"],
        previous=previous_check,
        asOf=records["asOf"],
        people=len(records["people"]),
        events=sum(map(len, records["events"].values())),
        notices=len(records["changes"]),
        unlisted=len(records["missing"]),
        sources=len(inventory),
        files={k: p.stat().st_size for k, p in files.items()},
    )
    with (folder / "release.bin").open("wb") as out:
        out.write(encode(index) + b"\n")
        for path in files.values():
            with path.open("rb") as f:
                shutil.copyfileobj(f, out)
    print(index | {"files": len(files)})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--seed", action="store_true", help="Start from the reviewed local baseline"
    )
    args = parser.parse_args()
    prior = snapshot() if args.seed else previous()
    previous_check = prior.get("checkedAt")
    now = datetime.now(timezone.utc)
    last = date.fromisoformat(previous_check[:10]) if previous_check else INITIAL
    first = last.replace(day=1) - timedelta(days=1)
    # Keep unsuccessful captures for inspection. Each run uses a clean staging directory.
    folder = OUT / now.strftime("%Y%m%dT%H%M%SZ")
    directory = folder / "sources"
    directory.mkdir(parents=True)
    inventory = capture(directory, first.replace(day=1), now.date())
    result = reconcile(prior, directory, now.date())
    result["checkedAt"] = now.isoformat(timespec="seconds").replace("+00:00", "Z")
    package(result, inventory, previous_check, folder)
    shutil.copyfile(folder / "release.bin", OUT / "release.bin")


if __name__ == "__main__":
    main()
