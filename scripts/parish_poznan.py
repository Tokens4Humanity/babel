"""Read every parish card in the official Archdiocese of Poznań directory."""

from pathlib import Path
from bs4 import BeautifulSoup
from datetime import datetime, timezone
from urllib.parse import urljoin, urlparse
from collections import Counter
import re, json, hashlib
from parish_discover import CACHE, fetch, pages
from parish_pack import ROOT, rows

DIR = ROOT / "poznan"
DIR.mkdir(exist_ok=True, parents=True)
DATE = datetime.now(timezone.utc).date().isoformat()
ROLES = {
    "proboszcz": "Pastor",
    "ksiądz w parafii": "Priest",
    "wikariusz": "Parochial Vicar",
    "administrator": "Administrator",
    "rezydent": "Priest in Residence",
}


def parse(body):
    soup = BeautifulSoup(body, "lxml")
    staff = []
    related = []
    for field in soup.select(".p-misc"):
        for strong in field.select("strong"):
            label = strong.get_text(" ", strip=True).strip(": ").casefold()
            if label not in ROLES:
                continue
            bits = []
            for item in strong.next_siblings:
                if item.name in ("strong", "br"):
                    break
                bits.append(item.get_text(" ", strip=True) if item.name else str(item))
            person = " ".join(" ".join(bits).split()).strip(" :")
            for entry in re.split(r"[,;]\s*(?=ks\.)", person, flags=re.I):
                name = re.sub(r"^ks\.\s*", "", entry.strip(), flags=re.I)
                pair = [ROLES[label], name]
                if (
                    2 <= len(name.split()) <= 8
                    and not re.search(
                        r"[@\d<>:;/]|wak(at|ans)|nieobsadz|\bks\.", name, re.I
                    )
                    and pair not in staff
                ):
                    staff.append(pair)
        if re.search(
            r"zarządza proboszcz (?:z|parafii)", field.get_text(" ", strip=True), re.I
        ):
            related.extend(
                a["href"] for a in field.select('a[href*="parafia/view/id/"]')
            )
    return staff, related


def main():
    src = next(s for s in rows("discovery/sources") if s["see"] == "dpozn")
    body = (CACHE / (src["cache"] + ".html")).read_bytes()
    assert hashlib.sha256(body).hexdigest() == src["sha256"]
    soup = BeautifulSoup(body, "lxml")
    items = {
        urljoin(src["url"], a["href"]): " ".join(a.stripped_strings)
        for a in soup.select('a[href*="parafia/view/id/"]')
    }
    assert len(items) >= 400
    entries = {}

    def write():
        path = DIR / "results.jsonl"
        temp = path.with_suffix(".tmp")
        temp.write_text(
            "".join(json.dumps(r, ensure_ascii=False) + "\n" for r in entries.values())
        )
        temp.replace(path)
        print(len(entries), Counter(r["status"] for r in entries.values()), flush=True)

    for url in sorted(items, key=lambda u: (not pages(u).is_file(), u)):
        assert urlparse(url).hostname == "archpoznan.pl"
        try:
            target, body = fetch(url)
            if target.rstrip("/") != url.rstrip("/"):
                raise ValueError("redirect")
            staff, related = parse(body)
            record = dict(
                proof=hashlib.sha256(body).hexdigest(),
                related=related,
                status="verified" if staff else "partial",
                staff=staff,
            )
        except Exception as e:
            record = dict(
                status="failed",
                staff=[],
                reason=str(e)[:70] if type(e) is ValueError else type(e).__name__,
            )
        entries[url] = dict(
            see="dpozn", name=items[url], city="", url=url, date=DATE, **record
        )
        if len(entries) % 12 == 0 or len(entries) == 177:
            write()
    for r in entries.values():
        if r["status"] != "partial" or len(r["related"]) != 1:
            continue
        parent = entries.get(urljoin(src["url"], r["related"][0]))
        if not parent:
            continue
        pastors = [name for role, name in parent["staff"] if role == "Pastor"]
        if len(pastors) == 1:
            r.update(
                staff=[["Administrator", pastors[0]]],
                status="verified",
                linkedSource=parent["url"],
            )
    write()


if __name__ == "__main__":
    main()
