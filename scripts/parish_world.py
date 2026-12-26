"""Index current jurisdictions, source websites and historical parish counts.
Run from the repository root. Each retrieved HTML document stays in the private cache.
"""

import json, re, time, subprocess, hashlib, random, html
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from datetime import datetime, timezone
from urllib.parse import urlparse
from bs4 import BeautifulSoup

ROOT = Path("raw/enrich/world")
ROOT.mkdir(parents=True, exist_ok=True)
BASE = "https://www.catholic-hierarchy.org/diocese/"


def get(k):
    f = ROOT / (k + ".html")
    if not f.exists():
        time.sleep(0.65)
        body = subprocess.check_output(
            [
                "curl",
                "-fsS",
                "--max-time",
                "14",
                "--max-filesize",
                "2000000",
                "-A",
                "BabelResearch/1.0 (+https://github.com/Tokens4Humanity/babel)",
                BASE + f.name,
            ]
        )
        if b"</html>" not in body.lower() or b"Catholic-Hierarchy" not in body:
            raise ValueError("Incomplete directory document")
        f.write_bytes(body)
    return f.read_bytes().decode("cp1252", errors="replace")


def index():
    pages = sorted(set(re.findall(r'href="(lc[a-z]+[0-9]?)\.html"', get("lc"))))
    assert len(pages) >= 26
    rows = {}
    with ThreadPoolExecutor(3) as pool:
        for page, s in zip(pages, pool.map(get, pages)):
            for line in s.splitlines():
                m = re.search(
                    r'^<li><a href="(d[\w-]+)\.html">(.+?)</a> \(([^)]+)\)', line
                )
                if not m:
                    continue
                key, name, kind = m.groups()
                countries = re.findall(
                    r'<a href="/country/([\w-]+)\.html">([^<]+)</a>', line
                )
                country = countries[-1] if countries else ("", "")
                rows[key] = dict(
                    see=key,
                    name=html.unescape(re.sub("<[^>]*>", "", name)),
                    kind=html.unescape(kind),
                    country=html.unescape(country[1]),
                    iso=country[0],
                    source=BASE + key + ".html",
                    index=page,
                )
    assert len(rows) > 2700, len(rows)
    (ROOT / "index.json").write_text(json.dumps(rows, ensure_ascii=False))
    return rows


def details(row):
    row = row.copy()
    try:
        s = get(row["see"])
        place = re.search(
            r'<li>Country: <a href="/country/([a-z0-9-]+)\.html">([^<]+)</a>', s
        )
        if place and not row.get("country"):
            row.update(iso=place[1], country=html.unescape(place[2]))
        m = re.search(r'Official Web Site:.*?href="(https?://[^"]+)"', s, re.I)
        if m:
            row["website"] = html.unescape(m[1])
        table = next((x for x in s.split("<table ") if "<th>Parishes" in x), None)
        if table:
            for tr in reversed(table.split("</table>")[0].split("<tr")):
                cells = [
                    re.sub("<[^>]*>", "", v).strip()
                    for v in re.split("<td[^>]*>", tr)[1:]
                ]
                if (
                    len(cells) >= 12
                    and re.fullmatch(r"\d{4}", cells[0])
                    and re.fullmatch(r"[0-9,]+", cells[11])
                ):
                    row.update(
                        year=int(cells[0]), reported=int(cells[11].replace(",", ""))
                    )
                    break
        row.update(checked=datetime.now(timezone.utc).date().isoformat())
    except (subprocess.CalledProcessError, ValueError) as e:
        row["error"] = "Index detail unavailable"
    return row


def main():
    rows = list(index().values())
    random.Random(26).shuffle(rows)
    rows.sort(
        key=lambda r: r["see"]
        not in [
            "dtoro",
            "droma",
            "dlond",
            "dpari",
            "dsajb",
            "datla",
            "dnewy",
            "dsapa",
            "dmani",
            "dnaiy",
        ]
    )
    print("Jurisdictions", len(rows), flush=True)
    with ThreadPoolExecutor(3) as pool, (ROOT / "details.jsonl").open("w") as f:
        for i, row in enumerate(pool.map(details, rows)):
            print(json.dumps(row, ensure_ascii=False), file=f, flush=True)
            if i % 100 == 0:
                print(i, row["see"], flush=True)


if __name__ == "__main__":
    main()
