"""Reconcile directory captures into a compact snapshot. Never infer a clergy assignment."""

import gzip, json, re, sys, shutil, datetime, html, hashlib, subprocess, unicodedata, collections
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path("raw/enrich")


def read(file):
    return json.loads(Path(file).read_text())


def rows(name):
    file = ROOT / (name + ".jsonl")
    if not file.exists():
        return
    for line in file.read_text().splitlines():
        if line.strip().endswith(("}", "]")):
            yield json.loads(line)


def normal(text):
    return "".join(
        c for c in unicodedata.normalize("NFD", text.casefold()) if c.isalnum()
    )


def tidy(t):
    s = " ".join(html.unescape(t or "").split()).strip(" ·:")
    return s.title() if s.isupper() and len(s) > 4 else s


def valid(u):
    try:
        p = urlparse(u)
        return (
            p.scheme in ("https", "http")
            and p.hostname
            and not p.username
            and not re.search(r'[<>"\s\\]', u)
        )
    except ValueError:
        return False


def ident(*keys):
    return hashlib.sha256("|".join(keys).encode()).hexdigest()[:14]


def role(t):
    return {
        "parroco": "Pastor",
        "paroco": "Pastor",
        "cure": "Pastor",
        "pfarrer": "Pastor",
        "parishpriest": "Pastor",
        "amministratoreparrocchiale": "Administrator",
        "administradorparoquial": "Administrator",
        "administradorparroquial": "Administrator",
        "parrocoinsolidummoderatore": "Pastor in solidum",
        "vicarioparroquial": "Parochial Vicar",
        "vicarioparoquial": "Parochial Vicar",
        "vicarioparrocchiale": "Parochial Vicar",
        "diacono": "Deacon",
        "administratorexcurrendo": "Administrator",
        "pastoraladministrator": "Administrator",
        "klebonas": "Pastor",
        "curedelaparoisse": "Pastor",
        "linhmucquanxu": "Pastor",
        "proboszcz": "Pastor",
        "administrator": "Administrator",
        "wikariusz": "Parochial Vicar",
        "wikariusze": "Parochial Vicar",
        "rezydent": "Priest in Residence",
        "parochialvicar": "Parochial Vicar",
        "assistantparishpriest": "Parochial Vicar",
        "cooperatingpriest": "Assisting Priest",
        "curate": "Curate",
        "deacon": "Deacon",
        "parishchaplain": "Parish Chaplain",
        "moderator": "Moderator",
        "deaconcoordinatorofparishadministration": "Deacon and Parish Administration Coordinator",
        "priestinresidence": "Priest in Residence",
        "rector": "Rector",
        "copastor": "Co-Pastor",
        "guestpriest": "Guest Priest",
        "residentpriest": "Priest in Residence",
        "pomocduszpasterska": "Assisting Priest",
        "kapelan": "Chaplain",
        "misjonarz": "Missionary",
        "ksiadzwparafii": "Priest",
        "proboszczparafii": "Pastor",
        "zupnik": "Pastor",
        "parochialadministrator": "Administrator",
        "priestincharge": "Priest in Charge",
        "coparishpriest": "Co-Parish Priest",
        "farar": "Pastor",
        "plebanos": "Pastor",
        "chanhxu": "Pastor",
        "quanxu": "Pastor",
        "parrocoinsolidum": "Pastor in solidum",
        "parrocos": "Pastor",
        "administratorparohial": "Administrator",
        "cureinsolidum": "Pastor in solidum",
        "priest": "Priest",
        "vicar": "Vicar",
        "parocos": "Pastor",
        "pastor": "Pastor",
    }.get(normal(t), t)


def pack():
    index = read(ROOT / "world/index.json")
    roster = read("data/church-roster.json")["people"]
    east = {s for group in read("data/east.json") for s in group["sees"]}
    existing = {
        p[2]: p for p in roster.values() if p[2] and (p[5] != 6 or p[2] in east)
    }
    dirs = {r["see"]: r for r in rows("world/details")}
    visited = {r["see"]: r for r in rows("discovery/sources")}
    for stage in ("followup", "global", "wikidata"):
        for r in rows(stage + "/sources"):
            if r.get("state") == "directory":
                visited[r["see"]] = r
    inventory = []
    for k, j in sorted(index.items()):
        s = visited.get(k, {})
        d = dirs.get(k, {})
        state = s.get("state", "pending")
        u = s.get("url") or d.get("website") or ""
        country = (
            j["country"]
            or (existing[k][4] if k in existing else "")
            or "Other jurisdictions"
        )
        inventory.append(
            dict(
                id=k,
                name=j["name"],
                country=country,
                kind=j["kind"],
                stage=state,
                reason=s.get("reason", ""),
                url=u if valid(u) else "",
                year=d.get("year"),
                reported=d.get("reported"),
                chart=k in existing,
            )
        )
    data = {}
    failures = []
    seen = set()
    aliases = collections.defaultdict(list)
    urls = {}

    parish_pages = {}
    local_keys = set()

    def name_keys(title, city):
        # Directory indexes often append or prepend a town to a parish name.
        # Compare only within the same jurisdiction AND the same explicit town.
        out = set()
        label = normal(title)
        town = normal(city)
        for t in (label, label.removeprefix(town), label.removesuffix(town)):
            name = re.sub(r"^parafia(pw)?", "", t)
            if len(name) > 5:
                out.add(name)
        return out

    def add(r, src):
        k = r["see"]
        u = r["url"]
        if not valid(u):
            return
        title = tidy(r.get("name"))
        city = tidy(r.get("city"))
        if re.search(
            r"polityka prywatności|cookies|ustawienia plików|prawa autorskie|ochrona danych|województwo",
            city,
            re.I,
        ):
            city = ""
        if r.get("status") == "failed":
            if (k, u) not in seen:
                failures.append(
                    dict(
                        see=k if k in index else "",
                        name=title,
                        city=city,
                        reason=tidy(r.get("reason"))[:130],
                        url=u,
                    )
                )
                seen.add((k, u))
            return
        if (
            k not in index
            or not title
            or len(title) > 165
            or len(city) > 90
            or re.search(r"@|<|>|https?:|www\.|\d{6}", title + city)
        ):
            return
        # These labels are menu controls and placeholders on directory pages.
        if re.fullmatch(
            r"(?:następny|poprzedni|wyszukiwarka|zobacz|zobacz więcej|strona główna|read more|next|previous)",
            title,
            re.I,
        ):
            return
        if src == "ph" and re.search(
            r"^(?:rev\b|fr\.|msgr\.)|parish priest|parochial vicar", title, re.I
        ):
            return
        # A local search may also list a parish belonging to another Church.
        if k == "dparm" and "maronite" in title.casefold():
            return
        if src in ("review", "detail"):
            if city and any(
                (k, normal(city), key) in local_keys for key in name_keys(title, city)
            ):
                return
            if (k, u) in parish_pages and (
                src == "detail" or normal(title) in parish_pages[k, u]
            ):
                return
            # This Adilabad page lists priests and their postings, not a parish index.
            if (
                k == "dadsm"
                and r.get("proof")
                == "41caf86c319d99f60b9f81ce6d8a805e11a2c9672690068322e6b14038e0fc98"
            ):
                return
        if src != "base" and k in ("dsajb", "datla"):
            return
        if k == "dpozn" and src != "poznan" and k in structured:
            return
        group_key = (
            k,
            normal(
                re.sub(
                    r"^(par[oó]quia|parroquia|parish of|igreja matriz)\s+",
                    "",
                    title,
                    flags=re.I,
                )
            ),
        )
        if src in ["review", "detail"] and k in structured:
            matches = aliases.get(group_key, [])
            if not r.get("staff") or len(matches) != 1:
                return
            old = data[matches[0]]
            if old[5] or (city and old[3] and normal(old[3]) != normal(city)):
                return
            title, city = old[2:4]
        if src in ["review", "detail"] and re.search(
            r"^(?:vicaria |zona pastoral|di[oó]ces[ei]|archdiocese|deanery|vikariat|parish office|decanato|d[eé]canat |centro pastoral|p[áa]rroco |parish priest|mass schedule|vicariate|cat[eé]ch|secteur |parish team|new york,|parish hall|pastoral zone|all parishes|chaplaincy|chapels?\b)",
            title,
            re.I,
        ):
            return
        if src in ["review", "detail"] and not city:
            matches = aliases.get(group_key, [])
            if len(matches) == 1 and data[matches[0]][3]:
                if not r.get("staff") or data[matches[0]][5]:
                    return
                city = data[matches[0]][3]
        if not normal(title):
            return
        staff = []
        for item in r["staff"]:
            a, b = role(tidy(item[0])), tidy(item[1])
            if src in ("pl_a", "pl_b", "pl_c"):
                from parish_pl_cards import PREFIX

                b = PREFIX.sub("", b)

            if (
                not 3 <= len(b) <= 105
                or not 1 <= len(a) <= 60
                or re.search(r"[@<>\d]|https?:|www\.", b + a)
            ):
                continue
            if re.search(
                r"(?:^|\b)(?:vacant|vacante|vacância|none|pending|vacante|vacanza|to be appointed|not available)(?:$|\b)",
                b,
                re.I,
            ):
                continue
            if src in ("pl_a", "pl_b", "pl_c") and (
                len(b.split()) < 2
                or not b[0].isupper()
                or normal(a) == "emeryt"
                or re.search(
                    r"\b(?:wikariusz|proboszcz|emeryt|parafii|rezydent|księża)\b|@|:|;|\bks\.",
                    b,
                    re.I,
                )
            ):
                continue
            if re.search(
                r"\b(?:misa en esta|horario de misas|mass times|contact us)\b", b, re.I
            ):
                continue
            if src in ["review", "detail"] and a not in [
                "Pastor in solidum",
                "Priest in Charge",
                "Co-Parish Priest",
                "Pastor",
                "Administrator",
                "Rector",
                "Parochial Vicar",
                "Deacon",
                "Priest",
                "Parish Priest",
                "Parish Administrator",
                "Vicar",
                "Paroh",
                "Župnik",
                "Parochus",
                "Vicario",
                "Pároco",
                "Proboszcz",
                "Pastoor",
            ]:
                continue
            if [a, b] not in staff:
                staff.append([a, b])
        id = r["id"] if src == "base" else ident(k, normal(title), normal(city))
        # CEI gives distinct identifiers even when two churches share a
        # patron name and municipality. Do not merge those appointments.
        if src == "it" and r.get("source_id"):
            id = ident(k, "cei", str(r["source_id"]))
        elif src in ("review", "detail") and k in structured:
            id = matches[0]
        if src in (
            "poznan",
            "pl_a",
            "pl_b",
            "pl_c",
            "ie",
            "es",
            "au",
            "ph",
            "jp",
            "de",
        ):
            parish_pages.setdefault((k, u), set()).add(normal(title))
            if city:
                local_keys.update(
                    (k, normal(city), key) for key in name_keys(title, city)
                )
        if (
            id in data
            and len(data[id][5]) >= len(staff)
            and not (src == "detail" and not data[id][5])
        ):
            return
        if id not in data:
            aliases[group_key].append(id)
        ui = urls.setdefault(u, len(urls))
        data[id] = [
            k,
            id,
            title,
            city,
            ui,
            staff,
            r["date"],
            "review" if src in ["extra", "br"] and r.get("source_proof") else src,
        ]
        if valid(r.get("linkedSource", "")):
            data[id].append(urls.setdefault(r["linkedSource"], len(urls)))

    legacy = read("data/church-parishes.json")
    structured = set()
    for r in legacy:
        k = {"atl": "datla", "sj": "dsajb"}.get(r["see"], r["see"])
        add(dict(r, see=k, date="2026-12-25", url=r["sources"][0]["url"]), "base")
    for src in [
        "it",
        "na",
        "br",
        "extra",
        "poznan",
        "pl_a",
        "pl_b",
        "pl_c",
        "ie",
        "es",
        "au",
        "ph",
        "jp",
        "de",
        "review",
        "detail",
        "countries",
        "followup",
        "retried",
        "linked",
        "global",
        "wikidata",
    ]:
        # Country readers can be developed concurrently. A source must have
        # its reproducible importer in this edition before it can enter the pack.
        if (
            src in ("ie", "jp", "de")
            and not Path(__file__).with_name("parish_" + src + ".py").is_file()
        ):
            continue
        for r in rows(src + "/results"):
            if (
                (
                    src in ["it", "na", "br", "extra", "poznan"]
                    or (src == "au" and r["see"] in ("dcair", "dmait", "dmelb"))
                    or (src == "ie" and r["see"] in ("dderr", "ddubl"))
                    or (src == "jp" and r["see"] in ("dhiro", "dnaha"))
                    or (src == "ph" and r["see"] in ("dmalo", "dtugu", "dpasi"))
                    or (
                        src in ("pl_a", "pl_c")
                        and r["see"]
                        in (
                            "dbial",
                            "dlegn",
                            "dswid",
                            "dgdan",
                            "dkato",
                            "ddroh",
                            "dpelp",
                            "dwroc",
                            "dtarn",
                            "dwloc",
                            "dzalu",
                        )
                    )
                )
                and r["see"]
                and r.get("status") != "failed"
            ):
                structured.add(r["see"])
            add(
                r,
                (
                    "review"
                    if src in ("countries", "followup", "global", "wikidata")
                    else "detail" if src in ("retried", "linked") else src
                ),
            )
    if (
        len(inventory) < 3000
        or len(data) < 189
        or sum(1 for r in data.values() if r[-1] == "base") != 189
    ):
        raise ValueError("incomplete snapshot")
    url_index = list(urls)
    recovered = {(r[0], url_index[r[4]]) for r in data.values() if r[5]}
    failures = [f for f in failures if (f["see"], f["url"]) not in recovered]
    tracker = ROOT / "countries/status.json"
    passes = [
        read(f)
        for f in (ROOT / "global/status.json", ROOT / "wikidata/status.json")
        if f.exists()
    ]
    current = max(passes, key=lambda stage: len(stage["active"]), default=None)
    linked = ROOT / "linked/status.json"
    audits = {r["see"]: r for r in rows("countries/audit")}
    for u in inventory:
        if u["id"] in audits:
            u["secondary"] = audits[u["id"]]["state"]
    # The number of jurisdictions with a record does not count parishes worldwide.
    return dict(
        checkedAt=datetime.datetime.now(datetime.timezone.utc)
        .isoformat(timespec="seconds")
        .replace("+00:00", "Z"),
        countryPass=(
            current
            if current and current["active"]
            else (read(tracker) if tracker.exists() else None)
        ),
        passes=passes,
        pagePass=read(linked) if linked.exists() else None,
        units=inventory,
        urls=list(urls),
        rows=list(data.values()),
        failures=failures,
    )


if __name__ == "__main__":
    data = pack()
    if "--retain-online" in sys.argv:
        from parish_checkpoint import combine

        offset = sys.argv.index("--retain-online")
        data = combine(data, read(sys.argv[offset + 1]), read(sys.argv[offset + 2]))
    encoded = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode()
    file = ROOT / "parishes.json"
    file.write_bytes(encoded)
    (ROOT / "parishes.json.gz").write_bytes(
        gzip.compress(encoded, compresslevel=7, mtime=0)
    )
    if "--publish" in sys.argv:
        # Keep previous evidence versions. The current payload is a single atomic R2 object.
        archive = ROOT / "parishes.json.gz"
        assert archive.stat().st_size < 24500000 and not any(
            "<script" in url.lower() for url in data["urls"]
        )
        stamp = data["checkedAt"].replace(":", "").replace("-", "")
        import os

        cli = [os.environ.get("WRANGLER", "wrangler"), "r2", "object", "put"]
        for target in [
            f"parishes/releases/{stamp}.json.gz",
            "parishes/current.json.gz",
        ]:
            subprocess.run(
                cli
                + ["babel-church/" + target, "--remote", "--file", str(archive)]
                + (
                    ["--profile", os.environ["BABEL_PROFILE"]]
                    if os.getenv("BABEL_PROFILE")
                    else []
                ),
                check=True,
            )
    if "--offline" in sys.argv:
        Path("public/parish-pack.js").write_bytes(
            b"window.PARISH_PACK=" + encoded + b";\n"
        )
    print(
        len(data["rows"]),
        "parish records,",
        sum(bool(r[5]) for r in data["rows"]),
        "with names,",
        len(set(r[0] for r in data["rows"])),
        "jurisdictions,",
        len(data["failures"]),
        "individual failures,",
        len(encoded),
        "bytes",
    )
