"""Generate the public research index without fetching anything from the network."""
import argparse
import csv
import gzip
import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
ARCHIVE = ROOT / "research"
CHECKSUMS = ARCHIVE / "SHA256SUMS"
CATALOG = ROOT / "manuscripts.md"


def read(name):
    return json.loads((ROOT / name).read_text())


def sha256(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def checksum_list():
    files = set()
    for folder in (ARCHIVE, ROOT / "data"):
        files.update(p for p in folder.rglob("*") if p.is_file() and p.name != ".DS_Store")
    files.add(ROOT / "public/chronology.js")
    for source in ("characteristics","changes","amendments","indicators"):
        files.add(ROOT / ("public/"+source+".js"))
    files.update((ROOT/"public/assets/flags").glob("*.svg"))
    files.update((ROOT/"public").glob("gahan*.txt"))
    files.discard(CHECKSUMS)
    files.update(ROOT / p for p in ("lexicon.json", "history.json", "witnesses.json", "film/mark.jpg"))
    files.update((ROOT / "public/assets").glob("*.jpg"))
    files.update((ROOT / "public/assets").glob("*.png"))
    files.update((ROOT / "public/assets").rglob("*.webp"))
    files.update((ROOT / "public/assets").glob("*.svg"))
    return "".join(f"{sha256(p)}  {p.relative_to(ROOT)}\n" for p in sorted(files))


def link(label, url):
    if not url.startswith("https://") and not url.startswith("http://"):
        assert (ROOT / url.split("#")[0]).exists(), url
    return "[" + label.replace("|", "&#124;") + "](" + url.replace("(", "%28").replace(")", "%29") + ")"


def scan(record, key):
    if "scan" in record:
        return record["scan"]
    leaf = record["url"].split("/page/n")[1].split("/")[0]
    if record["year"] == 1681 and key in ("Mt3.2", "Mt3.8"):
        return "public/assets/almeida-1681-" + key.lower().replace(".", "-") + ".jpg"
    return f'research/scans/{record["year"]}/n{leaf}.jpg'


def catalog():
    out = []
    add = out.append
    passages = read("data/passages.json")
    prints = read("data/transcriptions.json")
    volumes = read("research/volumes.json")
    inputs = read("data/inputs.json")
    lexicon = read("lexicon.json")
    history = read("history.json")
    witnesses = read("witnesses.json")
    folios = read("data/folios.json")
    usage = read("data/usage.json")
    with (ROOT / "data/alignments.tsv").open() as stream:
        alignment = {r["id"]: r for r in csv.DictReader(stream, delimiter="\t")}

    add("# Manuscripts and research files")
    add("Start with [books](#books-and-collections), [historical evidence](#evidence-for-jesus), a [manuscript page](#codex-sinaiticus), a [printed verse](#historical-printings), a [downloadable text](#edition-files) or a [research question](#research-by-topic). [Open Babel](https://babel.tokens4humanity.com/bible) to compare the readings.")
    add("A handwritten page, a printed edition and an electronic transcription answer different questions. The page links below open the actual images used by Babel. The complete-volume links open the holding archive. See [file checksums](research/SHA256SUMS), [archive notes](research/README.md) and [credits and reuse terms](docs/SOURCES.md).")
    add("## Constitutions")
    add("[Country histories](https://babel.tokens4humanity.com/constitution) · [Sources and coverage](docs/CONSTITUTIONS.md) · [Chronology of Constitutional Events v6](https://comparativeconstitutionsproject.org/download-data/) · [Series names](data/constitutional-series.json) · [Import](scripts/constitutions.py) · [Selected legal texts and annotations](public/constitution.js)")
    add("[Correlation](https://babel.tokens4humanity.com/constitution/correlation) · [Scoring method](https://babel.tokens4humanity.com/constitution/method) · [Characteristics of National Constitutions v5](https://comparativeconstitutionsproject.org/download-data/) · [Import](scripts/constitutional_scores.py) · [Indicators and calculations](public/correlation.js)")
    add("[Amendments by instrument](public/amendments.js) · [Change labels](data/constitutional-topics.tsv) · [Change extraction](scripts/constitutional_changes.py) · [Comparison](https://babel.tokens4humanity.com/constitution/compare) · [Scenarios](https://babel.tokens4humanity.com/constitution/scenarios) · [Quiz](https://babel.tokens4humanity.com/constitution/quiz)")
    add("[HDI](https://hdr.undp.org/data-center/documentation-and-downloads) · [OECD tax statistics](https://www.oecd.org/en/data/datasets/global-revenue-statistics-database.html) · [UNU-WIDER via OWID](https://ourworldindata.org/grapher/tax-revenues-as-a-share-of-gdp-unu-wider) · [Country codes](data/constitutional-codes.json) · [Data import](scripts/constitutional_indicators.py)")
    add("## Psalm 110 in Hebrew and Greek")
    add("[Compare the pages](https://babel.tokens4humanity.com/bible/manuscripts/psalm-110) · [Readings and coordinates](data/psalm.json) · [Research notes](lexicon.md#can-kyrios-identify-the-hebrew-word)")
    add("[Aleppo page](public/assets/aleppo-ps110.jpg) · [Complete Aleppo Psalms scan](research/scans/Aleppo-HighRes3-Ketuvim2-Psalms.pdf) · [Sinaiticus page](public/assets/sinaiticus-ps109.jpg) · [Lake facsimile, full volume](https://archive.org/details/per_the-ancient-biblical-manuscripts_codex-sinaiticus-the-ol_helen-and-kirsopp-lake)")
    add("\n".join("- "+link(r["title"],r["url"]) for r in read("data/psalm.json")["sources"]))
    add("## Codex Sinaiticus")
    add("The three readings come from one fourth-century manuscript. The Lake photographs were published in 1911. The separate comparison text is Stephanus’s Greek edition of 1550. [Transcriptions](witnesses.json) · [Reading notes](docs/READINGS.md) · [Overlay coordinates and translations](data/folios.json)")
    for witness in witnesses:
        page = folios[witness["id"]]
        add("### " + witness["ref"]["en"] + " · " + page["folio"])
        add(witness["note"]["en"])
        add(link("Viewer image", "public/" + page["image"]) + " · " + link("Image source", page["source"]))
        if witness["id"] == "mark-16-8":
            add("[Lake photograph used in the film](film/mark.jpg) · " + link("Leaf n92", volumes["1911"]["record"] + "/page/n92/mode/1up"))
        sources = {i["url"]: i["title"] for i in witness["sources"] + page["sources"]}
        add("\n".join("- " + link(title, url) for url, title in sources.items()))
    add("[Adjacent Lake photograph](research/scans/sinaiticus/n131.jpg) · " + link("Leaf n131", volumes["1911"]["record"] + "/page/n131/mode/1up") + ". This reference page has no scored passage.")
    add("For comparison, consult [Codex Vaticanus, Vat. gr. 1209](https://digi.vatlib.it/view/MSS_Vat.gr.1209) and the [Vatican Library IIIF manifest](https://digi.vatlib.it/iiif/MSS_Vat.gr.1209/manifest.json). The John correction is discussed in the [apparatus notes](docs/READINGS.md#john-134--joão-134).")
    add("## Historical printings")
    add("Each term links to a full-page image in this repository. The year links to the same leaf at Internet Archive. The first column uses Almeida’s 1681 New Testament and the 1819 Psalms. The second uses Figueiredo’s 1828 London printing. Numbers in parentheses identify alternate verse numbering. See [transcriptions](data/transcriptions.json) and [editorial notes](docs/PORTUGUESE.md).")
    add("[Almeida title page](research/scans/1681/n0.jpg) · [Archive](https://archive.org/details/PORBAP_DBS_HS/page/n0/mode/1up) · [Figueiredo title page](research/scans/1828/n4.jpg) · [Archive](https://archive.org/details/santabibliaconte00pere/page/n4/mode/1up)")
    names = {"hell":"Hell","metanoia":"Repentance","pistis":"Faith","hamartia":"Sin","ekklesia":"Church"}
    labels = read("data/editions.json")
    table = ["| Passage | Topic | " + " | ".join(labels[ed][0] for ed in prints)+" |", "|"+" --- |"*(2+len(prints))]
    for p in passages:
        key = p["id"]
        cells = [p["ref"]["en"], names.get(p["concept"], p["concept"].capitalize())]
        for ed, records in prints.items():
            r = records[key]
            assert p["verses"][ed] == r["text"]
            ref = f' ({r["ref"]})' if "ref" in r else ""
            cells.append(link(alignment[key][ed], scan(r, key)) + " · " + link(str(r["year"]), r["url"]) + ref)
        table.append("| " + " | ".join(cells) + " |")
    add("\n".join(table))
    add("## Complete volumes and search files")
    add("[Download the three verified scans from GitHub](https://github.com/Tokens4Humanity/babel/releases/tag/research-volumes-2026-12-25). The [archive manifest](research/volumes.json) records the provider’s exact filenames and digests. Machine-readable OCR can contain misread words, broken abbreviations and different page offsets.")
    for date, label in [("1911","Lake · Codex Sinaiticus"),("1681","Almeida · New Testament"),("1819","Almeida · Bible"),("1828","Figueiredo · Bible")]:
        v = volumes[date]
        add("### " + label + " · " + date)
        add(link("Reader",v["record"]) + " · " + link("Catalogue metadata",v["metadata"]))
        files = []
        for f in v["files"]:
            size = int(f["size"])
            name = f["name"]
            if name.endswith(".pdf"):
                kind = "Searchable PDF" if name.endswith("_text.pdf") else "Full PDF"
            elif size < 1024:
                continue
            else:
                kind = name.rsplit("_",1)[-1]
            amount = f"{size/1e6:.2f} MB" if size>=100000 else f"{size/1000:.1f} kB"
            row = link(f"{kind} · {amount}",f["url"])
            if "github" in f:
                assert re.fullmatch(r"[a-f0-9]{64}",f["sha256"])
                row += " · " + link("GitHub download",f["github"])
            if "local" in f:
                local = ROOT / f["local"]
                content = local.read_bytes()
                if local.suffix == ".gz" and not name.endswith(".gz"):
                    content = gzip.decompress(content)
                assert hashlib.md5(content).hexdigest() == f["md5"], local
                row += " · " + link("Repository copy",f["local"])
            files.append("- " + row)
        add("\n".join(files))
    add("## Edition files")
    add("The archived texts are byte-for-byte copies of the inputs in [data/inputs.json](data/inputs.json). The Greek files contain one book each. For large files, use GitHub’s download button. [Edition details and licenses](docs/SOURCES.md#exact-editions-and-attribution) · [Display names and dates](data/editions.json)")
    editions = read("data/editions.json")
    books = {"61-Mt":"Matthew","64-Jn":"John","65-Ac":"Acts","66-Ro":"Romans","69-Ga":"Galatians"}
    aliases = {"rv":"RV","web":"WEB"}
    table = ["| Text | Repository file | Upstream |","| --- | --- | --- |"]
    models = []
    for name,r in inputs.items():
        path = "research/editions/" + name
        if name in ("e5.onnx","tokenizer.json"):
            models.append(link(name,r["url"]))
            continue
        assert sha256(ROOT/path) == r["sha256"], name
        stem = Path(name).stem
        if stem in books:
            title = "MorphGNT · " + books[stem]
        else:
            ed = editions[aliases.get(stem,stem)]
            title = ed[0] if ed[0].endswith(ed[1]) else ed[0]+" · "+ed[1]
        table.append("| "+title+" | "+link(name,path)+" | "+link("Download",r["url"])+" |")
    add("\n".join(table))
    add("The two external analysis dependencies are " + " and ".join(models) + ". Their revisions and SHA-256 digests are pinned alongside the texts. [NIV and NRSVue](docs/SOURCES.md#exact-editions-and-attribution) are reading links only.")
    add("## Research by topic")
    add("The [lexicon notes](lexicon.md) explain the proposed senses. [Usage examples](data/usage.json) place selected terms in context. [Research questions on GitHub](https://github.com/Tokens4Humanity/babel/issues) invite alternate readings.")
    for topic in dict.fromkeys(p["concept"] for p in passages):
        name = names.get(topic,topic.capitalize())
        item = lexicon[topic]
        add("### "+name+" · "+item["lemma"])
        add(link("Compare", "https://babel.tokens4humanity.com/"+("" if topic=="hell" else "translations/"+topic))+" · "+", ".join(p["ref"]["en"] for p in passages if p["concept"]==topic))
        citations = {s["url"]:s["title"] for s in item["sources"]}
        group = usage.get(topic,{})
        for entry in group.get("examples",[]):
            if "url" in entry:
                citations[entry["url"]] = entry["ref"]["en"]
        for entry in group.get("sources",[]):
            citations[entry["url"]] = entry["title"]
        add("\n".join("- "+link(title,url) for url,title in citations.items()))
    add("## Evidence for Jesus")
    add("[Research records](data/evidence.json) · [P46 · Galatians 1:1–5](public/assets/galatians-p46.jpg) · [Image credit and transcription](docs/SOURCES.md#book-collections-and-historical-evidence)")
    for record in read("data/evidence.json").values():
        add("**"+record["title"]["en"]+"**\n\n"+record["text"]["en"]+"\n\n"+"\n".join("- "+link(r["title"],r["url"]) for r in record["sources"]))
    add("## Books and collections")
    add("[Collection map](data/collections.json) · [Book identifiers](data/book-keys.json) · [Opening verses](data/openings.json) · [Edition series](data/series.json) · [Add a language](docs/LANGUAGES.md)")
    groups = read("data/collections.json")
    for record in groups["sets"].values():
        add("**"+record["en"]+"** · "+" · ".join(link(r["title"],r["url"]) for r in record["sources"]))
    books = {**read("data/books-ot.json"),**read("data/books-nt.json")}
    table = ["| Book | Overview | Additional evidence |","| --- | --- | --- |"]
    for k,b in books.items():
        note = groups["notes"].get(k,{})
        more = " · ".join(link(r["title"],r["url"]) for r in note.get("sources",[]))
        table.append("| "+link(b["en"],b["url"])+" | "+b["about"]["en"]+" | "+more+" |")
    add("\n".join(table))
    add("### Dating the books")
    add("[How to interpret the ranges](docs/CHRONOLOGY.md) · [Estimates](data/book-dates.json) · [Manuscripts and lists](data/book-evidence.json)")
    evidence = read("data/book-evidence.json")
    def span(years):
        return "–".join(str(abs(y))+(" BCE" if y<0 else " CE") for y in years)
    def book_citations(record):
        return " · ".join(link(s["title"],s["url"]) for s in record["sources"])
    table = ["| Book | Proposed period | Dating argument | References | Greek copy in Codex Alexandrinus (5th century CE) |","| --- | --- | --- | --- | --- |"]
    for k,item in read("data/book-dates.json").items():
        v = next(v for v in evidence["volumes"].values() if k in v["folios"])
        folio = link(v["title"]+", "+v["folios"][k],v["url"])
        table.append("| "+" | ".join([books[k]["en"],span(item["range"]),item["en"],book_citations(item),folio+" "+evidence["notes"].get(k,{}).get("en","")])+" |")
    add("\n".join(table))
    add("### Selected witnesses and community lists")
    for e in sorted(evidence["events"],key=lambda e:e["range"][0]):
        names = ", ".join(books[k]["en"] for k in e["books"])
        add("**"+e.get("date",{}).get("en",span(e["range"]))+" · "+e.get("label",{}).get("en",e["kind"])+"** · "+names+"\n\n"+e["en"]+"\n\n"+book_citations(e))
    add("## Authorship")
    add("[Approach and limitations](docs/RECEPTION.md) · [All records](data/authors.json)")
    for k,item in read("data/authors.json").items():
        add("**"+books[k]["en"]+"** · "+book_citations(item))
    add("## Interpretation")
    add("[Search, selection, votes and licenses](docs/RECEPTION.md#interpretation) · [Snapshot and adaptations](data/interpretations.json)")
    for case in read("data/interpretations.json")["cases"]:
        add(link(" · ".join(case["refs"]),case["thread"])+" · "+" · ".join(link(a["name"],a["url"])+" ("+a["license"]+")" for a in case["answers"]))
    add("## Historical comparisons")
    add("[Comparison method](CONTRIBUTING.md#compare-historical-records) · [Bible origins, prayers and preaching](data/history-pairs.json) · [Institutional history](data/church-history.json) · [Mass responses](data/mass-comparisons.json) · [Book witnesses](data/book-evidence.json)")
    add("## Family tree of religions")
    add("[How to read the tree](docs/RELIGIONS.md) · [Interactive chart](https://babel.tokens4humanity.com/bible/religions)")
    for file,title in (("world","Ritual evidence and regional traditions"), ("west","Western Asia and Egypt"), ("christian","Christianity and related movements"), ("asia","South, East and Southeast Asia")):
        path="data/lineages-"+file+".json"
        add("### "+link(title,path))
        for r in sorted(read(path),key=lambda row:row["year"]):
            add("**"+link(r["name"]["en"],"https://babel.tokens4humanity.com/bible/religions/"+r["id"])+"** · "+r["date"]["en"]+" · "+book_citations(r))
            for step in r.get("milestones", []):
                add("  - "+step["date"]["en"]+" · "+step["name"]["en"]+" · "+book_citations(step))
    add("## Church and prayers")
    add("[Coverage, dated appointments and rights](docs/CHURCH.md) · [Worldwide index](data/church-atlas.json) · [Extraction](scripts/atlas.py) · [Wikipedia contributors, adapted under CC BY-SA 4.0]("+read("data/church-atlas.json")["source"]+")")
    add("### Parish coverage")
    add("[Capture register and SHA-256 digests](docs/PARISH-CAPTURES.md) · [Country-by-country review](scripts/parish_audit.py) · [Reconcile releases](scripts/parish_checkpoint.py)")
    add("[Directory sources and methods](docs/CHURCH.md#parish-coverage) · [Country queue](scripts/parish_countries.py) · [Preserve evidence](scripts/parish_archive.py) · [Incremental refresh](scripts/refresh_parishes.py) · [Scheduled runs](https://github.com/Tokens4Humanity/babel/actions/workflows/refresh-parishes.yml)")
    add("[Public tracker](https://babel.tokens4humanity.com/bible/church/coverage) · [Local record sources and assignments](public/parish-pack.js) · [Current data](https://babel.tokens4humanity.com/api/church/parishes) · [Evidence and limitations](docs/CHURCH.md#parish-coverage) · [Display](public/coverage.js) · [Import and reconciliation](scripts/parish_pack.py)")
    add("### Personnel directory and careers")
    add("[Daily records and sources](docs/CHURCH.md#daily-records) · [Last successful check](https://babel.tokens4humanity.com/api/church/status) · [Current data](https://babel.tokens4humanity.com/api/church/records) · [Import](scripts/refresh_church.py) · [Publication](scripts/church-feed.mjs) · [Schedule](.github/workflows/refresh-church.yml)")
    add("[Personnel snapshot](data/church-roster.json) · [Directory extractor](scripts/roster.py) · [Identity mapping](data/church-identity.json) · [2024 global pastoral workforce and clergy totals](https://www.vaticannews.va/en/vatican-city/news/2026-03/new-data-from-annuario-pontificio-2026-shows-catholics-growing.html)")
    roster = read("data/church-roster.json")
    hierarchy = "https://www.catholic-hierarchy.org/"
    add(link("David M. Cheney · Catholic-Hierarchy · Living directory",hierarchy+"bishop/ll.html")+" · "+f"{len(roster['people']):,} directory identifiers. The source page key and data date are preserved in the snapshot.")
    page_dates = {}
    for page,date in roster["pages"].items():
        page_dates.setdefault(date,[]).append(link(page,hierarchy+"bishop/"+page+".html"))
    for date,links in page_dates.items():
        add(date+" · "+" · ".join(links))
    months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
    career_pages = {}
    for page in sorted({event[3] for events in roster["events"].values() for event in events}):
        year = page[1:5]
        month = months["abcdefghijkl".index(page[5:] or "a")]
        career_pages.setdefault(year,[]).append(link(month,hierarchy+"events/"+page+".html"))
    add("Catholic-Hierarchy monthly indexes. Each career event stores the key of its source page.")
    for year,links in career_pages.items():
        add("**"+year+"** · "+" · ".join(links))
    add("### College of Cardinals")
    add("[Cardinal records](data/church-cardinals.json) · [Importer and title corrections](scripts/cardinals.py) · [Holy See Press Office roster](https://press.vatican.va/content/salastampa/en/documentation/card_bio_typed.html) · [Electors](https://press.vatican.va/content/salastampa/en/documentation/card_bio_typed/card_bio_ele.html) · [Non-electors](https://press.vatican.va/content/salastampa/en/documentation/card_bio_typed/card_bio_non.html) · [Official totals](https://press.vatican.va/content/salastampa/en/documentation/cardinali---statistiche/composizione-per-area.html)")
    for elector,group in ((True,"Electors"),(False,"Non-electors")):
        add("#### "+group)
        add("\n".join("- "+link(r["name"],r["url"])+" · "+r["country"]+(" · "+link("Portrait",r["image"]) if r["image"] else "") for r in read("data/church-cardinals.json") if r["elector"] is elector))
    add("### Personnel notices")
    add("[Decisions and dates](data/church-changes.json) · [Selection rules and extraction](scripts/appointments.py) · [How to interpret changes of office](docs/CHURCH.md#changes-of-office)")
    notices = {}
    for record in read("data/church-changes.json"):
        key = (record["date"],record["url"])
        entry = record["person"]+" ("+record["type"].replace("-"," ")+")"
        if record.get("effective"):
            entry += " · effective "+record["effective"]
        if record.get("previousURL"):
            entry += " · "+link("Prior role",record["previousURL"])
        notices.setdefault(key,[]).append(entry)
    add("\n".join("- "+link(date,url)+" · "+", ".join(entries) for (date,url),entries in notices.items()))
    for key,label in (("prayers-liturgy","Liturgical texts"),("prayers-devotion","Devotions"),("church-history","Institutional history"),("church-roles","Roles"),("curia","Roman Curia"),("east","Eastern Catholic Churches"),("church-parishes","Local ministries")):
        add("### "+link(label,"data/"+key+".json"))
        rows=read("data/"+key+".json")
        for r in (rows.values() if isinstance(rows,dict) else rows):
            title=r["name"]+" · "+r["city"] if "city" in r else (r.get("name") or r.get("title") or r["role"])["en"]
            add("**"+title+"** · "+book_citations(r))
            for e in r.get("events",[]):
                add(e["date"]["en"]+" · "+e["title"]["en"]+" · "+book_citations(e))
    local = read("data/church-ordinations.json")
    add("### "+link("Diocesan ordinations and offices","data/church-ordinations.json"))
    add(link("Ordination dates",local["url"])+" · "+link("Extraction","scripts/ordinations.py"))
    for office in local["offices"]:
        add(link(office["name"]["en"],office["url"]))
    add("### "+link("Photographs","data/church-photos.json"))
    add("[Photo archive and checksums](data/church-images.json) · [Local copies](public/assets/church/) · [Import tool](scripts/church-images.cjs)")
    for name,pic in read("data/church-photos.json").items():
        add(link(name,pic["source"])+" · "+link("Image",pic["image"]))
    add("## Homily and Mass")
    add("[Method and scope](docs/RECEPTION.md#homily-and-mass) · [1844 server dialogue](public/gahan.txt) · [1844 Ordinary](public/gahan-ordinary.txt) · [Electronic source](https://www.gutenberg.org/files/62988/old/62988-h/62988-h.htm#Page_330)")
    for key,label in (("homily","Homily"),("mass-history","History of responses"),("mass-order","The Roman Mass"),("mass-texts","Orders and papal Mass"),("services-modern","Dated services"),("services-historical","Historical orders")):
        add("### "+link(label,"data/"+key+".json"))
        table=["| Period or speaker | Passage | Evidence |","| --- | --- | --- |"]
        for e in read("data/"+key+".json"):
            table.append("| "+e.get("date",e.get("role"))["en"]+" | "+e["title"]["en"]+" | "+book_citations(e)+" |")
        add("\n".join(table))
    add("### Spoken rites and variants")
    add("[Script](data/rites.json) · [Comparison records](data/mass-comparisons.json) · [On-demand generation](scripts/speech.mjs) · [Single-voice playback](public/voices.js) · [Methods](docs/RECEPTION.md#audio)")
    for r in read("data/rites.json"):
        add("**"+r['title']['en']+"** · "+book_citations(r))
    for r in read("data/mass-comparisons.json"):
        add("**"+r['title']['en']+"** · "+" · ".join(link(x["locator"],x["url"]) for x in (r["before"],r["after"],r.get("rule")) if x))
    add("[Original cue manifest](data/mass-voices.json) · "+book_citations(read("data/mass-voices.json")))
    add("[Archive of dry takes](research/voices/) · [Request and audio checksums](research/voices/takes.json) · [Former mixes](research/voices/v1/) · [Original generation](scripts/voice.py) · [Original mix](scripts/mix.py)")
    add("## Bible cross-references")
    add("[How to review a link](docs/REVIEW.md) · [Citation queue](research/review/citation-queue.csv)")
    add("[Directions](data/citations.json) · [Evidence categories](data/relations.json)")
    for row in read("data/relations.json"):
        add(row["level"]+" · "+row["a"]+" / "+row["b"]+" · "+link(row["title"],row["url"]))
    add("[Interactive map](https://babel.tokens4humanity.com/bible/connections) · [Method and credits](docs/CONNECTIONS.md) · [Full-resolution chart](public/assets/connections.png)")
    add("[OpenBible.info](https://www.openbible.info/labs/cross-references/) · [Original download](https://a.openbible.info/data/cross-references.zip) · [Archived ZIP](research/connections/openbible.zip) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Babel counts 314,921 distinct links from the 344,799 directed records in the 21 December 2026 snapshot. Exact reverse pairs count once. The [Harrison and Römhild graphic](https://www.chrisharrison.net/index.php/Visualizations/BibleViz) uses a separate list of 63,779 references.")
    add("[King James](research/editions/KJV.json) · [Bíblia Livre](research/editions/PorBLivre.json) · [Packer](scripts/connections.py) · [Renderer](public/arcs.js) · [Interaction](public/connections.js) · [Packed data](public/reference-data.js)")
    add("### Citation direction")
    add("[Reviewed citations](data/citations.json) · [Archived World English Bible notes](research/editions/web.zip) · [Counting rules](docs/CONNECTIONS.md)")
    citations_table = ["| Citing verse | Earlier passage | Evidence |","| --- | --- | --- |"]
    for entry in read("data/citations.json"):
        proof = link("WEB reference note",entry["url"])
        if "research" in entry:
            proof += " · " + link("Context",entry["research"])
        citations_table.append("| "+entry["citing"]+" | "+entry["source"]+" | "+proof+" |")
    add("\n".join(citations_table))
    add("## Historical references")
    add("[Bilingual chronology](history.md) · [Event records](history.json)")
    for e in history:
        add("**"+e['date']['en']+" · "+e['title']['en']+"**\n\n"+"\n".join("- "+link(s["title"],s["url"]) for s in e["sources"]))
    add("## Analysis and reproducibility")
    add("Read [the method](docs/METHOD.md) and [rebuild instructions](README.md#reproduce-the-research). The machine suggestions and editorial alignments are separate. See also [the introduction](public/Babel.mp4), [film references](film/README.md), [captions](film/Babel.pt-BR.srt) and [renderer](film/render.cjs).")
    for folder,pattern in [("data","*.json"),("research/review","*"),("scripts","*.py"),("tests","*.*")]:
        files = sorted((ROOT / folder).glob(pattern))
        if folder=="data":
            files += [ROOT / "data/alignments.tsv",ROOT / "lexicon.json",ROOT / "witnesses.json",ROOT / "history.json"]
        add("\n".join("- "+link(str(p.relative_to(ROOT)),str(p.relative_to(ROOT))) for p in files))
    add("## Additional references and reuse terms")
    seen = set(re.findall(r"\]\((https?://[^)]+)\)", "\n".join(out)))
    for doc in ("docs/SOURCES.md","docs/PORTUGUESE.md","docs/METHOD.md","docs/READINGS.md","docs/RECEPTION.md","docs/CHURCH.md","docs/RELIGIONS.md","film/README.md","lexicon.md"):
        items = []
        for title,url in re.findall(r"\[([^\]\n]+)\]\((https?://[^)\s]+)\)",(ROOT/doc).read_text()):
            if url not in seen:
                items.append("- "+link(title,url))
                seen.add(url)
        if items:
            add(link(doc,doc)+"\n\n"+"\n".join(items))
    add("Generated from Babel’s evidence records with [scripts/catalog.py](scripts/catalog.py). See [how to contribute](CONTRIBUTING.md).")
    return "\n\n".join(out)+"\n"


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    for target, text in [(CATALOG,catalog()),(CHECKSUMS,checksum_list())]:
        if args.check:
            if target.read_text()!=text:
                raise SystemExit(f"Review changes and regenerate {target.name} with scripts/catalog.py")
        else:
            target.write_text(text)
        print(target.name,len(text.splitlines()),"lines")
