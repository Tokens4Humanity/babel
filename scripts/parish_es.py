#!/usr/bin/env python3
"""Extract current clergy explicitly identified in official Spanish diocesan parish pages."""
import hashlib, json, re, time, subprocess
from pathlib import Path
from urllib.parse import urlparse
from urllib.robotparser import RobotFileParser
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "raw/enrich/es/results.jsonl"
CACHE = ROOT / "raw/enrich/es/cache"
CACHE.mkdir(parents=True, exist_ok=True)
DATE = "2026-12-26"
UA = "BabelResearch/1.0 (public parish directory research; respectful low-rate crawler)"
TARGET = {
    "dtuvi",
    "dtort",
    "dllei",
    "dcors",
    "dalbs",
    "dvlld",
    "dcues",
    "dovie",
    "dburg",
    "dcoca",
}
ROLE = r"p[aá]rroco(?:-in solidum)?|vicario(?:\s+parroquial)?|administrador(?:\s+parroquial)?|sacerdote|rector|capell[aá]n"
robots = {}


def allow(url):
    p = urlparse(url)
    base = p.scheme + "://" + p.netloc
    if base not in robots:
        rp = RobotFileParser()
        rp.set_url(base + "/robots.txt")
        try:
            rp.read()
        except:
            return False
        robots[base] = rp
    return robots[base].can_fetch(UA, url)


def get(url):
    key = hashlib.sha256(url.encode()).hexdigest()
    p = CACHE / (key + ".html")
    if p.exists():
        return p.read_bytes()
    if not allow(url):
        return None
    try:
        c = subprocess.run(
            ["curl", "-fsSL", "--max-time", "9", "-A", UA, url],
            capture_output=True,
            timeout=11,
        )
        if c.returncode:
            return None
        p.write_bytes(c.stdout)
        (CACHE / (key + ".url")).write_text(url + "\n")
        time.sleep(0.35)
        return c.stdout
    except:
        return None


def clean(x):
    return re.sub(r"\s+", " ", x).strip(" |:–-")


def extract(data):
    s = BeautifulSoup(data, "lxml")
    out = []

    def add(role, name):
        name = clean(
            re.sub(
                r"^(?:Rvd[oa]?\.?|D\.?|P\.?|Sr\.?|Mons\.?|Dr\.?|Don)\s+",
                "",
                name,
                flags=re.I,
            )
        )
        name = re.sub(
            r"\s+(?:Arciprestazgo|Unidad Pastoral|Parroquia)\b.*$", "", name, flags=re.I
        ).strip(" .,:;")
        role = clean(role).lower()
        if (
            1 < len(name.split()) <= 5
            and re.match(
                r"^[A-ZÁÉÍÓÚÜÑ][a-záéíóúüñ-]+(?:\s+[A-ZÁÉÍÓÚÜÑ][a-záéíóúüñ-]+)+$", name
            )
            and not re.search(r"(parroquia|contacto|teléfono|diócesis)", name, re.I)
        ):
            if not any(
                x[0] == role and (x[1] == name or x[1].startswith(name + " "))
                for x in out
            ):
                out[:] = [
                    x for x in out if not (x[0] == role and name.startswith(x[1] + " "))
                ]
                out.append([role, name])

    # labeled spans/table cells/parish assignment panels, constrain each HTML element
    for el in s.select("tr,li,p,dd,div,section"):
        t = clean(el.get_text(" ", strip=True))
        if not t or len(t) > 700:
            continue
        # Role then cleric
        for m in re.finditer(
            r"(?i)\b("
            + ROLE
            + r")\s*[:–—-]\s*(.{3,100}?)(?=\s+(?:"
            + ROLE
            + r")\s*[:–—-]|\s+(?:tel[eé]fono|direcci[oó]n|email|horario)\s*[:|]|$)",
            t,
        ):
            chunk = m.group(2)
            n = re.match(
                r"(?:D\.?\s*)?([A-ZÁÉÍÓÚÜÑ][\wÁÉÍÓÚÜÑáéíóúüñ-]+(?:\s+[A-ZÁÉÍÓÚÜÑ][\wÁÉÍÓÚÜÑáéíóúüñ-]+){1,3})",
                chunk,
            )
            if n:
                add(m.group(1), n.group(1) if False else n.group(1))
        # Name followed by position (common Spanish / Catalan listings)
        for m in re.finditer(
            r"([A-ZÁÉÍÓÚÜÑ][\wÁÉÍÓÚÜÑáéíóúüñ-]+(?:\s+[A-ZÁÉÍÓÚÜÑ][\wÁÉÍÓÚÜÑáéíóúüñ-]+){1,3})\s*[,–—-]\s*("
            + ROLE
            + r")\b",
            t,
            re.I,
        ):
            add(m.group(2), m.group(1))
    return out


# Official directory pointers and detail leads already gathered by the project.
sources = {}
for l in open(ROOT / "raw/enrich/discovery/sources.jsonl"):
    try:
        r = json.loads(l)
    except:
        continue
    if r.get("see") in TARGET and r.get("state") == "directory":
        sources[r["see"]] = r
leads = []
for l in open(ROOT / "raw/enrich/detail/results.jsonl"):
    try:
        r = json.loads(l)
    except:
        continue
    if r.get("see") in TARGET and r.get("url"):
        leads.append(r)
# prioritize a bounded round-robin slice, preserving broad diocesan reach
by = {s: [] for s in TARGET}
for r in leads:
    by[r["see"]].append(r)
selected = []
for n in range(15):
    for see in TARGET:
        if n < len(by[see]):
            selected.append(by[see][n])
seen = set()
rows = []
for r in selected:
    u = r["url"]
    see = r["see"]
    if u in seen:
        continue
    seen.add(u)
    data = get(u)
    if not data:
        continue
    staff = extract(data)
    if staff:
        rows.append(
            {
                "see": see,
                "name": r.get("name", ""),
                "city": r.get("city", ""),
                "staff": staff,
                "url": u,
                "status": "verified",
                "date": DATE,
                "proof": hashlib.sha256(data).hexdigest(),
                "directory": r.get("directory", sources.get(see, {}).get("url", "")),
            }
        )
with OUT.open("w") as f:
    for r in rows:
        f.write(json.dumps(r, ensure_ascii=False, separators=(",", ":")) + "\n")
print(
    "saved",
    len(rows),
    "verified from",
    len(seen),
    "detail URLs; counts",
    {s: sum(r["see"] == s for r in rows) for s in sorted(TARGET)},
)
