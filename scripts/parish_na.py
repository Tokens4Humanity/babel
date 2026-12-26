#!/usr/bin/env python3
"""Build North American parish/clergy evidence from official diocesan directories.

Fetched pages are cached in raw/enrich/na/cache so reruns are repeatable and gentle.
Only public parish and clergy fields are retained in results.jsonl.
"""
from __future__ import annotations

import json
import re
import time
import urllib.request
from urllib.parse import urljoin
from datetime import date
from pathlib import Path
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "raw/enrich/na/cache"
OUT = ROOT / "raw/enrich/na/results.jsonl"
SOURCES = {
    "toronto": "https://www.archtoronto.org/en/contact-us/find-a-parish/",
    "baltimore": "https://www.archbalt.org/clergy-2/directory-of-priests-serving-in-the-archdiocese-of-baltimore/",
}
TODAY = date.today().isoformat()


def get(url: str, name: str) -> bytes:
    CACHE.mkdir(parents=True, exist_ok=True)
    p = CACHE / f"{name}.html"
    if p.exists():
        return p.read_bytes()
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "Mozilla/5.0 (compatible; Babel parish research/1.0)"},
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        body = resp.read()
    p.write_bytes(body)
    time.sleep(1)
    return body


def discovery_source(see: str) -> dict:
    p = ROOT / "raw/enrich/discovery/sources.jsonl"
    for line in p.open():
        row = json.loads(line)
        if row.get("see") == see and row.get("state") == "directory":
            return row
    raise ValueError(f"No approved public directory source recorded for {see}")


def discovery_html(source: dict) -> bytes:
    return (
        ROOT / "raw/enrich/discovery/cache" / (source["cache"] + ".html")
    ).read_bytes()


def clean(s: str) -> str:
    return " ".join(s.split())


def toronto() -> list[dict]:
    # The official finder paginates 21 results per page. Follow its own page links.
    first = BeautifulSoup(get(SOURCES["toronto"], "toronto-1"), "lxml")
    pages = [first]
    max_page = max(
        (
            int(a.get_text(strip=True))
            for a in first.select('a[href*="page="]')
            if a.get_text(strip=True).isdigit()
        ),
        default=1,
    )
    for page in range(2, max_page + 1):
        url = (
            SOURCES["toronto"]
            + f"?parish=&address=&city=&postalCode=&massTime=&massType=&massLanguage=&cLatLng=&page={page}"
        )
        pages.append(BeautifulSoup(get(url, f"toronto-{page}"), "lxml"))
    out = []
    for page_no, soup in enumerate(pages, 1):
        source_url = (
            SOURCES["toronto"]
            if page_no == 1
            else SOURCES["toronto"] + f"?page={page_no}"
        )
        for link in soup.select("a.placemass-search-results-placename[data-target]"):
            target = link.get("data-target", "").lstrip("#")
            modal = soup.find(id=target)
            card = link.find_parent(class_=re.compile(r"col-"))
            if not modal or not card:
                continue
            name = clean(link.get_text(" ", strip=True))
            address = card.select_one(".placemass-search-results-address")
            address_lines = (
                [clean(x) for x in address.stripped_strings] if address else []
            )
            last_line = address_lines[-1] if address_lines else ""
            city = re.sub(r",\s*[A-Z]\d[A-Z]\s*\d[A-Z]\d$", "", last_line).strip()
            staff = []
            clergy_text = ""
            for row in modal.select(".row"):
                t = clean(row.get_text(" ", strip=True))
                if t.startswith("Clergy") or re.match(r"^Rev\.?\s", t):
                    clergy_text = t
            clergy_text = re.sub(r"^Clergy\s*:?\s*", "", clergy_text)
            pat = re.compile(
                r"((?:Rev\.?|Fr\.?)\s+.+?)\s+(Pastor|Associate Pastor|Parochial Vicar|Priest in Residence|Administrator|Priest Moderator|Chaplain)(?=\s|$)"
            )
            for m2 in pat.finditer(clergy_text):
                person = re.sub(
                    r"^(?:Rev\.?|Fr\.?)\s+", "", clean(m2.group(1)).strip(" :")
                )
                role = m2.group(2)
                if person and [role, person] not in staff:
                    staff.append([role, person])
            out.append(
                {
                    "see": "dtoro",
                    "name": name,
                    "city": city,
                    "url": source_url,
                    "staff": staff,
                    "status": "verified" if staff else "partial",
                    "reason": (
                        "" if staff else "No named clergy in official detail card"
                    ),
                    "date": TODAY,
                }
            )
    return out


def baltimore() -> list[dict]:
    soup = BeautifulSoup(get(SOURCES["baltimore"], "baltimore"), "lxml")
    table = next(
        (
            t
            for t in soup.select("table")
            if "Parish / Ministry Site" in t.get_text(" ", strip=True)
        ),
        None,
    )
    if table is None:
        return [
            {
                "see": "dbalt",
                "name": "",
                "city": "",
                "url": SOURCES["baltimore"],
                "staff": [],
                "status": "failed",
                "reason": "Official clergy assignment table not found",
                "date": TODAY,
            }
        ]
    grouped: dict[tuple[str, str], list[list[str]]] = {}
    for tr in table.select("tr")[1:]:
        cols = [clean(td.get_text(" ", strip=True)) for td in tr.select("th,td")]
        if len(cols) < 4:
            continue
        person, role, site = cols[1], cols[2], cols[3]
        if (
            not person
            or not site
            or not role
            or role.lower() in {"retired", "on leave"}
        ):
            continue
        # Assignment records often list multiple parishes under one pastorate.
        if role not in {
            "Pastor",
            "Associate Pastor",
            "Parochial Vicar",
            "Administrator",
            "Rector",
        }:
            continue
        site = re.sub(r"^Pastorate of\s+", "", site)
        city_match = re.search(r",\s*([A-Z][A-Za-z .’'-]+)$", site)
        city = city_match.group(1).strip() if city_match else ""
        parish_part = site[: city_match.start()] if city_match else site
        chunks = re.split(r"\s+&\s+|\s+and\s+(?=[A-Z])", parish_part)
        for chunk in chunks:
            chunk = clean(chunk.strip(" ,;"))
            if not re.search(
                r"\b(Parish|Church|Catholic Community|Mission|Basilica|Shrine)\b",
                chunk,
                re.I,
            ):
                # The diocese's table mixes parish ministry with schools, hospitals and offices.
                continue
            name = chunk
            key = (name, city)
            staff = [role, person]
            if name and staff not in grouped.setdefault(key, []):
                grouped[key].append(staff)
    return [
        {
            "see": "dbalt",
            "name": n,
            "city": c,
            "url": SOURCES["baltimore"],
            "staff": staff,
            "status": "verified",
            "reason": "",
            "date": TODAY,
        }
        for (n, c), staff in sorted(grouped.items())
    ]


def parish_staff(text: str) -> list[list[str]]:
    found = []
    patterns = [
        (
            re.compile(
                r"(?:Rev\.?|Fr\.?)\s+([^,;]+?)\s*,?\s+(Pastor|Associate Pastor|Parochial Vicar|Administrator|Rector|Priest in Residence)\b",
                re.I,
            ),
            "name-role",
        ),
        (
            re.compile(
                r"\b(Pastor|Associate Pastor|Parochial Vicar|Administrator|Rector)\s*:\s*(?:Rev\.?|Fr\.?)\s+([^:;]+?)(?=\s+(?:Deacon|Associate|Parochial|Pastor|Office|Staff|$))",
                re.I,
            ),
            "role-name",
        ),
    ]
    for pattern, mode in patterns:
        for m in pattern.finditer(text):
            role, name = (
                (m.group(2), m.group(1))
                if mode == "name-role"
                else (m.group(1), m.group(2))
            )
            name = clean(name).strip(" ,.;")
            role = clean(role).title()
            if name and [role, name] not in found:
                found.append([role, name])
    return found


def parish_page_rows(see: str, source: dict, pattern: str) -> list[dict]:
    index = BeautifulSoup(discovery_html(source), "lxml")
    base = source.get("home") or source["url"]
    anchors = []
    seen_urls = set()
    for a in index.select("a[href]"):
        href = a.get("href", "")
        label = clean(a.get_text(" ", strip=True))
        url = urljoin(base, href)
        if not re.search(pattern, url, re.I) or not label or url in seen_urls:
            continue
        if label.lower() in {
            "parishes",
            "our parishes",
            "find a parish",
            "parish directory",
        }:
            continue
        seen_urls.add(url)
        anchors.append((label, url))
    out = []
    for ix, (label, url) in enumerate(anchors, 1):
        slug = re.sub(r"[^a-z0-9]+", "-", url.lower()).strip("-")[-100:]
        bits = re.split(r"\s+[–—-]\s+", label)
        indexed_name = bits[0].strip() if bits else label
        indexed_city = bits[-1].strip() if len(bits) > 1 else ""
        marker = CACHE / f"{see}-{slug}.failed"
        if marker.exists():
            out.append(
                {
                    "see": see,
                    "name": indexed_name,
                    "city": indexed_city,
                    "url": url,
                    "staff": [],
                    "status": "failed",
                    "reason": marker.read_text().strip()
                    or "Cached detail request failed",
                    "date": TODAY,
                }
            )
            continue
        try:
            raw = get(url, f"{see}-{slug}")
            if b"/.well-known/sgcaptcha" in raw or len(raw) < 1000:
                marker.write_text(
                    "Official site returned an anti-bot challenge or incomplete page"
                )
                out.append(
                    {
                        "see": see,
                        "name": indexed_name,
                        "city": indexed_city,
                        "url": url,
                        "staff": [],
                        "status": "failed",
                        "reason": "Official site returned an anti-bot challenge or incomplete page",
                        "date": TODAY,
                    }
                )
                continue
            page = BeautifulSoup(raw, "lxml")
            text = clean(page.get_text(" ", strip=True))
        except Exception as exc:
            reason = f"Public page unavailable: {type(exc).__name__}"
            marker.write_text(reason)
            out.append(
                {
                    "see": see,
                    "name": indexed_name,
                    "city": indexed_city,
                    "url": url,
                    "staff": [],
                    "status": "failed",
                    "reason": reason,
                    "date": TODAY,
                }
            )
            continue
        name = label
        city = ""
        # Official indexes often include “parish — city”; this is useful if a detail page omits it.
        bits = re.split(r"\s+[–—-]\s+", label)
        if len(bits) > 1:
            name, city = bits[0].strip(), bits[-1].strip()
        addr = re.search(
            r"\bAddress\s*:?\s*(.{5,180}?)\s+(?:Phone|Telephone|Staff|Pastor|Weekend|Mass|Contact|Office)\b",
            text,
            re.I,
        )
        if addr:
            loc = addr.group(1)
            city_match = re.search(
                r"([A-Za-z .’'-]+),\s*(?:PA|NY|CA|IL|MN|ID|BC|SK|ON|QC)\b", loc
            )
            if city_match:
                city = (
                    city_match.group(1).strip().split()[-1]
                    if len(city_match.group(1).split()) > 2
                    else city_match.group(1).strip()
                )
        staff = parish_staff(text)
        out.append(
            {
                "see": see,
                "name": name,
                "city": city,
                "url": url,
                "staff": staff,
                "status": "verified" if staff else "partial",
                "reason": (
                    ""
                    if staff
                    else "Official parish page does not list a named clergy assignment"
                ),
                "date": TODAY,
            }
        )
    print(see, "indexed", len(anchors))
    return out


def boise() -> list[dict]:
    source = discovery_source("dbois")
    soup = BeautifulSoup(discovery_html(source), "lxml")
    out = []
    # Boise’s official Wix directory has one H4 heading and data card per location.
    for heading in soup.select("h4"):
        name = clean(heading.get_text(" ", strip=True)).title()
        box = heading.parent.parent
        text = clean(box.get_text(" ", strip=True))
        m = re.search(r"CITY:\s*(.+?)\s+PRIEST:\s*(.+?)\s+ADDRESS:", text, re.I)
        if not m:
            continue
        city, priest = clean(m.group(1)), clean(m.group(2))
        if not name or not city or not priest or name.casefold() == city.casefold():
            continue
        out.append(
            {
                "see": "dbois",
                "name": name,
                "city": city,
                "url": source["url"],
                "staff": [
                    [
                        "Priest",
                        re.sub(
                            r"^(?:Rev\.\s+Fr\.?|Rev\.?|Father|Fr\.?)\s+",
                            "",
                            priest,
                            flags=re.I,
                        ),
                    ]
                ],
                "status": "verified",
                "reason": "",
                "date": TODAY,
            }
        )
    return out


def new_ulm() -> list[dict]:
    source = discovery_source("dnewu")
    index = BeautifulSoup(discovery_html(source), "lxml")
    links = []
    for a in index.select("a[href]"):
        label = clean(a.get_text(" ", strip=True))
        href = a.get("href", "")
        if not re.search(r",\s*MN\s*\d{5}", label) or not href.startswith("/"):
            continue
        links.append((label, urljoin(source["home"], href)))
    out = []
    seen = set()
    for label, url in links:
        if url in seen:
            continue
        seen.add(url)
        city = re.sub(r",\s*MN\s*\d{5}.*$", "", label).strip()
        slug = re.sub(r"[^a-z0-9]+", "-", url.lower()).strip("-")[-100:]
        try:
            page = BeautifulSoup(get(url, f"dnewu-{slug}"), "lxml")
            h2 = page.select_one("h2")
            name = clean(h2.get_text(" ", strip=True)) if h2 else label
            name = re.sub(r"\s*-\s*Deanery\s+\d+.*$", "", name, flags=re.I)
            out.append(
                {
                    "see": "dnewu",
                    "name": name,
                    "city": city,
                    "url": url,
                    "staff": [],
                    "status": "partial",
                    "reason": "Official parish location page does not list a named clergy assignment",
                    "date": TODAY,
                }
            )
        except Exception as exc:
            out.append(
                {
                    "see": "dnewu",
                    "name": label,
                    "city": city,
                    "url": url,
                    "staff": [],
                    "status": "failed",
                    "reason": f"Public page unavailable: {type(exc).__name__}",
                    "date": TODAY,
                }
            )
    print("dnewu indexed", len(out))
    return out


def fall_river() -> list[dict]:
    source = discovery_source("dfall")
    soup = BeautifulSoup(discovery_html(source), "lxml")
    out = []
    for card in soup.select(".parish-card"):
        a = card.select_one(".parish-card__title a")
        loc = card.select_one(".parish-card__location")
        if not a:
            continue
        address = clean(loc.get_text(" ", strip=True)) if loc else ""
        m = re.search(
            r"\b(?:Street|St\.?|Road|Rd\.?|Avenue|Ave\.?|Drive|Dr\.?|Boulevard|Blvd\.?|Way|Lane|Place|Court|Highway|Pkwy|Circle)\s+([A-Za-z .'-]+),\s*MA\b",
            address,
            re.I,
        )
        city = clean(m.group(1)) if m else ""
        out.append(
            {
                "see": "dfall",
                "name": clean(a.get_text(" ", strip=True)),
                "city": city,
                "url": source["url"],
                "staff": [],
                "status": "partial",
                "reason": "Official parish directory lists location but no public clergy assignment",
                "date": TODAY,
            }
        )
    return out


def oakland() -> list[dict]:
    source = discovery_source("doakl")
    pages = [BeautifulSoup(discovery_html(source), "lxml")]
    for n in range(2, 10):
        url = f"https://www.oakdiocese.org/parishes/page/{n}/"
        pages.append(BeautifulSoup(get(url, f"doakl-page-{n}"), "lxml"))
    out = []
    seen = set()
    for page in pages:
        for card in page.select(".content"):
            h = card.select_one("h3")
            place = card.select_one("h4.designation")
            if not h or not place:
                continue
            name, address = clean(h.get_text(" ", strip=True)), clean(
                place.get_text(" ", strip=True)
            )
            city = address.rsplit(",", 1)[-1].strip()
            if name in seen:
                continue
            seen.add(name)
            out.append(
                {
                    "see": "doakl",
                    "name": name,
                    "city": city,
                    "url": source["url"],
                    "staff": [],
                    "status": "partial",
                    "reason": "Official parish directory lists location but no public clergy assignment",
                    "date": TODAY,
                }
            )
    return out


def main() -> None:
    rows = toronto() + baltimore() + boise() + new_ulm() + fall_river() + oakland()
    rows += parish_page_rows("dalbn", discovery_source("dalbn"), r"/parishes/parish/")
    rows += parish_page_rows("dharr", discovery_source("dharr"), r"/parishes/[^/]+/?$")
    # Keep one stable record per diocesan parish label and city.
    unique = {}
    for row in rows:
        key = (
            (row["see"], row["url"])
            if row["status"] == "failed"
            else (row["see"], row["name"], row["city"])
        )
        unique[key] = row
    rows = sorted(unique.values(), key=lambda x: (x["see"], x["city"], x["name"]))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        "".join(
            json.dumps(r, ensure_ascii=False, separators=(",", ":")) + "\n"
            for r in rows
        )
    )
    print(f"wrote {len(rows)} rows to {OUT}")
    for see in ("dtoro", "dbalt"):
        rs = [r for r in rows if r["see"] == see]
        print(
            see,
            len(rs),
            "verified",
            sum(r["status"] == "verified" for r in rs),
            "partial",
            sum(r["status"] == "partial" for r in rs),
        )


if __name__ == "__main__":
    main()
