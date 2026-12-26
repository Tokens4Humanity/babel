#!/usr/bin/env python3
"""Recover official diocesan websites from national episcopal directories.

Output is restricted to jurisdictions missing a site or whose prior discovery
failed/not-found. Every match requires exact normalized name and country.
Conference source pages are cached in raw/enrich/websites and referenced in each
record's proof object. No discovery pipeline is run here.
"""
from __future__ import annotations

from datetime import datetime, timezone
import hashlib
import json
from pathlib import Path
import re
import time
import unicodedata
from urllib.parse import urlparse, urlunparse
from urllib.request import Request, urlopen
from urllib.robotparser import RobotFileParser

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
OUTDIR = ROOT / "raw/enrich/websites"
OUT = OUTDIR / "results.jsonl"
UA = "BabelOfficialDioceseWebsiteIndex/1.0 (public directory references)"


def fold(value: str) -> str:
    value = unicodedata.normalize("NFKD", value.casefold())
    return "".join(c for c in value if c.isalnum())


def canonical_name(value: str) -> str:
    s = re.sub(r"\s+", " ", value).strip()
    s = re.sub(r"^(?:the\s+)?(?:metropolitan\s+)?", "", s, flags=re.I)
    s = re.sub(
        r"^(?:archdiocese|archdiocese diocese|diocese|eparchy|archeparchy|arch-eparchy|apostolic vicariate|apostolic prefecture|territorial prelature|prelature|ordinariate|ordinariat|arzobispado|obispado|arquidi[oó]cesis|di[oó]cesis|prelatura)\s+(?:of\s+|de\s+)?",
        "",
        s,
        flags=re.I,
    )
    s = re.sub(r"\s*\([^)]*\)\s*$", "", s)
    return fold(s)


def robots_allowed(base: str, url: str) -> None:
    robots_url = base.rstrip("/") + "/robots.txt"
    req = Request(robots_url, headers={"User-Agent": UA})
    with urlopen(req, timeout=15) as response:
        if response.status != 200:
            raise RuntimeError(
                f"robots unavailable ({response.status}) for {robots_url}"
            )
        lines = response.read(500_000).decode("utf-8", "replace").splitlines()
    rp = RobotFileParser(robots_url)
    rp.parse(lines)
    if not rp.can_fetch(UA, url):
        raise RuntimeError(f"robots disallow {url}")


def fetch(url: str, filename: str) -> tuple[bytes, str]:
    base = f"{urlparse(url).scheme}://{urlparse(url).netloc}"
    robots_allowed(base, url)
    path = OUTDIR / filename
    if path.exists():
        data = path.read_bytes()
        return data, hashlib.sha256(data).hexdigest()
    time.sleep(0.25)
    req = Request(url, headers={"User-Agent": UA})
    with urlopen(req, timeout=30) as response:
        if response.status != 200:
            raise RuntimeError(f"HTTP {response.status} for {url}")
        data = response.read(20_000_001)
    if len(data) > 20_000_000:
        raise RuntimeError(f"oversized source page: {url}")
    path.write_bytes(data)
    return data, hashlib.sha256(data).hexdigest()


def clean_site(value: str) -> str:
    value = value.strip()
    if value.startswith("//"):
        value = "https:" + value
    if not re.match(r"^https?://", value, re.I):
        value = "https://" + value.lstrip("/")
    p = urlparse(value)
    if p.scheme not in ("http", "https") or not p.netloc or "." not in p.netloc:
        return ""
    return urlunparse((p.scheme.lower(), p.netloc.lower(), p.path or "/", "", "", ""))


def load_inputs():
    world = json.loads((ROOT / "raw/enrich/world/index.json").read_text())
    prior = {}
    for line in (ROOT / "raw/enrich/discovery/sources.jsonl").read_text().splitlines():
        try:
            r = json.loads(line)
            prior[r["see"]] = r
        except (ValueError, KeyError):
            continue
    needs = {
        k
        for k in world
        if prior.get(k, {}).get("state") in ("no_site", "failed", "not_found", "review")
    }
    return world, prior, needs


def collect_candidates(
    world,
    prior,
    needs,
    source_url: str,
    source_file: str,
    candidate_pairs: list[tuple[str, str]],
    country: str,
    sha: str,
    cache_name: str,
) -> list[dict]:
    # candidate_pairs are (circumscription label from the directory, website URL).
    by_name = {}
    for see, rec in world.items():
        if rec.get("country") != country or see not in needs:
            continue
        by_name.setdefault(canonical_name(rec.get("name", "")), []).append(see)
    rows = []
    for label, website in candidate_pairs:
        site = clean_site(website)
        hits = by_name.get(canonical_name(label), [])
        if not site or len(hits) != 1:
            continue
        see = hits[0]
        rows.append(
            {
                "see": see,
                "website": site,
                "source": source_url,
                "proof": {
                    "cache": f"raw/enrich/websites/{cache_name}",
                    "sha256": sha,
                    "label": label,
                    "country": country,
                },
            }
        )
    return rows


def cbcp(world, prior, needs):
    url = "https://cbcp.ph/jurisdictions/"
    filename = "philippines-cbcp-jurisdictions.html"
    body, sha = fetch(url, filename)
    soup = BeautifulSoup(body, "lxml")
    candidates = []
    social = (
        "facebook.com",
        "instagram.com",
        "x.com",
        "twitter.com",
        "youtube.com",
        "tiktok.com",
    )
    for a in soup.select("a[href]"):
        label = " ".join(a.get_text(" ", strip=True).split())
        href = a.get("href", "").strip()
        if not re.search(
            r"(?:Archdiocese|Diocese|Apostolic Vicariate|Prelature|Eparchy)",
            label,
            re.I,
        ):
            continue
        if any(host in urlparse(href).netloc.lower() for host in social):
            continue
        if urlparse(href).scheme in ("http", "https"):
            candidates.append((label, href))
    return collect_candidates(
        world, prior, needs, url, filename, candidates, "Philippines", sha, filename
    )


def usccb(world, prior, needs):
    url = "https://www.usccb.org/about/bishops-and-dioceses/all-dioceses"
    filename = "usa-usccb-all-dioceses.html"
    body, sha = fetch(url, filename)
    soup = BeautifulSoup(body, "lxml")
    candidates = []
    for a in soup.select("a[href]"):
        href = a.get("href", "").strip()
        text = " ".join(a.get_text(" ", strip=True).split())
        if not text or not re.match(r"^https?://", href, re.I):
            continue
        if text.rstrip("/").lower() != href.rstrip("/").lower():
            continue
        title = a.find_parent("div", class_="first")
        if not title:
            continue
        name_el = title.select_one(".field--name-title")
        label = " ".join(name_el.get_text(" ", strip=True).split()) if name_el else ""
        if label:
            candidates.append((label, href))
    return collect_candidates(
        world, prior, needs, url, filename, candidates, "USA", sha, filename
    )


def argentina(world, prior, needs):
    url = "https://episcopado.org/diocesis"
    filename = "argentina-cea-dioceses.html"
    body, sha = fetch(url, filename)
    soup = BeautifulSoup(body, "lxml")
    candidates = []
    for article in soup.select("article.post"):
        heading = article.select_one("h3")
        label = " ".join(heading.get_text(" ", strip=True).split()) if heading else ""
        if not label:
            continue
        for paragraph in article.select("p"):
            if "Página web" not in paragraph.get_text(" ", strip=True):
                continue
            for a in paragraph.select("a[href]"):
                href = a.get("href", "").strip()
                if href.startswith(("http://", "https://")):
                    candidates.append((label, href))
    return collect_candidates(
        world, prior, needs, url, filename, candidates, "Argentina", sha, filename
    )


def peru(world, prior, needs):
    out = []
    for kind in ("arquidiocesis", "obispados", "vicariatos"):
        url = f"https://iglesia.org.pe/{kind}/"
        filename = f"peru-cep-{kind}.html"
        body, sha = fetch(url, filename)
        soup = BeautifulSoup(body, "lxml")
        candidates = []
        for box in soup.select(".elementor-widget-container"):
            text = box.get_text(" ", strip=True)
            m = re.search(r"URL\s+Sitio\s+Web\s*:\s*(https?://[^\s<]+)", text, re.I)
            if not m:
                continue
            titles = box.select("strong")
            label = (
                " ".join(titles[0].get_text(" ", strip=True).split()) if titles else ""
            )
            if not label:
                continue
            candidates.append((label, m.group(1).rstrip(".,;")))
        out.extend(
            collect_candidates(
                world, prior, needs, url, filename, candidates, "Peru", sha, filename
            )
        )
    return out


def main():
    OUTDIR.mkdir(parents=True, exist_ok=True)
    world, prior, needs = load_inputs()
    rows = (
        cbcp(world, prior, needs)
        + usccb(world, prior, needs)
        + argentina(world, prior, needs)
        + peru(world, prior, needs)
    )
    # Keep one official URL per see; prefer HTTPS and the shortest canonical URL.
    chosen = {}
    for row in rows:
        old = chosen.get(row["see"])
        rank = (row["website"].startswith("https://"), -len(row["website"]))
        if old is None or rank > (
            old["website"].startswith("https://"),
            -len(old["website"]),
        ):
            chosen[row["see"]] = row
    with OUT.open("w") as f:
        for row in sorted(chosen.values(), key=lambda r: r["see"]):
            f.write(json.dumps(row, ensure_ascii=False, separators=(",", ":")) + "\n")
    print(
        f"matched {len(chosen)} exact name+country website records from official conference directories; output {OUT}"
    )


if __name__ == "__main__":
    main()
