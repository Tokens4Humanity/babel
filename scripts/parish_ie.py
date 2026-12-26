#!/usr/bin/env python3
"""Import publicly listed current parish clergy from Irish diocesan directories."""
from __future__ import annotations
import hashlib, json, re, subprocess, time
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from urllib.parse import urljoin
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / "raw/enrich/ie"
CACHE = BASE / "cache"
OUT = BASE / "results.jsonl"
TODAY = date.today().isoformat()
SOURCES = {
    "dmeat": {"url": "https://www.dioceseofmeath.ie/priests", "direct": "meath"},
    "ddubl": {
        "url": "https://www.dublindiocese.ie/parishes/parishes-a-z/",
        "cache": "e700deb6c96c18602c9255062f23ee53008fa28f2ed661d3a9e0a0578f9eaac3",
        "pattern": r"/parish/[^/?#]+/?$",
    },
    "dderr": {
        "url": "https://www.derrydiocese.org/diocese/clergy-and-parish-directory",
        "cache": "a579ff47b763bf68814bd14295cd4ab7ef3789922dc83ffc2d788ba27defbfac",
        "pattern": r"/parishes/[^/?#]+/?$",
    },
}


def clean(s):
    return " ".join((s or "").split())


def key(url):
    return hashlib.sha256(url.encode()).hexdigest()[:20]


def fetch(url):
    CACHE.mkdir(parents=True, exist_ok=True)
    p = CACHE / (key(url) + ".html")
    if p.exists():
        return p.read_bytes()
    result = subprocess.run(
        [
            "curl",
            "--compressed",
            "-sS",
            "-L",
            "--max-time",
            "15",
            "-A",
            "Babel parish research/1.0",
            "-w",
            "\n__HTTP__%{http_code}",
            url,
        ],
        capture_output=True,
        timeout=18,
    )
    if result.returncode:
        raise RuntimeError("curl transport failure")
    raw = result.stdout
    marker = raw.rfind(b"\n__HTTP__")
    if marker < 0:
        raise RuntimeError("missing HTTP status")
    body = raw[:marker]
    status = raw[marker + len(b"\n__HTTP__") :].decode("ascii", "ignore").strip()
    if status != "200":
        raise RuntimeError("HTTP " + status)
    p.write_bytes(body)
    time.sleep(0.35)
    return body


def index_rows(see, source):
    if source.get("direct"):
        return []
    p = ROOT / "raw/enrich/discovery/cache" / (source["cache"] + ".html")
    soup = BeautifulSoup(p.read_bytes(), "lxml")
    rows = []
    seen = set()
    for a in soup.select("a[href]"):
        href = a.get("href", "")
        label = clean(a.get_text(" ", strip=True))
        if not re.search(source["pattern"], href, re.I) or not label or len(label) < 2:
            continue
        url = urljoin(source["url"], href)
        if url in seen or url == source["url"]:
            continue
        seen.add(url)
        rows.append((label, url))
    return rows


def norm_name(s):
    s = clean(s).strip(" ,;:-")
    s = re.sub(
        r"^(?:(?:Very\s+Rev(?:erend)?|Rev(?:erend)?|Fr|Father|Canon|Mgr|Msgr|Monsignor|Mr|Ms|Dr)\.?\s+)+",
        "",
        s,
        flags=re.I,
    )
    return clean(s)


def clergy_dublin(soup):
    out = []
    h = next(
        (x for x in soup.select("h2,h3") if clean(x.get_text()).lower() == "personnel"),
        None,
    )
    if not h:
        return out
    node = h.find_next(["ul", "ol"])
    if node:
        for li in node.select(":scope > li"):
            text = clean(li.get_text(" ", strip=True))
            m = re.match(r"([^:]{2,45}):\s*(.+)", text)
            if m:
                role = clean(m.group(1)).lower()
                name = norm_name(m.group(2))
                if (
                    name
                    and len(name.split()) >= 2
                    and not re.search(r"worker|assistant|secretary|coordinator", role)
                ):
                    out.append([role, name])
    return unique_staff(out)


def clergy_derry(soup):
    out = []
    # Current assignment block on each official parish profile begins with “Priests”.
    main = soup.select_one("main") or soup
    text = clean(main.get_text(" ", strip=True))
    m = re.search(
        r"\bPriests\s+(.*?)(?:\bParish Contacts\b|\bSchools\b|\bPastoral Outreaches\b|\bMasses\b)",
        text,
        re.I,
    )
    area = m.group(1) if m else ""
    for name, role in re.findall(
        r"((?:Rev\.?|Fr\.?)\s+[A-Z][A-Za-zÀ-ž’\'-]+(?:\s+[A-Z][A-Za-zÀ-ž’\'-]+){0,4})\s+(PP|CC|Administrator|Priest in Residence|Assistant Priest)",
        area,
        re.I,
    ):
        out.append(
            [
                {"pp": "parish priest", "cc": "curate"}.get(role.lower(), role.lower()),
                norm_name(name),
            ]
        )
    return unique_staff(out)


def clergy_ardagh(soup):
    out = []
    main = soup.select_one("main") or soup
    text = clean(main.get_text(" ", strip=True))
    # The official parish profile lists assignments with explicit role labels.
    for name, role in re.findall(
        r"\b(Fr\.?\s+[A-Z][A-Za-zÀ-ž’\'-]+(?:\s+[A-Z][A-Za-zÀ-ž’\'-]+){0,4})\s+(Parish Priest|Administrator|CC|Curate|Priest in Residence)",
        text,
        re.I,
    ):
        out.append(
            [
                {"parish priest": "parish priest", "cc": "curate"}.get(
                    role.lower(), role.lower()
                ),
                norm_name(name),
            ]
        )
    for role, name in re.findall(
        r"\b(Parish Priest|Administrator|CC|Curate|Priest in Residence)\s+(Fr\.?\s+[A-Z][A-Za-zÀ-ž’\'-]+(?:\s+[A-Z][A-Za-zÀ-ž’\'-]+){0,4})",
        text,
        re.I,
    ):
        out.append(
            [
                {"parish priest": "parish priest", "cc": "curate"}.get(
                    role.lower(), role.lower()
                ),
                norm_name(name),
            ]
        )
    return unique_staff(out)


def unique_staff(items):
    out = []
    for role, name in items:
        pair = [clean(role).lower(), norm_name(name)]
        if pair[1] and pair not in out:
            out.append(pair)
    return out


def parse_profile(see, name, url, raw):
    soup = BeautifulSoup(raw, "lxml")
    text = clean(soup.get_text(" ", strip=True))
    title = soup.select_one("h1")
    if title and see in {"ddubl", "dderr"}:
        name = clean(title.get_text(" ", strip=True))
    if see == "ddubl":
        staff = clergy_dublin(soup)
    elif see == "dderr":
        staff = clergy_derry(soup)
    city = ""
    if see == "ddubl":
        h = next(
            (x for x in soup.select("h3") if clean(x.get_text()).lower() == "city"),
            None,
        )
        if h:
            box = h.find_parent("td") or h.parent
            city = re.sub(
                r"^City\s*", "", clean(box.get_text(" ", strip=True)), flags=re.I
            )
    if staff:
        reason = "" if city else "Official profile does not explicitly identify a city"
    else:
        reason = (
            "Official parish profile did not expose a current named clergy assignment"
        )
    return dict(
        see=see,
        name=name,
        city=city,
        url=url,
        staff=staff,
        status="verified" if staff else "partial",
        reason=reason,
        date=TODAY,
    )


def process(source_item):
    see, source = source_item
    rows = []
    if source.get("direct") == "meath":
        try:
            soup = BeautifulSoup(fetch(source["url"]), "lxml")
            for h in soup.select("h4"):
                label = clean(h.get_text(" ", strip=True))
                m = re.match(r"(.+?)\s+(PP)$", label, re.I)
                if not m:
                    continue
                card = h.parent.parent.parent
                body = clean(card.get_text(" ", strip=True))
                pm = re.search(
                    r"\bParish:\s*(.+?)(?:\s+Telephone:|\s+Email:|\s+Website:|\s+Address:|$)",
                    body,
                    re.I,
                )
                if not pm or not pm.group(1).strip():
                    continue
                parish = re.sub(r"[\u200b-\u200f\ufeff]", "", pm.group(1)).strip()
                if not parish:
                    continue
                am = re.search(
                    r"\bAddress:\s*Parochial House,\s*([^,]+),\s*County\b", body, re.I
                )
                city = am.group(1).strip() if am else ""
                name = norm_name(m.group(1))
                reason = (
                    ""
                    if city
                    else "Official priest list identifies parish assignment but no explicit city"
                )
                rows.append(
                    dict(
                        see="dmeat",
                        name=parish,
                        city=city,
                        url=source["url"],
                        staff=[["Pastor", name]],
                        status="verified",
                        reason=reason,
                        date=TODAY,
                    )
                )
        except Exception as e:
            rows.append(
                dict(
                    see="dmeat",
                    name="",
                    city="",
                    url=source["url"],
                    staff=[],
                    status="failed",
                    reason=f"Official clergy directory unavailable: {type(e).__name__}",
                    date=TODAY,
                )
            )
        print(see, len(rows), sum(bool(r["staff"]) for r in rows), flush=True)
        return rows
    for name, url in index_rows(see, source):
        try:
            row = parse_profile(see, name, url, fetch(url))
        except Exception as e:
            row = dict(
                see=see,
                name=name,
                city="",
                url=url,
                staff=[],
                status="failed",
                reason=f"Official parish detail unavailable: {type(e).__name__}",
                date=TODAY,
            )
        rows.append(row)
    print(see, len(rows), sum(bool(r["staff"]) for r in rows), flush=True)
    return rows


def main():
    rows = []
    with ThreadPoolExecutor(max_workers=3) as pool:
        for result in pool.map(process, SOURCES.items()):
            rows.extend(result)
    unique = {(r["see"], r["url"], r["name"]): r for r in rows}
    rows = sorted(unique.values(), key=lambda r: (r["see"], r["name"]))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(
        "".join(
            json.dumps(r, ensure_ascii=False, separators=(",", ":")) + "\n"
            for r in rows
        )
    )
    from collections import Counter

    print("wrote", len(rows), "records; counts", Counter(r["see"] for r in rows))


if __name__ == "__main__":
    main()
