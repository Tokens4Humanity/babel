#!/usr/bin/env python3
"""Collect public Polish parish directory evidence for Babel see IDs."""
from __future__ import annotations
import json, re, time, urllib.request, subprocess
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from urllib.parse import urljoin
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "raw/enrich/pl_a/cache"
OUT = ROOT / "raw/enrich/pl_a/results.jsonl"
TODAY = date.today().isoformat()
EXCLUDE = {
    "dpozn",
    "delbl",
    "delkp",
    "dkosz",
    "dlodz",
    "dlubl",
    "dtarn",
    "dwarm",
    "dwloc",
    "dwroc",
    "dzalu",
}
TARGET = {
    "dgdan",
    "dwars",
    "dkrak",
    "dbial",
    "dkato",
    "ddroh",
    "dploc",
    "dswid",
    "dlegn",
}
PATTERNS = {
    "dbial": r"/parafie/info/",
    "dploc": r"/kontakt/parafie/[^/]+$",
    "dgdan": r"/parafie/\d+",
    "dkato": r"/o-diecezji/parafie/\d+",
    "dswid": r"/parafie/[^/]+,[a-f0-9-]+",
    "dlegn": r"/parafie/[^/]+,[a-f0-9-]+",
    "dpelp": r"/parafie/parafia-",
    "ddroh": r"/parafie/[^/]+",
    "dwars": r"/parafie/[^/]+",
    "dtoru": r"/parafia/[^/]+",
    "drado": r"/parafia/[^/]+",
    "dsarz": r"/parafia/[^/]+",
    "dgnie": r"/parafie/[^/]+",
    "dbydg": r"/parafia/[^/]+",
    "dkali": r"/parafie/[^/]+",
}


def clean(s):
    return " ".join(s.split())


def priest_name(s):
    s = clean(s).strip(" .")
    return re.sub(
        r"^(?:(?:ks|o)\.?\s*)?(?:(?:mgr|dr|kan|prał)\.?\s*)*", "", s, flags=re.I
    ).strip()


def source_rows():
    out = {}
    for line in (ROOT / "raw/enrich/discovery/sources.jsonl").open():
        x = json.loads(line)
        if (
            x.get("see") not in EXCLUDE
            and x.get("state") == "directory"
            and x.get("see")
            in TARGET | {"dpelp", "dtoru", "drado", "dsarz", "dgnie", "dbydg", "dkali"}
        ):
            out[x["see"]] = x
    return out


SOURCES = source_rows()


def cached_index(source):
    return (
        ROOT / "raw/enrich/discovery/cache" / (source["cache"] + ".html")
    ).read_bytes()


def fetch(url, key):
    CACHE.mkdir(parents=True, exist_ok=True)
    p = CACHE / (key + ".html")
    if p.exists():
        return p.read_bytes()
    if url.startswith("https://diecezja-pelplin.pl/"):
        # curl succeeds against this official host where Python's TLS stack rejects its certificate.
        # Keep normal certificate checks enabled; do not use -k/--insecure.
        result = subprocess.run(
            [
                "curl",
                "-sS",
                "-L",
                "--max-time",
                "18",
                "-A",
                "Babel parish research/1.0",
                "-w",
                "\n__HTTP__%{http_code}",
                url,
            ],
            capture_output=True,
            timeout=22,
        )
        if result.returncode:
            raise RuntimeError("curl transport failure")
        raw = result.stdout
        marker = raw.rfind(b"\n__HTTP__")
        if marker < 0:
            raise RuntimeError("curl missing HTTP status")
        body = raw[:marker]
        code = raw[marker + len(b"\n__HTTP__") :].decode("ascii", "ignore").strip()
        if code != "200":
            raise RuntimeError(f"HTTP {code}")
    else:
        req = urllib.request.Request(
            url,
            headers={
                "User-Agent": "Mozilla/5.0 (compatible; Babel parish research/1.0)"
            },
        )
        with urllib.request.urlopen(req, timeout=18) as r:
            body = r.read()
    p.write_bytes(body)
    time.sleep(0.35)
    return body


ROLE_RE = re.compile(
    r"(?:ks\.?|o\.?|dr\.?\s+ks\.?)\s*([^,;–-]{3,90}?)\s*[-–]\s*(proboszcz|wikariusz(?:e)?|administrator|rezydent|pomoc duszpasterska|misjonarz|kapelan)",
    re.I,
)
PREFIX_ROLE_RE = re.compile(
    r"\b(Proboszcz|Wikariusz|Administrator|Rezydent|Kapelan)\s+(?:(?:prof\.?|mgr\.?|dr\.?|kan\.?|prał\.?|ks\.?)\s+)*(?:ks\.?|o\.?)\s*([^,;–-]{3,90})",
    re.I,
)


def staff_for(text, see):
    out = []
    if see == "dbial":
        m = re.search(
            r"Księża pracujący w parafii(.*?)(?:Msze Święte|Informacje o parafii)",
            text,
            re.I,
        )
        area = m.group(1) if m else ""
        for name, role in ROLE_RE.findall(area):
            pair = [role.lower(), priest_name(name)]
            if pair not in out:
                out.append(pair)
        return out
    if see == "dgdan":
        # Gdańsk's directory cards link to a deanery overview, not individual assignments.
        return []
    if see == "dploc":
        m = re.search(
            r"Księża w parafii(.*?)(?:Dla wiernych|Aktualności|Znajdź Mszę)", text, re.I
        )
        area = m.group(1) if m else ""
        role_matches = list(
            re.finditer(
                r"\b(Proboszcz|Wikariusz|Emeryt|Rezydent|Administrator)\b", area, re.I
            )
        )
        prev = 0
        for rm in role_matches:
            chunk = area[prev : rm.start()]
            names = re.findall(
                r"(?:ks\.?|o\.?)\s*(?:(?:kan|mgr|dr|prał)\.?\s*)*([A-ZĄĆĘŁŃÓŚŹŻ][\wĄĆĘŁŃÓŚŹŻąćęłńóśźż.-]*(?:\s+[A-ZĄĆĘŁŃÓŚŹŻ][\wĄĆĘŁŃÓŚŹŻąćęłńóśźż.-]*){0,4})",
                chunk,
            )
            prev = rm.end()
            if not names:
                continue
            pair = [rm.group(1).lower(), priest_name(names[-1])]
            if pair not in out:
                out.append(pair)
        return out
    area = text
    if see in {"dlegn", "dswid"}:
        sections = []
        starts = [m.start() for m in re.finditer(r"\bKsięża\b", text, re.I)]
        for start in starts:
            end = re.search(
                r"(?:Kościoły|Wspomnienia|Kalendarz|Cytat tygodnia)",
                text[start + 6 :],
                re.I,
            )
            section = (
                text[start + 6 : start + 6 + end.start()]
                if end
                else text[start + 6 : start + 1200]
            )
            if re.search(r"\b(?:ks\.?|o\.?)\s+[A-ZĄĆĘŁŃÓŚŹŻ]", section):
                sections.append(section)
        area = sections[-1] if sections else ""
    # Parish pages in Poland use explicit office labels or name – role lines.
    for name, role in ROLE_RE.findall(area):
        pair = [role.lower(), priest_name(name)]
        if pair not in out:
            out.append(pair)
    if see not in {"dlegn", "dswid"}:
        for role, name in PREFIX_ROLE_RE.findall(area):
            pair = [role.lower(), priest_name(name)]
            if pair not in out:
                out.append(pair)
    return out


def pelplin_staff(page):
    out = []
    allowed = {
        "proboszcz",
        "wikariusz",
        "administrator",
        "rezydent",
        "kapelan",
        "pomoc duszpasterska",
    }
    for label in page.select("p.text-blue.font-bold"):
        role = clean(label.get_text(" ", strip=True)).rstrip(":").lower()
        if role not in allowed:
            continue
        ul = label.find_next_sibling("ul")
        if not ul:
            continue
        for a in ul.select("li a"):
            name = priest_name(a.get_text(" ", strip=True))
            if name and [role, name] not in out:
                out.append([role, name])
    return out


def get_index_rows(see, source):
    soup = BeautifulSoup(cached_index(source), "lxml")
    out = []
    seen = set()
    pattern = PATTERNS.get(see)
    if see == "dgdan":
        for card in soup.select(".shop-item.parish"):
            a = card.select_one("a.parish-name")
            if not a:
                continue
            name = clean(a.get_text(" ", strip=True))
            loc = card.select_one(".price")
            city = clean(loc.get_text(" ", strip=True)) if loc else ""
            url = urljoin(source.get("home") or source["url"], a.get("href", ""))
            if url and url not in seen:
                seen.add(url)
                out.append((name, city, url, name + " - " + city))
        return out
    for a in soup.select("a[href]"):
        href = a.get("href", "")
        label = clean(a.get_text(" ", strip=True))
        if (
            not pattern
            or not re.search(pattern, href, re.I)
            or not label
            or len(label) < 3
        ):
            continue
        if label.lower() in {"następny", "poprzedni", "dalej", "wstecz"} or re.search(
            r"/page/\d+/?$", href
        ):
            continue
        url = urljoin(source.get("home") or source["url"], href)
        if url == source["url"] or url in seen:
            continue
        seen.add(url)
        if label.lower() in {"więcej", "więcej »", "zobacz więcej"}:
            cells = a.find_parent("tr").select("td") if a.find_parent("tr") else []
            if len(cells) >= 2:
                city = clean(cells[0].get_text(" ", strip=True))
                name = clean(cells[1].get_text(" ", strip=True))
                label = name + " - " + city
            else:
                continue
        # Indexed cards often expose “Parish – Town”; keep the literal source label.
        bits = re.split(r"\s+[–—-]\s+", label)
        city = bits[-1].strip() if len(bits) > 1 else ""
        name = bits[0].strip() if len(bits) > 1 else label
        if see in {"dploc", "ddroh"} and len(bits) > 1:
            city, name = bits[0].strip(), bits[-1].strip()
        # Białystok directory names start “Town parafia ...”.
        if see == "dbial":
            m = re.match(r"(.+?)\s+parafia\b", label, re.I)
            city = m.group(1).strip() if m else ""
            name = label
        out.append((name, city, url, label))
    return out


def process_source(item):
    see, source = item
    records = []
    links = get_index_rows(see, source)
    for idx, (name, city, url, label) in enumerate(links):
        if see not in {"dgdan", "dbial", "dploc", "dswid", "dlegn", "dkato", "dpelp"}:
            records.append(
                dict(
                    see=see,
                    name=name,
                    city=city,
                    url=url,
                    staff=[],
                    status="partial",
                    reason="Official parish directory lists location but no public clergy assignment",
                    date=TODAY,
                )
            )
            continue
        key = see + "-" + hashlib_slug(url)
        marker = CACHE / (key + ".failed")
        if marker.exists() and not (CACHE / (key + ".html")).exists():
            records.append(
                dict(
                    see=see,
                    name=name,
                    city=city,
                    url=url,
                    staff=[],
                    status="failed",
                    reason=marker.read_text().strip() or "Cached failed request",
                    date=TODAY,
                )
            )
            continue
        try:
            raw = fetch(url, key)
            if len(raw) < 800 or b"verify you are human" in raw.lower():
                raise RuntimeError("challenge or incomplete page")
            page = BeautifulSoup(raw, "lxml")
            text = clean(page.get_text(" ", strip=True))
            title = page.select_one("h1,h2")
            if see == "dpelp":
                # Parish names and town are only taken from the profile's breadcrumb.
                crumbs = page.select_one(
                    ".breadcrumbs__item--current .hidden.lg\\:block"
                )
                crumb_text = clean(crumbs.get_text(" ", strip=True)) if crumbs else ""
                if crumb_text and len(crumb_text) < 160 and "…" not in crumb_text:
                    name = crumb_text
                # The town is already in this inflected title. Keep its official spelling.
                city = ""
            if (
                see == "dbial"
                and title
                and ("parafia" in title.get_text(" ", strip=True).lower())
            ):
                name = clean(title.get_text(" ", strip=True))
            if see == "dploc" and title:
                hm = re.match(
                    r"\s*(.+?),\s*(Parafia.*)$",
                    clean(title.get_text(" ", strip=True)),
                    re.I,
                )
                if hm:
                    city, name = hm.group(1).strip(), hm.group(2).strip()
            from parish_pl_cards import parse as parse_cards

            staff = (
                parse_cards(raw, see)
                if see in ("dgdan", "dbial")
                else pelplin_staff(page) if see == "dpelp" else staff_for(text, see)
            )
            # Płock profile text gives the town after its title; use explicit page heading if card did not.
            if not city and see not in ("dpelp", "dgdan", "dbial"):
                m = re.search(
                    r"\b(?:ul\.|pl\.)\s+[^,]{2,100},\s*\d{2}-\d{3}\s+([A-ZĄĆĘŁŃÓŚŹŻ][\wĄĆĘŁŃÓŚŹŻąćęłńóśźż .-]+)",
                    text,
                )
                if m:
                    city = clean(m.group(1))
            records.append(
                dict(
                    see=see,
                    name=name,
                    city=city,
                    url=url,
                    staff=staff,
                    status="verified" if staff else "partial",
                    reason=(
                        ""
                        if staff
                        else "Official parish page lists no named clergy assignment"
                    ),
                    date=TODAY,
                )
            )
        except Exception as exc:
            reason = f"Official parish detail unavailable: {type(exc).__name__}"
            marker.write_text(reason)
            records.append(
                dict(
                    see=see,
                    name=name,
                    city=city,
                    url=url,
                    staff=[],
                    status="failed",
                    reason=reason,
                    date=TODAY,
                )
            )
    print(see, len(records), sum(bool(r["staff"]) for r in records), flush=True)
    return records


def hashlib_slug(url):
    import hashlib

    return hashlib.sha256(url.encode()).hexdigest()[:20]


def main():
    rows = []
    # Fetch different diocesan origins concurrently, with one request at a time per origin.
    with ThreadPoolExecutor(max_workers=8) as pool:
        for result in pool.map(process_source, SOURCES.items()):
            rows.extend(result)
    unique = {}
    for r in rows:
        unique[(r["see"], r["url"])] = r
    rows = sorted(unique.values(), key=lambda r: (r["see"], r["city"], r["name"]))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        "".join(
            json.dumps(r, ensure_ascii=False, separators=(",", ":")) + "\n"
            for r in rows
        )
    )
    print("wrote", len(rows), "records to", OUT)
    from collections import Counter

    print(Counter(r["see"] for r in rows))


if __name__ == "__main__":
    main()
