#!/usr/bin/env python3
"""Collect public Brazilian parish directory records from permitted sources.

Sources currently supported:
* WayHub public diocese directories (robots.txt permits public pages): broad parish
  names, cities and diocese attribution.
* Archdiocese of Campinas parish pages: current clergy where the parish page names
  them. Both source HTML and a URL/hash manifest are retained under raw/enrich/br.

The CNBB CDIC-BR portal is deliberately excluded: its robots.txt disallows generic
automated access. Use --limit-dioceses to bound a run; local HTML cache makes runs
resumable. Request pacing is per-host and sequential.
"""
from __future__ import annotations

import argparse
from datetime import date, datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import sys
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import Request, urlopen
from urllib.robotparser import RobotFileParser

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "raw/enrich/br"
CACHE = OUT / "sources"
RESULT = OUT / "results.jsonl"
MANIFEST = OUT / "sources.json"
WAY = "https://www.wayhub.app"
CAMP = "https://www.arquidiocesecampinas.com.br"
TODAY = date.today().isoformat()
DELAY = 0.35
UA = "BabelParishResearch/1.0 (public directory; contact: project documentation)"


def get(url: str, cache_name: str, refresh: bool = False) -> bytes:
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / cache_name
    if path.exists() and not refresh:
        return path.read_bytes()
    time.sleep(DELAY)
    req = Request(url, headers={"User-Agent": UA})
    with urlopen(req, timeout=25) as response:
        if response.status != 200:
            raise RuntimeError(f"HTTP {response.status}")
        body = response.read(12_000_001)
    if len(body) > 12_000_000:
        raise RuntimeError("response exceeds 12 MB")
    path.write_bytes(body)
    manifest = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    manifest[cache_name] = {"url": url, "sha256": hashlib.sha256(body).hexdigest(),
                            "retrieved": datetime.now(timezone.utc).isoformat(timespec="seconds")}
    MANIFEST.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + "\n")
    return body


def require_robots_allow(base: str, path: str) -> None:
    robots_url = base.rstrip("/") + "/robots.txt"
    req = Request(robots_url, headers={"User-Agent": UA})
    with urlopen(req, timeout=15) as response:
        if response.status != 200:
            raise RuntimeError(f"cannot verify robots policy at {robots_url}: HTTP {response.status}")
        lines = response.read(500_000).decode("utf-8", "replace").splitlines()
    parser = RobotFileParser(robots_url)
    parser.parse(lines)
    target = base.rstrip("/") + path
    if not parser.can_fetch(UA, target):
        raise RuntimeError(f"robots.txt disallows requested path {target}")


def load_results() -> dict[tuple[str, str], dict]:
    rows = {}
    if RESULT.exists():
        for line in RESULT.read_text().splitlines():
            try:
                row = json.loads(line)
                rows[(row["see"], row["name"].casefold())] = row
            except (ValueError, KeyError):
                continue
    return rows


def save_results(rows: dict[tuple[str, str], dict]) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    tmp = RESULT.with_suffix(".jsonl.tmp")
    with tmp.open("w") as f:
        for row in sorted(rows.values(), key=lambda x: (x["see"], x["city"].casefold(), x["name"].casefold())):
            f.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")
    tmp.replace(RESULT)


def fold(s: str) -> str:
    import unicodedata
    return "".join(c for c in unicodedata.normalize("NFKD", s.casefold()) if c.isalnum())


def see_index() -> dict[str, str]:
    roster = json.loads((ROOT / "data/church-roster.json").read_text())["people"]
    # Match the circumscription's indexed name (church-roster row[3]) to public directory text.
    vals = {}
    for row in roster.values():
        if row[4] == "Brazil" and row[2]:
            vals.setdefault(row[2], set()).add(fold(row[3]))
    return {see: next(iter(names)) for see, names in vals.items() if len(names) == 1}


def directory_roster() -> dict[str, str]:
    roster = json.loads((ROOT / "data/church-roster.json").read_text())["people"]
    return {r[2]: r[3] for r in roster.values() if r[4] == "Brazil" and r[2]}


def identify_see(label: str, roster: dict[str, str]) -> str | None:
    key = fold(label)
    hits = [see for see, name in roster.items() if fold(name) == key or fold(name) in key or key in fold(name)]
    return hits[0] if len(set(hits)) == 1 else None


def wayhub_directories(limit: int | None, rows: dict, roster: dict, refresh: bool) -> int:
    # Root directory links to all dioceses; each public directory page lists parishes.
    root_url = WAY + "/dioceses"
    body = get(root_url, "wayhub-dioceses-index.html", refresh)
    soup = BeautifulSoup(body, "lxml")
    urls = list(dict.fromkeys(WAY + a["href"] for a in soup.select('a[href^="/dioceses/"]')))
    if limit:
        urls = urls[:limit]
    count = 0
    for idx, url in enumerate(urls, 1):
        slug = url.rsplit("/", 1)[-1]
        try:
            html = get(url, f"wayhub-dio-{slug}.html", refresh)
            doc = BeautifulSoup(html, "lxml")
            title = doc.select_one("h1")
            label = title.get_text(" ", strip=True) if title else ""
            see = identify_see(label, roster)
            if not see:
                # Ignore non-Latin/other rites and ambiguous directory names rather than guess.
                continue
            # Each expandable group is one parish; the page also lists its matrix
            # church separately, so only the group summaries count as parishes.
            for detail in doc.select("details.dio-par"):
                name = detail.select_one("summary b")
                if not name:
                    continue
                parish = name.get_text(" ", strip=True)
                heading = detail.parent.select_one(":scope > .dio-cidt h3")
                city = heading.get_text(" ", strip=True) if heading else ""
                if not parish or not city:
                    continue
                source_url = url
                key = (see, parish.casefold())
                rows[key] = {"see": see, "name": parish, "city": city, "url": source_url,
                             "staff": [], "status": "partial", "reason": "WayHub lists parish and city but no current parish clergy.", "date": TODAY}
                count += 1
            if idx % 25 == 0:
                save_results(rows)
                print(f"directory pages {idx}/{len(urls)}; rows {len(rows)}", flush=True)
        except (HTTPError, URLError, TimeoutError, RuntimeError) as e:
            print(f"directory failed {url}: {e}", file=sys.stderr, flush=True)
    save_results(rows)
    return count


def campinas(rows: dict, roster: dict, refresh: bool) -> int:
    see = identify_see("Campinas", roster)
    # exact roster label is Arquidiocese de Campinas; identify with canonical page title instead
    see = see or identify_see("Arquidiocese de Campinas", roster)
    if not see:
        see = next((k for k, v in roster.items() if "campinas" in fold(v)), None)
    if not see:
        print("Could not safely match Campinas to a roster see id", file=sys.stderr)
        return 0
    url = CAMP + "/paroquias/"
    html = get(url, "campinas-paroquias-index.html", refresh)
    doc = BeautifulSoup(html, "lxml")
    links = list(dict.fromkeys(a["href"] if a["href"].startswith(CAMP + "/location/") else CAMP + a["href"]
                               for a in doc.select('a[href*="/location/"]')
                               if a.get("href", "").startswith((CAMP + "/location/", "/location/"))))
    n = 0
    for i, page_url in enumerate(links, 1):
        slug = page_url.rstrip("/").rsplit("/", 1)[-1]
        try:
            page = BeautifulSoup(get(page_url, f"campinas-{slug}.html", refresh), "lxml")
            h = page.select_one("h1")
            title = page.title.get_text(" ", strip=True) if page.title else ""
            name = title.split(" – Arquidiocese de Campinas", 1)[0].strip() if title else (h.get_text(" ", strip=True) if h else "")
            text = page.get_text("\n", strip=True)
            if not name or not re.search(r"Par[oó]quia|Bas[ií]lica", name, re.I):
                continue
            lines = [re.sub(r"\s+", " ", line).strip() for line in text.splitlines()]
            city = ""
            for li, line in enumerate(lines):
                if line.casefold().strip(" :") == "cidade" and li + 1 < len(lines):
                    city = lines[li + 1].split(",")[0].strip()
                    break
            if not city:
                m = re.search(r"([A-ZÁÉÍÓÚÂÊÔÃÕÇ][^\n,]+),\s*SP", text)
                city = m.group(1).strip() if m else "Campinas"
            staff = []
            for li, line in enumerate(lines):
                m = re.match(r"(P[aá]roco|Vig[aá]rio Paroquial|Administrador Paroquial|Reitor)\s*:?\s*(.*)$", line, re.I)
                if not m:
                    continue
                role, person = m.group(1), m.group(2).strip(" :–-")
                if not person and li + 1 < len(lines):
                    person = lines[li + 1]
                person = re.sub(r"^(?:Pe\.?|Padre|Monsenhor|Dom)\s+", "", person, flags=re.I).strip(" :–-")
                if person and len(person) < 120 and person.casefold() not in {"informações", "paróquias"}:
                    staff.append([role, person])
            # Exact official diocesan parish page is the proof for this row.
            rows[(see, name.casefold())] = {"see": see, "name": name, "city": city, "url": page_url,
                "staff": staff, "status": "verified" if staff else "partial",
                **({} if staff else {"reason": "Official parish page does not name current clergy."}), "date": TODAY}
            n += 1
            if i % 25 == 0:
                save_results(rows)
                print(f"Campinas pages {i}/{len(links)}; named clergy rows {sum(bool(r['staff']) for r in rows.values())}", flush=True)
        except (HTTPError, URLError, TimeoutError, RuntimeError) as e:
            rows[(see, slug)] = {"see": see, "name": "", "city": "", "url": page_url, "staff": [], "status": "failed", "reason": str(e), "date": TODAY}
    save_results(rows)
    return n


def import_review_staff(rows: dict) -> int:
    """Promote existing, source-backed Brazilian clergy records from review results.

    Review rows retain their source URL, line number and source SHA-256. Exact
    parish+see matches upgrade the broad WayHub row; unmatched names are kept as
    separately sourced parish rows rather than guessed onto a similar name.
    """
    world = json.loads((ROOT / "raw/enrich/world/index.json").read_text())
    brazil = {see for see, rec in world.items() if rec.get("iso") == "br"}
    sources = {}
    source_file = ROOT / "raw/enrich/discovery/sources.jsonl"
    for line in source_file.read_text().splitlines():
        try:
            source = json.loads(line)
            if source.get("see") in brazil and source.get("sha256"):
                sources[source["sha256"]] = source
        except ValueError:
            continue
    review_file = ROOT / "raw/enrich/review/results.jsonl"
    if not review_file.exists():
        return 0
    updated = 0
    for line in review_file.read_text().splitlines():
        try:
            candidate = json.loads(line)
        except ValueError:
            continue
        see, name = candidate.get("see"), candidate.get("name", "")
        staff = candidate.get("staff") or []
        if see not in brazil or not name or not staff:
            continue
        source = sources.get(candidate.get("proof", ""), {})
        # Match only exact normalized names within the same see, narrowing by city
        # when both records publish it. Never attach a priest by fuzzy similarity.
        matches = [(k, r) for k, r in rows.items()
                   if r["see"] == see and fold(r["name"]) == fold(name)]
        city = candidate.get("city", "")
        if city:
            city_matches = [(k, r) for k, r in matches if r.get("city") and fold(r["city"]) == fold(city)]
            if city_matches:
                matches = city_matches
        if len(matches) == 1:
            key, row = matches[0]
        else:
            key = (see, name.casefold())
            row = rows.get(key, {"see": see, "name": name, "city": city, "url": candidate.get("url", ""),
                                 "staff": [], "status": "partial", "reason": "Source record has no city match in the broad directory.", "date": candidate.get("date", TODAY)})
        row["staff"] = staff
        row["status"] = "verified"
        row.pop("reason", None)
        row["url"] = candidate.get("url", row.get("url", ""))
        row["date"] = candidate.get("date", TODAY)
        row["source_proof"] = {"sha256": candidate.get("proof", ""),
                               "cache": f"raw/enrich/discovery/cache/{source.get('cache', '')}.html" if source.get("cache") else "",
                               "line": candidate.get("line")}
        rows[key] = row
        updated += 1
    return updated


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--limit-dioceses", type=int, default=None, help="limit WayHub directory pages (default: all indexed pages)")
    ap.add_argument("--skip-wayhub", action="store_true")
    ap.add_argument("--skip-campinas", action="store_true")
    ap.add_argument("--refresh", action="store_true", help="refetch archived source pages")
    args = ap.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    if not args.skip_wayhub:
        require_robots_allow(WAY, "/dioceses")
    if not args.skip_campinas:
        require_robots_allow(CAMP, "/paroquias/")
    rows, roster = load_results(), directory_roster()
    # Rebuild WayHub-derived parish rows from the current parser so only parish
    # records remain; the site also lists each parish's church locations separately.
    if not args.skip_wayhub:
        rows = {k: v for k, v in rows.items() if not v.get("url", "").startswith(WAY + "/dioceses/")}
    if not args.skip_wayhub:
        wayhub_directories(args.limit_dioceses, rows, roster, args.refresh)
    if not args.skip_campinas:
        campinas(rows, roster, args.refresh)
    imported = import_review_staff(rows)
    save_results(rows)
    print(f"imported {imported} source-backed review rows; saved {len(rows)} parish rows; {sum(bool(r['staff']) for r in rows.values())} with named clergy to {RESULT}")


if __name__ == "__main__":
    main()
