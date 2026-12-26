#!/usr/bin/env python3
"""Collect public parish-clergy assignments for France.

Sources are official diocesan pages with explicit clergy-to-parish assignments:
the Paris archdiocese's curé list, the Diocese of Nîmes directory, and the
existing reviewed, source-backed French rows in raw/enrich/review/results.jsonl.
Robots rules are checked before fetching. Outputs only to raw/enrich/extra.
"""
from __future__ import annotations

from datetime import date
import json
from pathlib import Path
import re
import time
from urllib.error import URLError
from urllib.request import Request, urlopen
from urllib.robotparser import RobotFileParser

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "raw/enrich/extra/results.jsonl"
PARIS_BASE = "https://dioceseparis.fr"
PARIS_URL = PARIS_BASE + "/-cures-"
NIMES_BASE = "https://www.nimes-catholique.fr"
NIMES_URL = NIMES_BASE + "/annuaire/"
UA = "BabelParishExtraResearch/1.0 (public directory; source URLs in results)"
TODAY = date.today().isoformat()


def get(url: str) -> bytes:
    req = Request(url, headers={"User-Agent": UA})
    with urlopen(req, timeout=25) as response:
        if response.status != 200:
            raise RuntimeError(f"HTTP {response.status} for {url}")
        data = response.read(12_000_001)
        from hashlib import sha256

        name = sha256(url.encode()).hexdigest()
        OUT.parent.mkdir(exist_ok=True, parents=True)
        (OUT.parent / (name + ".html")).write_bytes(data)
        (OUT.parent / (name + ".url")).write_text(url)
        return data


def allowed(base: str, url: str) -> None:
    req = Request(base.rstrip("/") + "/robots.txt", headers={"User-Agent": UA})
    with urlopen(req, timeout=15) as response:
        if response.status != 200:
            raise RuntimeError(
                f"Cannot verify robots.txt for {base}: HTTP {response.status}"
            )
        lines = response.read(500_000).decode("utf-8", "replace").splitlines()
    rp = RobotFileParser(base.rstrip("/") + "/robots.txt")
    rp.parse(lines)
    if not rp.can_fetch(UA, url):
        raise RuntimeError(f"robots.txt disallows {url}")


def plain(text: str) -> str:
    return " ".join(text.split())


def add(
    rows: dict[tuple[str, str], dict],
    see: str,
    name: str,
    city: str,
    url: str,
    role: str,
    person: str,
    proof: dict | None = None,
) -> None:
    key = (see, name.casefold())
    row = rows.setdefault(
        key,
        {
            "see": see,
            "name": name,
            "city": city,
            "url": url,
            "staff": [],
            "status": "verified",
            "date": TODAY,
        },
    )
    if city and not row["city"]:
        row["city"] = city
    member = [role, person]
    if member not in row["staff"]:
        row["staff"].append(member)
    if proof:
        row.setdefault("source_proof", proof)


def paris(rows: dict) -> int:
    allowed(PARIS_BASE, PARIS_URL)
    soup = BeautifulSoup(get(PARIS_URL), "lxml")
    count = 0
    for card in soup.select("p.card-text"):
        body = card.parent
        priest = plain(card.get_text(" ", strip=True))
        parish_link = body.select_one("a.btn")
        parish = plain(parish_link.get_text(" ", strip=True)) if parish_link else ""
        if not priest.startswith("Père ") or not parish:
            continue
        person = priest.removeprefix("Père ").strip()
        add(rows, "dpars", parish, "Paris", PARIS_URL, "Curé", person)
        count += 1
    return count


def nimes(rows: dict) -> int:
    allowed(NIMES_BASE, NIMES_URL)
    soup = BeautifulSoup(get(NIMES_URL), "lxml")
    count = 0
    for heading in soup.select("h3"):
        person = plain(heading.get_text(" ", strip=True))
        card = heading.find_parent(class_="el-item")
        if not card or not person or person.casefold().startswith("l'annuaire"):
            continue
        role_lines = []
        for p in card.select(".el-content p"):
            role_lines.extend(plain(bit) for bit in p.stripped_strings)
        for line in role_lines:
            m = re.match(
                r"^(Curé|Administrateur|Vicaire paroissial|Vicaire|Prêtre auxiliaire)\s+(.+)$",
                line,
                re.I,
            )
            if not m:
                continue
            role, assignment = m.group(1), m.group(2).strip()
            low = assignment.casefold()
            if not any(
                w in low for w in ("paroissial", "paroissiaux", "paroisse", "paroisses")
            ):
                continue
            # Keep the source's named pastoral unit intact. A group can cover
            # several towns, so its places stay in this field rather than being
            # reduced to a guessed single city.
            m = re.search(
                r"au service des ensembles paroissiaux\s+(.+)$", assignment, re.I
            )
            if m:
                group = "Ensembles paroissiaux " + m.group(1).strip()
            else:
                m = re.search(
                    r"(?:dans|à)\s+l['’]ensemble paroissial\s+(.+)$", assignment, re.I
                )
                if m:
                    group = "Ensemble paroissial " + m.group(1).strip()
                else:
                    assignment = re.sub(
                        r"^(?:de\s+|des\s+|d['’])", "", assignment, flags=re.I
                    ).strip()
                    kind = (
                        "Ensembles paroissiaux"
                        if re.match(
                            r"(?:les\s+)?ensembles paroissiaux", assignment, re.I
                        )
                        else "Ensemble paroissial"
                    )
                    assignment = re.sub(
                        r"^(?:les\s+)?ensembles paroissiaux\s+|^l['’]ensemble\s+paroissial\s+|^ensemble\s+paroissial\s+",
                        "",
                        assignment,
                        flags=re.I,
                    )
                    group = kind + " " + assignment.strip()
            add(rows, "dnime", group, "", NIMES_URL, role, person)
            count += 1
    return count


def existing_review(rows: dict) -> int:
    world = json.loads((ROOT / "raw/enrich/world/index.json").read_text())
    france = {see for see, rec in world.items() if rec.get("iso") == "fr"}
    sources = {}
    for line in (ROOT / "raw/enrich/discovery/sources.jsonl").read_text().splitlines():
        try:
            source = json.loads(line)
            if source.get("see") in france and source.get("sha256"):
                sources[source["sha256"]] = source
        except ValueError:
            pass
    count = 0
    for line in (ROOT / "raw/enrich/review/results.jsonl").read_text().splitlines():
        try:
            r = json.loads(line)
        except ValueError:
            continue
        if r.get("see") not in france or not r.get("staff") or not r.get("name"):
            continue
        src = sources.get(r.get("proof", ""), {})
        proof = {
            "sha256": r.get("proof", ""),
            "cache": (
                f"raw/enrich/discovery/cache/{src.get('cache', '')}.html"
                if src.get("cache")
                else ""
            ),
            "line": r.get("line"),
        }
        for role, person in r["staff"]:
            add(
                rows,
                r["see"],
                r["name"],
                r.get("city", ""),
                r["url"],
                role,
                person,
                proof,
            )
            count += 1
    return count


def main() -> None:
    rows: dict[tuple[str, str], dict] = {}
    paris_count = paris(rows)
    time.sleep(0.35)
    nimes_count = nimes(rows)
    review_count = existing_review(rows)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    with OUT.open("w") as f:
        for row in sorted(
            rows.values(), key=lambda r: (r["see"], r["name"].casefold())
        ):
            f.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(
        f"Paris assignments: {paris_count}; Nîmes assignments: {nimes_count}; reviewed France clergy assignments: {review_count}"
    )
    print(f"Wrote {len(rows)} named parish/group rows to {OUT}")


if __name__ == "__main__":
    main()
