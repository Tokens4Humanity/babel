#!/usr/bin/env python3
"""Extract current parish clergy from official German diocesan pages.

Initial source adapter: the Diocese of Mainz's official pastoral-area pages.
Pages and robots.txt are cached under raw/enrich/de/cache; results are written
through an atomic rename to raw/enrich/de/results.jsonl.
"""
from __future__ import annotations

import hashlib
import json
import os
import re
import time
import urllib.parse
import urllib.robotparser
import urllib.request
import urllib.error
from datetime import date
from pathlib import Path

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
OUTDIR = ROOT / "raw/enrich/de"
CACHE = OUTDIR / "cache"
OUT = OUTDIR / "results.jsonl"
WORK = OUT.with_suffix(".jsonl.work")
INDEX = "https://bistummainz.de/pfarreien/"
UA = "BabelParishResearch/1.0 (public directory indexing; cached, throttled)"
DELAY = 1.0
LAST_HOST: dict[str, float] = {}
ROBOTS: dict[str, urllib.robotparser.RobotFileParser | None] = {}
TODAY = date.today().isoformat()


def key(url: str) -> str:
    return hashlib.sha256(url.encode()).hexdigest()


def allowed(url: str) -> bool:
    p = urllib.parse.urlsplit(url)
    origin = f"{p.scheme}://{p.netloc}"
    if origin not in ROBOTS:
        rp = urllib.robotparser.RobotFileParser()
        try:
            req = urllib.request.Request(
                origin + "/robots.txt", headers={"User-Agent": UA}
            )
            with urllib.request.urlopen(req, timeout=15) as res:
                body = res.read().decode("utf-8", "replace")
            rp.parse(body.splitlines())
            ROBOTS[origin] = rp
        except urllib.error.HTTPError as exc:
            if exc.code == 404:
                # No robots file is published at this origin.
                rp.parse([])
                ROBOTS[origin] = rp
            else:
                ROBOTS[origin] = None
        except Exception:
            # Unknown robots policy is not permission to crawl.
            ROBOTS[origin] = None
    rp = ROBOTS[origin]
    return bool(rp and rp.can_fetch(UA, url))


def get(url: str) -> bytes:
    path = CACHE / (key(url) + ".html")
    if path.exists():
        return path.read_bytes()
    if not allowed(url):
        raise PermissionError("robots disallows URL or robots.txt unavailable")
    host = urllib.parse.urlsplit(url).netloc
    wait = DELAY - (time.monotonic() - LAST_HOST.get(host, 0.0))
    if wait > 0:
        time.sleep(wait)
    LAST_HOST[host] = time.monotonic()
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=25) as res:
        body = res.read()
    path.write_bytes(body)
    return body


def clean(value: str) -> str:
    return re.sub(r"\s+", " ", value or "").strip()


def directory_urls() -> list[tuple[str, str]]:
    soup = BeautifulSoup(get(INDEX), "lxml")
    found = {}
    for a in soup.select("a[href]"):
        u = urllib.parse.urljoin(INDEX, a.get("href", ""))
        path = urllib.parse.urlsplit(u).path.rstrip("/")
        label = clean(a.get_text(" ", strip=True))
        # Mainz groups its current pastoral areas below this official directory
        # path. Exclude region landing pages, maps, news and other unscoped links.
        if (
            urllib.parse.urlsplit(u).netloc == "bistummainz.de"
            and re.fullmatch(r"/pfarreien/in-der-region/[^/]+/[^/]+", path)
            and label
            and not any(
                x in (label + " " + path).casefold()
                for x in ("regionenkarte", "regionalstelle", "regionalseite")
            )
            and label.casefold() != "pfarreien"
        ):
            found[u] = label
    return sorted(found.items())


ROLE_MAP = {
    "leitender pfarrer": "Pastor",
    "pfarrer": "Pastor",
    "pfarradministrator": "Administrator",
    "administrator": "Administrator",
    "pfarrvikar": "Parochial Vicar",
    "kaplan": "Parochial Vicar",
    "priesterlicher mitarbeiter": "Parochial Vicar",
}


def structured_people(soup: BeautifulSoup) -> list[tuple[str, str, str]]:
    out = []
    for node in soup.select(".text-box"):
        text = clean(node.get_text(" ", strip=True))
        lines = [clean(x) for x in node.stripped_strings if clean(x)]
        # Require a staff-card role line. A street such as Pfarrer-Michel-Straße
        # or an office label like Pfarramt must never be treated as a role.
        role_line = next(
            (
                i
                for i, line in enumerate(lines)
                if any(
                    line.casefold() == pattern
                    or line.casefold().startswith(pattern + " ")
                    for pattern in ROLE_MAP
                )
            ),
            None,
        )
        if role_line is None:
            continue
        role_text = lines[role_line].casefold()
        role = next(
            v
            for pattern, v in ROLE_MAP.items()
            if role_text == pattern or role_text.startswith(pattern + " ")
        )
        # Mainz staff cards put an h4 role and name in adjacent text nodes;
        # JSON-LD Person names, when present, are the strongest extraction.
        name = ""
        parent = node.parent
        for script in parent.select('script[type="application/ld+json"]'):
            try:
                data = json.loads(script.string or script.get_text())
                if isinstance(data, dict):
                    name = clean(
                        str(data.get("givenName", ""))
                        + " "
                        + str(data.get("familyName", ""))
                    )
            except Exception:
                pass
        if not name:
            # The role is a heading; the card's first non-heading text line is the person's name.
            if role_line > 0:
                name = clean(" ".join(lines[:role_line]))
        if re.search(
            r"(?i)\b(?:pfarrei|pfarramt|kirchengemeinde|pastoralraum)\b", name
        ):
            name = ""
        if name and len(name) < 70 and [role, name] not in [[x[0], x[1]] for x in out]:
            out.append((role, name, text))
    return out


def parse_page(url: str, area: str) -> dict:
    body = get(url)
    soup = BeautifulSoup(body, "lxml")
    h1 = soup.select_one("main h1, h1")
    title = (
        clean(h1.get_text(" ", strip=True))
        if h1
        else clean(soup.title.get_text(" ", strip=True) if soup.title else "")
    )
    # These are official pastoral-area pages, some of which name their towns in
    # structured contact data. Use that locality rather than infer from a URL.
    city = ""
    staff = []
    for role, name, text in structured_people(soup):
        if not city:
            for script in soup.select('script[type="application/ld+json"]'):
                try:
                    data = json.loads(script.string or script.get_text())
                    if (
                        isinstance(data, dict)
                        and data.get("@type") == "Person"
                        and data.get("givenName") in name
                    ):
                        city = clean(
                            str(data.get("address", {}).get("addressLocality", ""))
                        )
                except Exception:
                    pass
        staff.append([role, name])
    # Some project pages mark the administrative locality in the headline.
    if not city:
        m = re.search(r"\(([^()]*)\)", title)
        if m:
            city = clean(m.group(1).split(",")[0])
    row = {
        "see": "dmain",
        "name": f"Pastoralraum {area}",
        "city": city,
        "url": url,
        "staff": staff,
        "status": "verified" if staff else "partial",
        "reason": (
            ""
            if staff
            else "Official diocesan page does not clearly list a named current priest"
        ),
        "date": TODAY,
    }
    return row


def main() -> None:
    CACHE.mkdir(parents=True, exist_ok=True)
    OUTDIR.mkdir(parents=True, exist_ok=True)
    rows = []
    urls = directory_urls()
    for i, (url, area) in enumerate(urls, 1):
        try:
            row = parse_page(url, area)
            rows.append(row)
            print(f"{i}/{len(urls)} {row['name']} {row['status']}", flush=True)
        except Exception as exc:
            reason = f"Official directory fetch failed: {type(exc).__name__}"
            if isinstance(exc, urllib.error.HTTPError):
                reason += f" {exc.code}"
            rows.append(
                {
                    "see": "dmain",
                    "name": f"Pastoralraum {area}",
                    "city": "",
                    "url": url,
                    "staff": [],
                    "status": "failed",
                    "reason": reason,
                    "date": TODAY,
                }
            )
            print(f"{i}/{len(urls)} failed {type(exc).__name__}", flush=True)
    dedup = {}
    for r in rows:
        k = (
            r["see"],
            clean(r["name"]).casefold(),
            clean(r["city"]).casefold(),
            r["url"],
        )
        dedup[k] = r
    with WORK.open("w", encoding="utf-8") as f:
        for row in sorted(
            dedup.values(), key=lambda r: (r["see"], r["name"].casefold(), r["url"])
        ):
            f.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")
    os.replace(WORK, OUT)
    vals = list(dedup.values())
    print(
        "Total",
        len(vals),
        "verified",
        sum(r["status"] == "verified" for r in vals),
        "partial",
        sum(r["status"] == "partial" for r in vals),
        "failed",
        sum(r["status"] == "failed" for r in vals),
    )


if __name__ == "__main__":
    main()
