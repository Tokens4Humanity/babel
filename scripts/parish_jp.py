#!/usr/bin/env python3
"""Extract officially stated Japanese parish clergy assignments from diocesan pages."""
import hashlib, json, re, time, subprocess, shutil
from pathlib import Path
from urllib.parse import urlparse, urljoin
from urllib.robotparser import RobotFileParser
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "raw/enrich/jp/results.jsonl"
CACHE = ROOT / "raw/enrich/jp/cache"
CACHE.mkdir(parents=True, exist_ok=True)
DATE = "2026-12-26"
UA = "BabelResearch/1.0 (public parish directory research; respectful low-rate crawler)"
SOURCES = {
    "dhiro": "https://hiroshima.catholic.jp/church/",
    "dnago": "https://nagoya.catholic.jp/church/",
    "dkago": "https://kagoshima-catholic.jp/diocese/",
    "dyoko": "http://www.yokohama.catholic.jp/syokyoku_top/yb_parish_k01.html",
    "dnaha": "https://www.naha.catholic.jp/parish/",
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
    key = hashlib.sha256(u.encode()).hexdigest()
    p = CACHE / (key + ".html")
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
        (CACHE / (key + ".url")).write_text(u + "\n")
        time.sleep(0.35)
        return c.stdout
    except:
        return None


def clean(x):
    return re.sub(r"[\s　]+", " ", x).strip(" \t\r\n|:：=＝–-")


def proof(data):
    return hashlib.sha256(data).hexdigest()


def municipality(raw):
    raw = clean(raw)
    raw = re.sub(r"^〒?\d{3}-\d{4}", "", raw)
    if "県" in raw:
        raw = raw.rsplit("県", 1)[-1]
    if "郡" in raw:
        raw = raw.rsplit("郡", 1)[-1]
    m = re.match(r"^([^\s,，、]+?(?:市|区|町|村))", raw)
    return m.group(1) if m else ""


def address_city(data, see):
    soup = BeautifulSoup(data, "lxml")
    text = soup.get_text("\n", strip=True)
    if see == "dhiro":
        m = re.search(r"住\s*所\s*\n\s*〒?\d{3}-\d{4}\s*\n?([^\n]+)", text)
        if m:
            return municipality(m.group(1))
    if see == "dkago":
        m = re.search(r"〒\d{3}-\d{4}\s*([^\n]+)", text)
        if m:
            return municipality(m.group(1))
    return ""


def assignment_lines(soup):
    lines = [clean(x) for x in soup.get_text("\n", strip=True).splitlines() if clean(x)]
    staff = []
    for i, line in enumerate(lines):
        rolem = re.match(
            r"^[\s〖【\[]*(主任司祭|助任司祭|協力司祭|協力神父|教会管理者|小教区管理者|管理司祭)[〗】\]]?\s*(?:[:：＝=]\s*)?",
            line,
        )
        if not rolem:
            continue
        role = {
            "主任司祭": "parish priest",
            "助任司祭": "assistant parish priest",
            "協力司祭": "cooperating priest",
            "協力神父": "cooperating priest",
            "教会管理者": "administrator",
            "小教区管理者": "administrator",
            "管理司祭": "administrator",
        }[rolem.group(1)]
        rest = line[rolem.end() :].strip("】］]：:＝=・ \t")
        if not rest and i + 1 < len(lines):
            rest = lines[i + 1]
        # Names end at the explicit Japanese clerical suffix or same-line field boundary.
        rest = re.split(
            r"(?:神父|司祭|助祭|修道士|名誉司教|と兼務|兼務|TEL|電話|住所|ミサ時間)",
            rest,
            1,
        )[0]
        rest = re.split(r"[（(]", rest, 1)[0]
        name = clean(rest).strip("〖〗【】「」『』.。、")
        # Reject generic prose and require a compact name containing Japanese or Latin letters.
        if not name or len(name) > 30 or len(name.split()) > 5:
            continue
        if not re.search(r"[一-龯ぁ-んァ-ンA-Za-z]", name):
            continue
        if re.search(
            r"(教会|住所|ミサ|時間|日曜日|平日|地区|神父|司祭|教区|設立|カトリック)",
            name,
        ):
            continue
        if [role, name] not in staff:
            staff.append([role, name])
    return staff


def add(see, name, city, staff, url, source, data):
    if not staff:
        return None
    city = clean(city)
    if see in {"dhiro", "dkago"}:
        city = address_city(data, see) or city
    city = municipality(city) or city
    if city == "廿日市":
        city = "廿日市市"
    if name.endswith("（巡回教会"):
        name += "）"
    if name.endswith("(巡回教会"):
        name += ")"
    return {
        "see": see,
        "name": clean(name),
        "city": clean(city),
        "staff": staff,
        "url": url,
        "status": "verified",
        "date": DATE,
        "proof": proof(data),
        "directory": source,
    }


rows = []
# Naha's official parish page has one Elementor card per parish and current assignments.
u = SOURCES["dnaha"]
data = fetch(u)
if data:
    soup = BeautifulSoup(data, "lxml")
    h = proof(data)
    for card in soup.select("div.e-con.e-child"):
        text = clean(card.get_text(" ", strip=True))
        staff = assignment_lines(card)
        if not staff:
            continue
        names = [clean(x.get_text(" ", strip=True)) for x in card.select("h2,h3")]
        name = next((x for x in names if "教会" in x), names[0] if names else "")
        addr = re.search(r"住所\s*[:：]\s*(.+?)(?=\s+TEL|\s+主任司祭|$)", text)
        city = ""
        if addr:
            city = municipality(addr.group(1))
        r = add("dnaha", name, city, staff, u, u, data)
        if r:
            rows.append(r)
# Hiroshima official directory: use its relative parish links, then inspect each page independently.
u = SOURCES["dhiro"]
data = fetch(u)
targets = []
if data:
    soup = BeautifulSoup(data, "lxml")
    for a in soup.select("a[href]"):
        href = a.get("href", "")
        if re.fullmatch(r"\./[^/]+/?", href):
            dest = urljoin(u, href)
            if dest not in targets:
                targets.append(dest)
for dest in targets[:80]:
    data = fetch(dest)
    if not data:
        continue
    soup = BeautifulSoup(data, "lxml")
    staff = assignment_lines(soup)
    heads = [clean(x.get_text(" ", strip=True)) for x in soup.select("h1,h2")]
    name = next(
        (x for x in heads if "教会" in x and x not in ("教会案内", "教会一覧")),
        heads[-1] if heads else "",
    )
    addr = " ".join(soup.get_text(" ", strip=True).split())
    m = re.search(r"〒\d{3}-\d{4}\s*([^\s]+市|[^\s]+町|[^\s]+区)", addr)
    city = m.group(1) if m else ""
    r = add("dhiro", name, city, staff, dest, u, data)
    if r:
        rows.append(r)
# Kagoshima cards/details; only retain a named assignment when the official page carries an update date in 2024+.
u = SOURCES["dkago"]
data = fetch(u)
targets = []
if data:
    soup = BeautifulSoup(data, "lxml")
    for a in soup.select("a[href]"):
        dest = urljoin(u, a.get("href", ""))
        if (
            urlparse(dest).netloc == urlparse(u).netloc
            and re.search(r"/diocese/.+\d+\.html", dest)
            and dest not in targets
        ):
            targets.append(dest)
for dest in targets[:80]:
    data = fetch(dest)
    if not data:
        continue
    soup = BeautifulSoup(data, "lxml")
    text = clean(soup.get_text(" ", strip=True))
    date = re.search(r"更新日\s*[:：]?\s*(20\d\d年\d+月\d+日)", text)
    if not date or int(re.search(r"20\d\d", date.group(1)).group()) < 2024:
        continue
    staff = assignment_lines(soup)
    heads = [clean(x.get_text(" ", strip=True)) for x in soup.select("h1,h2,h3")]
    name = next((x for x in heads if "教会" in x), heads[0] if heads else "")
    m = re.search(r"〒\d{3}-\d{4}\s*([^\s]+市|[^\s]+町|[^\s]+区)", text)
    city = m.group(1) if m else ""
    r = add("dkago", name, city, staff, dest, u, data)
    if r:
        rows.append(r)
# Yokohama regional official lists have paired heading blocks and one-card priest records.
for seed in [SOURCES["dyoko"]]:
    data = fetch(seed)
    if not data:
        continue
    soup = BeautifulSoup(data, "lxml")
    pages = [seed]
    for a in soup.select("a[href]"):
        href = a.get("href", "")
        if re.search(r"yb_parish_[a-z]\d\d\.html", href, re.I):
            dest = urljoin(seed, href)
            if dest not in pages:
                pages.append(dest)
    for u in pages[:40]:
        d = fetch(u)
        if not d:
            continue
        s = BeautifulSoup(d, "lxml")
        pending = ""
        for block in s.select("div.block"):
            t = clean(block.get_text(" ", strip=True))
            # Header blocks identify the church; the following assignment block is separate.
            if "カトリック" in t and "主任司祭" not in t and len(t) < 100:
                m = re.search(r"(カトリック[^\s]+教会)", t)
                if m:
                    pending = m.group(1)
            if "主任司祭" in t and pending:
                staff = assignment_lines(block)
                if staff:
                    m = re.search(r"\d{3}-\d{4}\s*([^\s]+?(?:市|区|町|村))", t)
                    city = m.group(1) if m else ""
                    r = add("dyoko", pending, city, staff, u, SOURCES["dyoko"], d)
                    if r:
                        if "（巡回教会" in r["name"] and "）" not in r["name"]:
                            r["name"] += "）"
                        rows.append(r)
                pending = ""
# Recent official Nagoya appointment notice gives current assignments for two parishes.
u = "https://nagoya.catholic.jp/%E7%AC%AC%E5%9B%9B%E6%AC%A1%E4%BA%BA%E4%BA%8B%E7%95%B0%E5%8B%95%E3%81%AE%E3%81%8A%E7%9F%A5%E3%82%89%E3%81%9B/"
data = fetch(u)
if data:
    soup = BeautifulSoup(data, "lxml")
    text = soup.get_text("\n", strip=True)
    h = proof(data)
    # Keep each assignment within the single labeled paragraph/line.
    for line in [clean(x) for x in text.splitlines() if clean(x)]:
        m = re.search(
            r"各務原教会\s*(主任司祭|助任司祭)\s*([一-龯ぁ-んァ-ン・　 ]+?)神父", line
        )
        if m:
            role = (
                "parish priest"
                if m.group(1) == "主任司祭"
                else "assistant parish priest"
            )
            name = clean(m.group(2))
            r = add("dnago", "各務原教会", "各務原市", [[role, name]], u, u, data)
            if r:
                rows.append(r)
    # Explicit temporary administrator assignment in the same 2026 notice.
    for line in [clean(x) for x in text.splitlines() if clean(x)]:
        m = re.search(r"押切教会.*?([一-龯ぁ-んァ-ン・　 ]+神父).*?小教区管理者", line)
        if m:
            name = clean(m.group(1).replace("神父", ""))
            r = add(
                "dnago", "押切教会", "名古屋市", [["administrator", name]], u, u, data
            )
            if r:
                rows.append(r)
# Existing exact parish detail leads for Sendai and Nagoya; source pages must independently expose an assignment line.
for line in open(ROOT / "raw/enrich/detail/results.jsonl"):
    try:
        r0 = json.loads(line)
    except:
        continue
    see = r0.get("see")
    if see not in {"dsend", "dnago", "dkago"} or not r0.get("url"):
        continue
    data = fetch(r0["url"])
    if not data:
        continue
    soup = BeautifulSoup(data, "lxml")
    staff = assignment_lines(soup)
    if staff:
        r = add(
            see,
            r0.get("name", ""),
            r0.get("city", ""),
            staff,
            r0["url"],
            r0.get("directory", ""),
            data,
        )
        if r:
            rows.append(r)
# de-duplicate by exact parish URL and title; preserve full clergy team in one row.
merged = {}
for r in rows:
    key = (r["see"], r["url"], r["name"])
    if key not in merged:
        merged[key] = r
    else:
        for st in r["staff"]:
            if st not in merged[key]["staff"]:
                merged[key]["staff"].append(st)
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
