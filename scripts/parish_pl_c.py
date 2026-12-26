#!/usr/bin/env python3
"""Polish parish and clergy enrichment from five official diocesan directories.

Directory indexes are read from the existing discovery cache. Detail pages are
fetched only when the site's robots.txt allows them and cached locally under
raw/enrich/pl_c/cache. Only explicitly named current clergy appointments are
included. The Tarnów directory's linked parish pages do not identify a current
incumbent, so those entries remain partial rather than inferred.
"""
from __future__ import annotations

import concurrent.futures
import datetime as dt
import hashlib
import json
import re
import threading
import time
import urllib.parse
import urllib.request
import urllib.robotparser
from pathlib import Path

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
DISC = ROOT / "raw/enrich/discovery"
CACHE = ROOT / "raw/enrich/pl_c/cache"
OUT = ROOT / "raw/enrich/pl_c/results.jsonl"
WORK = ROOT / "raw/enrich/pl_c/results.jsonl.work"
TODAY = dt.date.today().isoformat()
SOURCES = {"dtarn", "dwarm", "dwloc", "dwroc", "dzalu"}
UA = "Babel parish research/1.0 (public diocesan directory; cached)"
locks: dict[str, threading.Lock] = {}
last_request: dict[str, float] = {}
robots: dict[str, urllib.robotparser.RobotFileParser] = {}
global_lock = threading.Lock()


def clean(s: str) -> str:
    return " ".join((s or "").split()).strip()


def get_source_rows() -> dict[str, dict]:
    out = {}
    for line in (DISC / "sources.jsonl").open(encoding="utf8"):
        row = json.loads(line)
        if row.get("see") in SOURCES and row.get("state") == "directory":
            out[row["see"]] = row
    return out


def get_index(source: dict) -> bytes:
    return (DISC / "cache" / (source["cache"] + ".html")).read_bytes()


def robot_ok(url: str) -> bool:
    host = urllib.parse.urlsplit(url).netloc
    with global_lock:
        if host not in robots:
            rp = urllib.robotparser.RobotFileParser()
            rp.set_url(
                urllib.parse.urlunsplit(
                    (urllib.parse.urlsplit(url).scheme, host, "/robots.txt", "", "")
                )
            )
            try:
                req = urllib.request.Request(rp.url, headers={"User-Agent": UA})
                with urllib.request.urlopen(req, timeout=10) as r:
                    rp.parse(r.read().decode("utf8", "replace").splitlines())
            except Exception:
                rp.parse(["User-agent: *", "Disallow: /"])
            robots[host] = rp
        return robots[host].can_fetch(UA, url)


def fetch(url: str) -> bytes:
    key = hashlib.sha256(url.encode()).hexdigest()
    path = CACHE / (key + ".html")
    if path.exists():
        return path.read_bytes()
    if not robot_ok(url):
        raise PermissionError("robots.txt disallows detail page")
    host = urllib.parse.urlsplit(url).netloc
    lock = locks.setdefault(host, threading.Lock())
    with lock:
        delay = 0.35 - (time.monotonic() - last_request.get(host, 0.0))
        if delay > 0:
            time.sleep(delay)
        last_request[host] = time.monotonic()
    # Keep the host lock only for pacing; let network responses overlap.
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=20) as r:
        data = r.read()
    CACHE.mkdir(parents=True, exist_ok=True)
    path.write_bytes(data)
    return data


def source_entries(see: str, source: dict) -> list[dict]:
    soup = BeautifulSoup(get_index(source), "lxml")
    entries = []
    if see == "dtarn":
        for row in soup.select(".custom-table__row"):
            city_el = row.select_one(".custom-table__column--left span")
            name_el = row.select_one(".custom-table__column--large span")
            a = row.select_one('a[href*="/parafie/"]')
            if not (city_el and name_el and a):
                continue
            city, name = clean(city_el.get_text()), clean(name_el.get_text())
            entries.append(
                dict(
                    see=see,
                    name=name,
                    city=city,
                    url=urllib.parse.urljoin(source["url"], a["href"]),
                    index_url=source["url"],
                )
            )
    elif see in {"dwroc", "dwloc"}:
        for row in soup.select("tr"):
            cells = row.select("td")
            a = row.select_one("a[href]")
            if len(cells) < 2 or not a:
                continue
            city, name = clean(cells[0].get_text()), clean(cells[1].get_text())
            if not city or not name:
                continue
            entries.append(
                dict(
                    see=see,
                    name=name,
                    city=city,
                    url=urllib.parse.urljoin(source["url"], a["href"]),
                    index_url=source["url"],
                )
            )
    elif see == "dzalu":
        for a in soup.select('a[href*="/parafie/parafia-"]'):
            n = a.select_one(".name")
            c = a.select_one(".town")
            if not n:
                continue
            name, city = clean(n.get_text()), clean(c.get_text()) if c else ""
            entries.append(
                dict(
                    see=see,
                    name=name,
                    city=city,
                    url=urllib.parse.urljoin(source["url"], a["href"]),
                    index_url=source["url"],
                )
            )
    elif see == "dwarm":
        for card in soup.select("article.parish"):
            a = card.select_one('a[href*="/parafie/"]')
            h = card.select_one("h2 a, h2")
            if not (a and h):
                continue
            full = clean(h.get_text())
            city, sep, name = full.partition(". ")
            if not sep:
                city, name = "", full
            entries.append(
                dict(
                    see=see,
                    name=name,
                    city=city,
                    url=urllib.parse.urljoin(source["url"], a["href"]),
                    index_url=source["url"],
                )
            )
    return entries


ROLE_RE = re.compile(
    r"(?i)\b(prob[oó]szcz(?:owie)?|administrator(?: parafii)?|wikariusz(?: zakonny)?|rezydent)\b"
)
NAME_PREFIX = re.compile(
    r"(?i)^\s*(?:ks\.?|x\.?|o\.?|ojciec|br\.?|mgr|dr|lic\.?|ks\.\s*dr)\s*"
)


def person_name(raw: str) -> str:
    s = clean(raw)
    s = re.sub(r"(?i)^\s*(?:ksiądz|ks\.?|x\.?|ojciec|o\.?|br\.?)\s*", "", s)
    s = re.sub(r"(?i)\b(?:kanonik|mgr|dr|lic\.?|prof\.?|ks\.)\b\s*", "", s)
    s = re.split(
        r"\s+-\s+|\s+(?:OFM|OFMConv|SDS|SDB|CSsR|MIC|CM|SAC|SJ|OP)\b",
        s,
        maxsplit=1,
        flags=re.I,
    )[0]
    s = clean(s).strip(" .,:;–-")
    if len(s) < 5 or len(s) > 85 or not re.search(r"[A-ZĄĆĘŁŃÓŚŹŻ][a-ząćęłńóśźż]+", s):
        return ""
    return s


def extract_staff(body: bytes, entry: dict) -> list[list[str]]:
    soup = BeautifulSoup(body, "lxml")
    lines = [clean(x) for x in soup.get_text("\n", strip=True).splitlines() if clean(x)]
    # Keep the current clergy section and discard historical clergy after the
    # next content heading. This avoids treating past appointments as current.
    starts = [
        i + 1
        for i, line in enumerate(lines)
        if re.fullmatch(
            r"(?i)(księża(?: w parafii| pracujący w parafii)?|kapłani pracujący w parafii|duchowni)",
            line,
        )
    ]
    if not starts:
        return []
    # Menus repeat this label near the top; the last exact heading is the
    # parish's own clergy section on these official sites.
    start = max(starts)
    section = lines[start : start + 45]
    stop_re = re.compile(
        r"(?i)^(kościoły|kościoły i kaplice|historia parafii|kapłani, którzy pracowali|proboszczowie|wikariusze|msze święte|kontakt|adres|dekanat)\b"
    )
    clipped = []
    for line in section:
        if stop_re.search(line):
            break
        clipped.append(line)
    out = []
    for i, line in enumerate(clipped):
        m = ROLE_RE.search(line)
        if not m:
            continue
        role_text = m.group(1).casefold()
        if "prob" in role_text:
            role = "Pastor"
        elif "admin" in role_text:
            role = "Administrator"
        elif "wikariusz" in role_text:
            role = "Parochial Vicar"
        else:
            continue
        # Current diocesan layouts place the name immediately before or after
        # the role; retain only a bounded local line and require a name marker.
        candidates = [line[: m.start()], line[m.end() :]]
        if i:
            candidates.append(clipped[i - 1])
        if i + 1 < len(clipped):
            candidates.append(clipped[i + 1])
        name = ""
        for candidate in candidates:
            if re.search(r"(?i)\b(?:od\s+\d{4}|\d{4}\s*[-–])", candidate):
                continue
            # Require the explicit Polish clerical prefix present in these
            # sources; nearby menu text must never become a person's name.
            if not re.match(
                r"(?i)^\s*(?:ksiądz\b|ks\.?\s|x\.?\s|ojciec\b|o\.\s|br\.?\s)", candidate
            ):
                continue
            n = person_name(candidate)
            if n:
                name = n
                break
        if name and [role, name] not in out:
            out.append([role, name])
    return out


def process(entry: dict) -> dict:
    row = {
        **entry,
        "staff": [],
        "status": "partial",
        "reason": "Official directory entry does not list a named current parish appointment",
        "date": TODAY,
    }
    # Tarnów parish pages state no current named incumbent; their official index
    # still confirms parish and municipality.
    if entry["see"] == "dtarn":
        return row
    try:
        body = fetch(entry["url"])
        row["staff"] = extract_staff(body, entry)
        if row["staff"]:
            row["status"] = "verified"
            row["reason"] = ""
        else:
            row["reason"] = (
                "Official parish detail page does not clearly name a current parish priest"
            )
    except Exception as e:
        row["reason"] = "Official parish detail unavailable: " + type(e).__name__
    return row


def main() -> None:
    sources = get_source_rows()
    entries = []
    for see in sorted(SOURCES):
        entries.extend(source_entries(see, sources[see]))
    # Deduplicate the official index records by see and canonical detail URL.
    unique = {}
    for row in entries:
        unique[(row["see"], row["url"].rstrip("/"))] = row
    entries = list(unique.values())
    CACHE.mkdir(parents=True, exist_ok=True)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    WORK.write_text("", encoding="utf8")
    rows = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
        futures = {pool.submit(process, entry): entry for entry in entries}
        for future in concurrent.futures.as_completed(futures):
            row = future.result()
            rows.append(row)
            print(row["see"], row["name"], row["status"], flush=True)
    rows.sort(key=lambda r: (r["see"], r["city"].casefold(), r["name"].casefold()))
    with WORK.open("w", encoding="utf8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")
    import os

    os.replace(WORK, OUT)
    counts = {}
    for row in rows:
        c = counts.setdefault(row["see"], [0, 0])
        c[0] += 1
        c[1] += bool(row["staff"])
    print("Total", len(rows), counts)


if __name__ == "__main__":
    main()
