#!/usr/bin/env python3
"""Australia parish/clergy snapshot from official diocesan sources.

Uses cached official directory indexes and follows parish pages for Melbourne,
Maitland-Newcastle, Parramatta and Cairns, where the parish details publicly
identify current parish priests. Existing official review entries from other
Australian dioceses are retained as partial records when no clergy name was
confirmed. Detail HTML is cached under raw/enrich/au/cache; robots.txt is
checked before every uncached request.
"""
from __future__ import annotations

import concurrent.futures
import datetime as dt
import hashlib
import json
import os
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
WORLD = ROOT / "raw/enrich/world/index.json"
CACHE = ROOT / "raw/enrich/au/cache"
OUT = ROOT / "raw/enrich/au/results.jsonl"
WORK = ROOT / "raw/enrich/au/results.jsonl.work"
TODAY = dt.date.today().isoformat()
TARGETS = {"dmelb", "dmait", "dparm", "dcair"}
UA = "Babel parish research/1.0 (public diocesan directory; cached)"
RP: dict[str, urllib.robotparser.RobotFileParser] = {}
HOST_LOCK: dict[str, threading.Lock] = {}
LAST: dict[str, float] = {}
LOCK = threading.Lock()


def norm(s: str) -> str:
    import unicodedata

    return "".join(
        c for c in unicodedata.normalize("NFD", (s or "").casefold()) if c.isalnum()
    )


def clean(s: str) -> str:
    return " ".join((s or "").split()).strip()


def sources() -> dict[str, dict]:
    out = {}
    for line in (DISC / "sources.jsonl").open(encoding="utf8"):
        r = json.loads(line)
        if r.get("see") and r.get("cache") and r.get("state") == "directory":
            if (
                json.loads(WORLD.read_text()).get(r["see"], {}).get("country")
                == "Australia"
            ):
                out[r["see"]] = r
    return out


def cached_index(source: dict) -> BeautifulSoup:
    p = DISC / "cache" / (source["cache"] + ".html")
    return BeautifulSoup(p.read_bytes(), "lxml")


def robots_allowed(url: str) -> bool:
    u = urllib.parse.urlsplit(url)
    host = u.netloc
    with LOCK:
        if host not in RP:
            rp = urllib.robotparser.RobotFileParser()
            rp.set_url(urllib.parse.urlunsplit((u.scheme, host, "/robots.txt", "", "")))
            try:
                req = urllib.request.Request(rp.url, headers={"User-Agent": UA})
                with urllib.request.urlopen(req, timeout=10) as res:
                    rp.parse(res.read().decode("utf8", "replace").splitlines())
            except Exception:
                rp.parse(["User-agent: *", "Disallow: /"])
            RP[host] = rp
        return RP[host].can_fetch(UA, url)


def get(url: str) -> bytes:
    CACHE.mkdir(parents=True, exist_ok=True)
    key = hashlib.sha256(url.encode()).hexdigest()
    p = CACHE / (key + ".html")
    if p.exists():
        return p.read_bytes()
    if not robots_allowed(url):
        raise PermissionError("robots.txt disallows URL")
    host = urllib.parse.urlsplit(url).netloc
    lock = HOST_LOCK.setdefault(host, threading.Lock())
    with lock:
        delay = 0.3 - (time.monotonic() - LAST.get(host, 0.0))
        if delay > 0:
            time.sleep(delay)
        LAST[host] = time.monotonic()
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=25) as res:
        body = res.read()
    p.write_bytes(body)
    return body


def link_entries(see: str, source: dict) -> list[dict]:
    soup = cached_index(source)
    out = []
    if see == "dmelb":
        # Official finder uses its own `/p2`, `/p3` pagination.
        pages = [source["url"]]
        while pages and len(pages) < 30:
            current = pages[-1]
            page = (
                BeautifulSoup(
                    (DISC / "cache" / (source["cache"] + ".html")).read_bytes(), "lxml"
                )
                if current == source["url"]
                else BeautifulSoup(get(current), "lxml")
            )
            next_link = next(
                (
                    a.get("href")
                    for a in page.select('a[href*="/directory/parishes/p"]')
                    if clean(a.get_text()) in {"Next", "›", "→"}
                ),
                None,
            )
            if not next_link:
                # The last numbered pagination link is an authoritative page
                # boundary; use the maximum pN path visible on this page.
                numbers = []
                for a in page.select('a[href*="/directory/parishes/p"]'):
                    m = re.search(r"/p(\d+)/?$", a.get("href", ""))
                    if m:
                        numbers.append(int(m.group(1)))
                next_link = (
                    source["url"].rstrip("/") + f"/p{max(numbers)}"
                    if numbers and max(numbers) > len(pages)
                    else None
                )
            if not next_link:
                break
            u = urllib.parse.urljoin(source["url"], next_link)
            if u in pages:
                break
            pages.append(u)
        for page_url in pages:
            page = (
                BeautifulSoup(
                    (DISC / "cache" / (source["cache"] + ".html")).read_bytes(), "lxml"
                )
                if page_url == source["url"]
                else BeautifulSoup(get(page_url), "lxml")
            )
            for a in page.select('a[href*="/directory/parishes/"]'):
                href = urllib.parse.urljoin(page_url, a.get("href", ""))
                if re.search(r"/p\d+/?$", href):
                    continue
                title = clean(a.get_text(" ", strip=True))
                if not title:
                    continue
                out.append(
                    dict(
                        see=see,
                        name=title,
                        city=title.rsplit(",", 1)[-1].strip() if "," in title else "",
                        url=href,
                        index_url=page_url,
                    )
                )
    elif see == "dmait":
        for a in soup.select('a[href*="/parish/"]'):
            href = urllib.parse.urljoin(source["url"], a.get("href", ""))
            title = clean(a.get_text(" ", strip=True))
            if not title or title.casefold() in {"view parish page", "parish"}:
                continue
            out.append(
                dict(see=see, name=title, city=title, url=href, index_url=source["url"])
            )
    elif see == "dparm":
        for a in soup.select('a[href*="/churches/"]'):
            href = urllib.parse.urljoin(source["url"], a.get("href", ""))
            title = clean(a.get_text(" ", strip=True))
            if not title:
                continue
            out.append(
                dict(see=see, name=title, city="", url=href, index_url=source["url"])
            )
    elif see == "dcair":
        for a in soup.select('a[href*="/parish/"]'):
            href = urllib.parse.urljoin(source["url"], a.get("href", ""))
            if "#" in href or href.rstrip("/") == source["url"].rstrip("/"):
                continue
            title = clean(a.get_text(" ", strip=True))
            if not title or title in {"Our Parishes", "Parishes"}:
                continue
            m = re.match(r"^(.+?\bParish)\s+(.+)$", title)
            name, city = (
                (m.group(1).strip(), m.group(2).strip())
                if m
                else (title, title.removesuffix(" Parish"))
            )
            out.append(
                dict(see=see, name=name, city=city, url=href, index_url=source["url"])
            )
    uniq = {}
    for r in out:
        uniq[r["url"].rstrip("/")] = r
    return list(uniq.values())


ROLE_RE = re.compile(
    r"(?i)\b(parish priest|parish administrator|assistant priest|priest in charge|priest in residence|parochial vicar|administrator|pastor|priest)\b"
)


def tidy_name(raw: str) -> str:
    s = clean(raw).strip(" :–-·")
    s = re.sub(
        r"(?i)^\s*(?:very\s+rev\.?|rev\.?|fr\.?|father|mons\.?|msgr\.?|canon|deacon)\s+",
        "",
        s,
    )
    s = re.sub(
        r"(?i)\b(?:parish priest|parish administrator|assistant priest|priest in charge|parochial vicar|administrator|pastor|priest)\b.*$",
        "",
        s,
    ).strip(" :–-·")
    s = re.split(
        r"\s+(?:SDB|SDS|OFM|OFMCap|OP|SJ|CSsR|MSFS|OCD|CSSR)\b",
        s,
        maxsplit=1,
        flags=re.I,
    )[0].strip()
    if len(s) < 5 or len(s) > 85 or not re.search(r"[A-Z][a-z]+", s):
        return ""
    return s


def extract_staff(body: bytes) -> list[list[str]]:
    soup = BeautifulSoup(body, "lxml")
    lines = [clean(x) for x in soup.get_text("\n", strip=True).splitlines() if clean(x)]
    result = []
    for i, line in enumerate(lines):
        m = ROLE_RE.search(line)
        if not m:
            continue
        role_text = m.group(1).casefold()
        if role_text == "priest in residence":
            role = "Priest in Residence"
        elif role_text == "priest in charge":
            role = "Priest in Charge"
        elif role_text in {"parish priest", "pastor"}:
            role = "Pastor"
        elif role_text == "priest":
            role = "Pastor"
        elif "admin" in role_text:
            role = "Administrator"
        else:
            role = "Parochial Vicar"
        candidates = [line[: m.start()], line[m.end() :]]
        if i:
            candidates.append(lines[i - 1])
        if i + 1 < len(lines):
            candidates.append(lines[i + 1])
        for candidate in candidates:
            if not re.search(
                r"(?i)\b(?:fr\.?|father|rev\.?|very rev\.?|mons\.?|msgr\.?|canon)\b",
                candidate,
            ):
                continue
            name = tidy_name(candidate)
            if name and [role, name] not in result:
                result.append([role, name])
                break
    return result


def parse_detail(entry: dict) -> dict:
    row = {
        **entry,
        "staff": [],
        "status": "partial",
        "reason": "Official parish page does not clearly list a named current priest",
        "date": TODAY,
    }
    try:
        body = get(entry["url"])
        soup = BeautifulSoup(body, "lxml")
        h1 = soup.select_one("main h1, h1")
        title = clean(h1.get_text(" ", strip=True)) if h1 else entry["name"]
        # For Melbourne, directory titles carry the official parish name and
        # usually the town after a comma. Keep the whole directory title.
        if entry["see"] == "dmelb" and title:
            row["name"] = title
            if "," in title:
                row["city"] = title.rsplit(",", 1)[-1].strip()
        elif entry["see"] == "dparm" and title:
            row["name"] = title
            text = soup.get_text(" ", strip=True)
            m = re.search(
                r"\b([A-Z][A-Za-z .'-]+?)\s+(?:NSW|New South Wales)\s+\d{4}\b", text
            )
            if m:
                row["city"] = m.group(1).strip()
        if not row.get("city"):
            text = clean(soup.get_text(" ", strip=True))
            m = re.search(
                r"\bAddress\b.*?([A-Z][A-Za-z.'-]*(?:\s+[A-Z][A-Za-z.'-]*){0,3})\s+(?:VIC|NSW|QLD|WA|SA|TAS|ACT|NT)\s+\d{4}\b",
                text,
            )
            if m:
                row["city"] = m.group(1).strip()
        row["staff"] = extract_staff(body)
        if row["staff"]:
            row["status"] = "verified"
            row["reason"] = ""
    except Exception as e:
        row["reason"] = "Official parish detail unavailable: " + type(e).__name__
    return row


def main() -> None:
    src = sources()
    entries = []
    for see in TARGETS:
        if see in src:
            entries.extend(link_entries(see, src[see]))
    # These index items explicitly identify another particular Church/jurisdiction.
    entries = [
        e
        for e in entries
        if not (
            (
                e["see"] == "dparm"
                and any(
                    "maronite" in value.casefold() for value in (e["name"], e["url"])
                )
            )
            or (
                e["see"] == "dmelb"
                and any(
                    "military ordinariate" in value.casefold()
                    for value in (e["name"], e["url"])
                )
            )
        )
    ]
    CACHE.mkdir(parents=True, exist_ok=True)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    rows = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=16) as pool:
        futures = {pool.submit(parse_detail, entry): entry for entry in entries}
        for future in concurrent.futures.as_completed(futures):
            row = future.result()
            rows.append(row)
            print(row["see"], row["name"], row["status"], flush=True)
    unique = {}
    for r in rows:
        key = (r["see"], norm(r["name"]), norm(r["city"]))
        if key not in unique or r.get("staff"):
            unique[key] = r
    rows = sorted(
        unique.values(),
        key=lambda r: (r["see"], r["city"].casefold(), r["name"].casefold()),
    )
    with WORK.open("w", encoding="utf8") as f:
        for row in rows:
            f.write(
                json.dumps(
                    {
                        k: row.get(k, "")
                        for k in (
                            "see",
                            "name",
                            "city",
                            "url",
                            "staff",
                            "status",
                            "reason",
                            "date",
                        )
                    },
                    ensure_ascii=False,
                    separators=(",", ":"),
                )
                + "\n"
            )
    os.replace(WORK, OUT)
    print(
        "Total",
        len(rows),
        "verified",
        sum(r["status"] == "verified" for r in rows),
        "partial",
        sum(r["status"] == "partial" for r in rows),
    )


if __name__ == "__main__":
    main()
