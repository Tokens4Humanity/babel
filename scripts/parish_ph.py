#!/usr/bin/env python3
"""Collect explicitly listed parish clergy from official Philippine diocesan sources."""
import hashlib, json, re, time, subprocess
from pathlib import Path
from urllib.parse import urlparse, urljoin
from urllib.robotparser import RobotFileParser
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "raw/enrich/ph/results.jsonl"
CACHE = ROOT / "raw/enrich/ph/cache"
CACHE.mkdir(parents=True, exist_ok=True)
DATE = "2026-12-26"
UA = "BabelResearch/1.0 (public parish directory research; respectful low-rate crawler)"
SOURCES = {
    "dtugu": "https://archdioceseoftuguegarao.org/parish-directory",
    "dmalo": "https://dioceseofmalolos.ph/malolos-clergy/",
    "dpasi": "https://dioceseofpasig.org/parishes-vicariate-of-immaculate-conception/",
}
RPS = {}


def permitted(u):
    p = urlparse(u)
    base = p.scheme + "://" + p.netloc
    if base not in RPS:
        rp = RobotFileParser()
        rp.set_url(base + "/robots.txt")
        try:
            rp.read()
        except:
            return False
        RPS[base] = rp
    return RPS[base].can_fetch(UA, u)


def fetch(u):
    k = hashlib.sha256(u.encode()).hexdigest()
    p = CACHE / (k + ".html")
    if p.exists():
        return p.read_bytes()
    if not permitted(u):
        return None
    try:
        c = subprocess.run(
            ["curl", "-fsSL", "--max-time", "15", "-A", UA, u],
            capture_output=True,
            timeout=18,
        )
        if c.returncode or not c.stdout:
            return None
        p.write_bytes(c.stdout)
        (CACHE / (k + ".url")).write_text(u + "\n")
        time.sleep(0.35)
        return c.stdout
    except:
        return None


def clean(x):
    return re.sub(r"\s+", " ", x).strip(" \t\r\n|:–-")


def person(s):
    s = clean(s)
    s = re.split(r"(?i)\s+Contact Information\b|\s+Email\b|\s+Phone\b", s)[0]
    s = re.sub(
        r"^(?:Rev\.?\s*)?(?:Fr\.?|Msgr\.?|Mons\.?|Rev\.? Fr\.?)\s*", "", s, flags=re.I
    )
    s = re.sub(
        r"\s*(?:,\s*(?:Jr\.?|Sr\.?|P\.C\.|SVD|OAD|OSA|SJ|OP|CM|MSFS|SDB|CICM|OFM|OAR|CSsR|CRS).*)$",
        "",
        s,
        flags=re.I,
    ).strip(" .")
    if 1 < len(s.split()) <= 6 and re.match(
        r"^[A-ZÁÉÍÓÚÜÑ][\wÁÉÍÓÚÜÑáéíóúüñ.-]*(?:\s+[A-ZÁÉÍÓÚÜÑ][\wÁÉÍÓÚÜÑáéíóúüñ.-]*)+$",
        s,
    ):
        return s
    return None


def role(s):
    z = s.lower()
    if "co-pastor" in z:
        return "co-pastor"
    if "parochial vicar" in z:
        return "parochial vicar"
    if "parish priest" in z or "pastor" in z:
        return "parish priest"
    if "rector" in z:
        return "rector"
    if "administrator" in z:
        return "administrator"
    if "priest-in-charge" in z:
        return "priest-in-charge"
    if "guest priest" in z:
        return "guest priest"
    if "resident priest" in z:
        return "resident priest"
    return None


def row(see, name, city, staff, u, src, proof):
    staff = [[r, n] for r, n in staff if n]
    return {
        "see": see,
        "name": clean(name),
        "city": clean(city),
        "staff": staff,
        "url": u,
        "status": "verified",
        "date": DATE,
        "proof": proof,
        "directory": src,
    }


def parish_title(t):
    t = clean(t)
    return (
        bool(re.search(r"(?i)\b(?:parish|parokya|parokyang)\b", t))
        and len(t) < 190
        and not re.search(
            r"(?i)(?:Rev\.?|Fr\.?|Msgr\.?|Parish Priest|Parochial Vicar|Rector|Co-Pastor|Administrator|Priest-in-Charge)",
            t,
        )
    )


results = []
# Tuguegarao official parish directory, follow its own Load more pagination.
u = SOURCES["dtugu"]
todo = [u]
seen = set()
while todo and len(seen) < 10:
    page = todo.pop(0)
    if page in seen:
        continue
    seen.add(page)
    data = fetch(page)
    if not data:
        continue
    soup = BeautifulSoup(data, "lxml")
    proof = hashlib.sha256(data).hexdigest()
    for card in soup.select("div.p-6.flex-1.flex.flex-col, div.flex-1.flex.flex-col"):
        lines = [clean(x) for x in card.stripped_strings if clean(x)]
        priest = re.search(
            r"(?i)\bPriest\s*:?\s*(.+?)(?=\s+(?:Sun|Mon|Tue|Wed|Thu|Fri|Sat)\b|\s+View Parish Map|$)",
            " ".join(lines),
        )
        if not priest:
            continue
        # heading is the parish title; following line supplies town/municipality.
        title = lines[0] if lines else ""
        city = lines[1].split(",")[0] if len(lines) > 1 else ""
        nm = person(priest.group(1))
        if title and len(title) < 180 and nm:
            results.append(
                row("dtugu", title, city, [("parish priest", nm)], page, u, proof)
            )
    for a in soup.select("a[href]"):
        if "parish-directory?page=" in a.get("href", "") and a.get_text(
            " ", strip=True
        ).lower().startswith("load more"):
            nxt = urljoin(page, a["href"])
            if nxt not in seen:
                todo.append(nxt)
# Malolos official clergy and assignment list: parish heading is followed by explicit role lines.
u = SOURCES["dmalo"]
data = fetch(u)
if data:
    soup = BeautifulSoup(data, "lxml")
    proof = hashlib.sha256(data).hexdigest()
    for acc in soup.select(".accordion-inner"):
        current = None
        city = ""
        staff = []
        for el in acc.select("p"):
            t = clean(el.get_text(" ", strip=True))
            if parish_title(t) and not re.search(r"(?i)^VICARIATE", t):
                if current and staff:
                    results.append(row("dmalo", current, city, staff, u, u, proof))
                current = t
                city = ""
                staff = []
                m = re.search(r"\(([^()]*)\)\s*$", t)
                if m:
                    parts = [clean(x) for x in m.group(1).split(",") if clean(x)]
                    city = (
                        parts[-2] if len(parts) >= 3 else (parts[-1] if parts else "")
                    )
            elif current:
                m = re.search(
                    r"(?i)(.+?),\s*(Parish Priest|Parochial Vicar|Rector|Co-Pastor|Administrator|Priest-in-Charge|Guest Priest|Resident Priest)",
                    t,
                )
                if m:
                    nm = person(m.group(1))
                    rr = role(m.group(2))
                    if nm and rr and [rr, nm] not in staff:
                        staff.append([rr, nm])
        if current and staff:
            results.append(row("dmalo", current, city, staff, u, u, proof))
# Pasig official directory: fetch every linked vicariate page and parse each priest-assignment card.
pasig_pages = [SOURCES["dpasi"]]
base_data = fetch(SOURCES["dpasi"])
if base_data:
    bs = BeautifulSoup(base_data, "lxml")
    for a in bs.select("a[href]"):
        href = urljoin(SOURCES["dpasi"], a.get("href", "")).split("#", 1)[0]
        if (
            urlparse(href).netloc == urlparse(SOURCES["dpasi"]).netloc
            and "/parishes-vicariate-" in href
            and href not in pasig_pages
        ):
            pasig_pages.append(href)
for u in pasig_pages:
    data = fetch(u)
    if not data:
        continue
    soup = BeautifulSoup(data, "lxml")
    proof = hashlib.sha256(data).hexdigest()
    for card in soup.select("div.elementor-widget-text-editor"):
        t = clean(card.get_text(" ", strip=True))
        if "Address:" not in t or not re.search(
            r"(?i)(Parish Priest|Parochial Vicar|Rector)", t
        ):
            continue
        first_role = re.search(
            r"(?i)(Rector\s*&\s*Parish Priest|Parish Priest|Parochial Vicars?|Resident Priest|Guest Priest|Attached Priest)\s*:",
            t,
        )
        if not first_role:
            continue
        name = clean(t[: first_role.start()])
        name = re.sub(r"\s*\(Formerly under[^)]*\)", "", name, flags=re.I).strip()
        m = re.search(r"(?i)\bAddress:\s*(.+?)(?=\s+Vicariate:|$)", t)
        city = clean(m.group(1).split(",")[-1]) if m else ""
        staff = []
        pattern = r"(?i)(Rector\s*&\s*Parish Priest|Parish Priest|Parochial Vicars?|Resident Priest|Guest Priest|Attached Priest)\s*:\s*(.*?)(?=\s+(?:Rector\s*&\s*Parish Priest|Parish Priest|Parochial Vicars?|Resident Priest|Guest Priest|Attached Priest|Address:)\s*:|$)"
        for lab, chunk in re.findall(pattern, t):
            rr = role(lab)
            for raw in re.split(r"\s*[|;]\s*", chunk):
                nm = person(raw)
                if rr and nm and [rr, nm] not in staff:
                    staff.append([rr, nm])
        if name and staff:
            results.append(row("dpasi", name, city, staff, u, u, proof))
# Cebu and Palo official detail pages already discovered by the project; fetch only those exact first-party URLs.
for l in open(ROOT / "raw/enrich/detail/results.jsonl"):
    try:
        r = json.loads(l)
    except:
        continue
    see = r.get("see")
    if see not in {"dcebu", "dpalo"} or not r.get("url"):
        continue
    data = fetch(r["url"])
    if not data:
        continue
    soup = BeautifulSoup(data, "lxml")
    text = clean(soup.get_text(" ", strip=True))
    staff = []
    proof = hashlib.sha256(data).hexdigest()
    for lab, chunk in re.findall(
        r"(?i)(Parish Priest|Parochial Vicar|Rector|Administrator|Priest-in-Charge)\s*[:\-]\s*(.{3,100}?)(?=\s+(?:Parish Priest|Parochial Vicar|Rector|Administrator|Address|Contact)\s*[:\-]|$)",
        text,
    ):
        nm = person(chunk)
        rr = role(lab)
        if nm and rr:
            staff.append([rr, nm])
    if staff:
        results.append(
            row(
                see,
                r.get("name", ""),
                r.get("city", ""),
                staff,
                r["url"],
                r.get("directory", ""),
                proof,
            )
        )
# Deduplicate exact source parish rows, preferring richer staff lists.
merged = {}
for r in results:
    k = (r["see"], r["url"].split("#", 1)[0], r["name"], r["city"])
    if k not in merged or len(r["staff"]) > len(merged[k]["staff"]):
        merged[k] = r
with OUT.open("w") as f:
    for r in merged.values():
        f.write(json.dumps(r, ensure_ascii=False, separators=(",", ":")) + "\n")
print(
    "saved",
    len(merged),
    "verified records by jurisdiction",
    {
        s: sum(r["see"] == s for r in merged.values())
        for s in sorted({r["see"] for r in merged.values()})
    },
)
