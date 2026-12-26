#!/usr/bin/env python3
"""Fetch and normalize the official CEI national parish directory.

Source: https://www.chiesacattolica.it/annuario-cei/ricerca-parrocchie/
The CEI page states that its parish records come from the Archivio dell'Istituto
centrale per il sostentamento clero. Each search result exposes the parish,
diocese, address/municipality, and (where supplied) the incumbent priest or
parish administrator. Search pagination currently yields 20 records per page.

Raw HTML is cached under raw/enrich/it/cache so reruns resume without refetching.
Only see IDs whose names safely match the local roster are emitted. No personal
details beyond clergy names and official roles are collected.
The source robots.txt was checked on 2026-12-26; its general-agent rules allow
the `?pagina=` URLs used here.
"""
from __future__ import annotations

import argparse
import concurrent.futures
import datetime as dt
import json
import os
import re
import time
import unicodedata
import urllib.parse
import urllib.request
from pathlib import Path

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
BASE = "https://www.chiesacattolica.it/annuario-cei/ricerca-parrocchie/"
CACHE = ROOT / "raw/enrich/it/cache"
OUT = ROOT / "raw/enrich/it/results.jsonl"
WORK = ROOT / "raw/enrich/it/results.jsonl.work"
ROSTER = ROOT / "data/church-roster.json"
TODAY = dt.date.today().isoformat()


def norm(s: str) -> str:
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    # Keep translated names in braces; CEI sometimes uses the local form while
    # the roster/index includes both forms (for example Bozen-Brixen).
    s = re.sub(r"[{}]", "", s)
    s = re.sub(
        r"^(arcidiocesi|diocesi|eparchia|abbazia territoriale|prelatura territoriale|patriarcato) di ",
        "",
        s,
    )
    return re.sub(r"[^a-z0-9]+", "", s)


def see_map() -> dict[str, str]:
    people = json.loads(ROSTER.read_text(encoding="utf8"))["people"]
    # Diocesan labels in the roster are copied from its see field. Duplicate
    # labels mapping to one see are safe; ambiguous labels are deliberately lost.
    by_label: dict[str, set[str]] = {}
    for row in people.values():
        if len(row) > 3 and isinstance(row[2], str) and row[2].startswith("d"):
            by_label.setdefault(norm(str(row[3])), set()).add(row[2])
    # The world index supplies exact-name IDs for Italian sees whose current
    # bishop is not represented in the local people roster, including eparchies,
    # territorial abbeys and prelatures listed as parishes by the CEI.
    world = ROOT / "raw/enrich/world/index.json"
    if world.exists():
        for key, row in json.loads(world.read_text(encoding="utf8")).items():
            if row.get("country") == "Italy":
                by_label.setdefault(norm(str(row.get("name", ""))), set()).add(key)
    # CEI directory labels use short canonical forms in these entries. Each
    # alias resolves to a roster/world-index see ID with the same official place.
    aliases = {
        "Locri - Gerace": "dloge",
        "Alba": "dalba",
        "Ostia": "dosti",
        "Alessandria": "dales",
        "Lungro": "dlung",
        "Loreto": "dlori",
        "Santa Maria di Grottaferrata": "dsmdg",
        "Piana degli Albanesi": "dpian",
        "Firenze": "dfire",
        "Genova": "dgeno",
        "Milano": "dmila",
        "Napoli": "dnapi",
        "Torino": "dtori",
        "Trani - Barletta - Bisceglie": "dtbbi",
        "Padova": "dpado",
        "Parma": "dprmi",
        "Rieti": "driet",
        "Roma": "droma",
        "Venezia": "dvene",
        "Pompei": "dpomp",
        "Esarcato Apostolico di Esarcato Apostolico per i fedeli cattolici ucraini di rito bizantino residenti in Italia": "ditby",
    }
    for label, see in aliases.items():
        by_label.setdefault(norm(label), set()).add(see)
    return {k: next(iter(v)) for k, v in by_label.items() if len(v) == 1}


def get_page(page: int, timeout: int) -> tuple[int, bytes | None, str | None]:
    CACHE.mkdir(parents=True, exist_ok=True)
    path = CACHE / f"page-{page:04d}.html"
    if path.exists():
        return page, path.read_bytes(), None
    url = BASE + "?" + urllib.parse.urlencode({"pagina": page})
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "Babel parish research/1.0 (public directory; cached)"},
    )
    last_error = None
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as response:
                data = response.read()
            path.write_bytes(data)
            return page, data, None
        except Exception as e:
            last_error = f"{type(e).__name__}: {e}"
            if attempt < 2:
                time.sleep(2**attempt)
    return page, None, last_error


def parse(page: int, data: bytes, mapping: dict[str, str]) -> list[dict]:
    soup = BeautifulSoup(data, "lxml")
    rows = []
    source_url = BASE + "?pagina=" + str(page)
    for article in soup.select("article.dettaglio-parrocchia"):
        label = article.select_one(".cci-singleparrocchia-diocesi a")
        title = article.select_one("h4.cci-singlecommep-title")
        addr = article.select_one(".cci-singleparrocchia-indirizzo")
        if not (label and title and addr):
            continue
        see = mapping.get(norm(label.get_text(" ", strip=True)))
        if not see:
            continue
        address = addr.get_text(" ", strip=True)
        record = article.select_one(".cci-ricerca-parrocchie-single")
        source_id = record.get("id", "") if record else ""
        # CEI presents the municipality in parentheses, then again before ZIP.
        city_match = re.search(r"\(([^()]*)\)\s*,\s*([^,]+?)\s*-\s*\d{5}", address)
        if city_match:
            city = city_match.group(2).strip()
        else:
            city_match = re.search(r",\s*([^,]+?)\s*-\s*\d{5}", address)
            city = city_match.group(1).strip() if city_match else ""
        locality_match = re.search(r"\(([^()]*)\)", address)
        locality = locality_match.group(1).strip() if locality_match else ""
        if not city:
            city = locality
        staff = []
        incarico = article.select_one(".cci-singleparrocchia-incarico")
        if incarico:
            role = (
                re.sub(
                    r"\s+", " ", str(incarico.contents[0] if incarico.contents else "")
                )
                .strip()
                .rstrip(":")
            )
            role_key = norm(role)
            if "amministratore" in role_key:
                role = "Administrator"
            elif "vicario" in role_key:
                role = "Parochial Vicar"
            elif "parroco" in role_key:
                role = "Pastor"
            elif "rettore" in role_key:
                role = "Rector"
            given = article.select_one(".nome_parroco")
            family = article.select_one(".cognome_parroco")
            name = " ".join(
                x.get_text(" ", strip=True) for x in (given, family) if x
            ).strip()
            if name:
                staff.append([role or "Clergy", name])
        record_url = source_url + (
            "#" + urllib.parse.quote(source_id, safe="_") if source_id else ""
        )
        rows.append(
            {
                "see": see,
                "source_id": source_id,
                "name": title.get_text(" ", strip=True),
                "city": city,
                "url": record_url,
                "staff": staff,
                "_locality": locality,
                "status": "verified" if staff else "partial",
                **(
                    {}
                    if staff
                    else {"reason": "CEI parish listing supplies no named incumbent"}
                ),
                "date": TODAY,
            }
        )
    return rows


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--pages", type=int, default=1272, help="national pages to process")
    ap.add_argument("--workers", type=int, default=8)
    ap.add_argument("--timeout", type=int, default=25)
    ap.add_argument("--start", type=int, default=1)
    ap.add_argument(
        "--gap", type=float, default=0.5, help="minimum delay between request starts"
    )
    args = ap.parse_args()
    mapping = see_map()
    pages = list(range(args.start, args.start + args.pages))
    # Cache hits are free. Keep a small number of workers and pace every
    # network start globally; persist normalized output as each page finishes.
    completed = 0
    OUT.parent.mkdir(parents=True, exist_ok=True)
    WORK.write_text("", encoding="utf8")
    seen: set[tuple[str, str, str]] = set()

    def save_one(item: tuple[int, bytes | None, str | None]) -> None:
        page, data, error = item
        if error:
            rows = [
                {
                    "see": "d???",
                    "name": "",
                    "city": "",
                    "url": BASE + f"?pagina={page}",
                    "staff": [],
                    "status": "failed",
                    "reason": error,
                    "date": TODAY,
                }
            ]
        else:
            rows = parse(page, data or b"", mapping)
        with WORK.open("a", encoding="utf8") as f:
            for row in rows:
                key = (row["see"], row.get("source_id") or row["url"])
                if key in seen:
                    continue
                seen.add(key)
                f.write(
                    json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n"
                )

    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        futures: dict[concurrent.futures.Future, int] = {}
        last_start = 0.0
        todo = iter(pages)
        exhausted = False
        while futures or not exhausted:
            while not exhausted and len(futures) < args.workers:
                try:
                    page = next(todo)
                except StopIteration:
                    exhausted = True
                    break
                if (CACHE / f"page-{page:04d}.html").exists():
                    item = get_page(page, args.timeout)
                    save_one(item)
                    completed += 1
                    print(
                        f"page {page}: cached; {completed}/{len(pages)} pages",
                        flush=True,
                    )
                    continue
                delay = args.gap - (time.monotonic() - last_start)
                if delay > 0:
                    time.sleep(delay)
                last_start = time.monotonic()
                future = pool.submit(get_page, page, args.timeout)
                futures[future] = page
            if futures:
                done, _ = concurrent.futures.wait(
                    futures, return_when=concurrent.futures.FIRST_COMPLETED
                )
                for future in done:
                    futures.pop(future)
                    p, data, error = future.result()
                    save_one((p, data, error))
                    completed += 1
                    print(
                        f"page {p}: {'error '+error if error else 'fetched'}; {completed}/{len(pages)} pages",
                        flush=True,
                    )
    # Keep one CEI row for every unique parish code, including distinct parishes
    # with the same name in one municipality. Add the source locality only when
    # that ambiguity occurs; the full address stays in the source page.
    final_rows = []
    groups: dict[tuple[str, str, str], list[int]] = {}
    for line in WORK.read_text(encoding="utf8").splitlines():
        row = json.loads(line)
        group = (
            row.get("see", ""),
            norm(row.get("name", "")),
            norm(row.get("city", "")),
        )
        groups.setdefault(group, []).append(len(final_rows))
        final_rows.append(row)
    for indexes in groups.values():
        for index in indexes:
            row = final_rows[index]
            locality = row.pop("_locality", "")
            if (
                len(indexes) > 1
                and locality
                and norm(locality) != norm(row.get("city", ""))
            ):
                row["city"] = (
                    f"{locality}, {row['city']}" if row.get("city") else locality
                )
    tmp = WORK.with_name(WORK.name + ".tmp")
    with tmp.open("w", encoding="utf8") as f:
        for row in final_rows:
            f.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")
    os.replace(tmp, WORK)
    os.replace(WORK, OUT)


if __name__ == "__main__":
    main()
