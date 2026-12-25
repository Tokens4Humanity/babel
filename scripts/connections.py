"""Rebuild the chapter map, verse reader and downloadable print from the archive."""
import base64
import hashlib
import json
import re
import struct
import subprocess
import zipfile
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
ARCHIVE = ROOT / "research/connections/openbible.zip"
DIGEST = "eb555c29fd4e27c1c6bde5c8271a20147e834ba9dcdba93101ae8b36aca49192"


def compact(value):
    return json.dumps(value, ensure_ascii=False, separators=(",", ":"))


def citation_sources(keys):
    """Check each curated direction against a specific note in the archived WEB."""
    claims = json.loads((ROOT / "data/citations.json").read_text())
    evidence = {}
    with zipfile.ZipFile(ROOT / "research/editions/web.zip") as archive:
        books = {}
        for claim in claims:
            a,b = claim["citing"],claim["source"]
            k,c,v = a.split(".")
            dest,chapter,verse = b.split(".")
            code = keys[k]["usfm"]
            if k not in books:
                name = next(n for n in archive.namelist() if n.endswith(f"-{code}eng-web.usfm"))
                books[k] = archive.read(name).decode()
            target = re.sub(r"^II ", "2 ", re.sub(r"^I ", "1 ", keys[dest]["name"]))
            note = rf"\xo {c}:{v} \xt {target} {chapter}:{verse}"
            assert note + r"\x*" in books[k] or note + r" \x*" in books[k], (a,b)
            assert claim["url"] == f"https://ebible.org/eng-web/{code}{int(c):02}.htm#V{v}"
            assert (b,a) not in evidence and (a,b) not in evidence
            evidence[a,b] = claim
    return evidence


def merge_links(lines, index, sources):
    """Merge matching endpoints only. Preserve both scores for reverse searches."""
    links = {}
    for line in lines:
        source, target, votes = line.lower().split("\t")
        assert (source,target) not in links
        links[source,target] = int(votes)
    assert all((a,b) in links and (b,a) in links for a,b in sources)
    records, reverse, citations = bytearray(), {}, {}
    reviews = json.loads((ROOT / "data/relations.json").read_text())
    review = {frozenset([x["a"],x["b"]]):x for x in reviews}
    ratings = {}
    for (a,b), score in links.items():
        i = len(records)//8
        if (b,a) in links:
            # Unknown directions get a stable storage order, with no citation claim.
            if (b,a) in sources or ((a,b) not in sources and index[a] > index[b]):
                continue
            reverse[i] = links[b,a]
            if (a,b) in sources:
                citations[i] = sources[a,b]
        key = frozenset([a,b])
        if key in review:
            ratings[i] = review[key]
        targets = b.split("-")
        start, end = index[targets[0]],index[targets[-1]]
        assert start <= end and len(targets) <= 2
        records.extend(struct.pack("<HHHh",index[a],start,end,score))
    assert len(records)//8 + len(reverse) == len(links)
    assert len(ratings)==len(reviews)==len(review), [r for r in reviews if r not in ratings.values()]
    return dict(ratings=ratings,packed=base64.b64encode(records).decode(),reverse=reverse,citations=citations)


def pack():
    keys = json.loads((ROOT / "data/book-keys.json").read_text())
    collection = json.loads((ROOT / "data/collections.json").read_text())
    order = [k for g in collection["sets"]["protestant"]["groups"] for k in g["books"]]
    editions = {}
    for edition in ["KJV", "PorBLivre"]:
        books = json.loads((ROOT / f"research/editions/{edition}.json").read_text())["books"]
        assert [x["name"] for x in books] == [keys[k]["name"] for k in order]
        editions[edition] = books
    texts = {ed: [] for ed in editions}
    chapters, starts, index, book_start, lengths = [], [], {}, [], []
    for i, key in enumerate(order):
        book_start.append(len(starts))
        for n, chapter in enumerate(editions["KJV"][i]["chapters"], 1):
            assert n == chapter["chapter"]
            lengths.append(len(chapter["verses"]))
            chapters.append(i)
            starts.append(len(index))
            # The source addresses 3 John 15 separately. Both readers end at 14.
            slots = max(len(books[i]["chapters"][n-1]["verses"]) for books in editions.values())
            for v in range(1, slots+1):
                index[f"{key}.{n}.{v}"] = len(index)
            for ed, books in editions.items():
                ch = books[i]["chapters"][n-1]
                assert ch["chapter"] == n
                verses = ch["verses"]
                assert all(v["verse"] == j for j,v in enumerate(verses,1))
                assert not any(v["text"].strip() for v in verses[slots:])
                texts[ed].extend([v["text"] for v in verses[:slots]]+[""]*(slots-len(verses)))
    assert len(starts) == 1189 and sum(lengths) == 31102
    assert all(len(t) == len(index) for t in texts.values())
    assert hashlib.sha256(ARCHIVE.read_bytes()).hexdigest() == DIGEST
    raw = zipfile.ZipFile(ARCHIVE).read("cross_references.txt").decode().splitlines()
    assert raw[0].endswith("#www.openbible.info CC-BY 2026-12-21")
    merged = merge_links(raw[1:],index,citation_sources(keys))
    data = dict(order=order, bookStart=book_start, starts=starts, lengths=lengths,
                chapters=chapters, **merged)
    assert len(raw) - 1 == 344799 and len(data["reverse"]) == 29878
    return data,texts


def print_map(width):
    raw = subprocess.check_output(["node","-e", """
global.window = {};
require('./public/reference-data.js');
const arcs = require('./public/arcs.js');
const data = arcs.unpack(window.referenceData);
const rows = Array.from({length:data.count},(_,i)=>i);
const rgb = arcs.paint(data,rows,Number(process.argv[1]));
process.stdout.write(Buffer.from(rgb));
""",str(width)], cwd=ROOT)
    line = width * 4
    height = len(raw)//line
    assert len(raw) == height*line
    def chunk(tag, b):
        return struct.pack(">I",len(b))+tag+b+struct.pack(">I",zlib.crc32(tag+b))
    pixels = b"".join(b"\x00"+raw[i:i+line] for i in range(0,len(raw),line))
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR",struct.pack(">IIBBBBB",width,height,8,6,0,0,0)) +
            chunk(b"tEXt",b"Description\0Babel / Tokens4Humanity. Adapted from OpenBible.info, CC BY 4.0, 2026-12-21. https://babel.tokens4humanity.com/#connections") +
            chunk(b"IDAT",zlib.compress(pixels,6))+chunk(b"IEND",b""))


if __name__ == "__main__":
    data,texts = pack()
    addresses = {k:data[k] for k in ("order","starts","chapters","bookStart","lengths")}
    (PUBLIC/"verse-index.js").write_text("window.verseIndex="+compact(addresses)+";\n")
    (PUBLIC/"reference-data.js").write_text("window.referenceData="+compact(data)+";\n")
    for edition,lines in texts.items():
        (PUBLIC/f"reader-{edition}.js").write_text(f"window.reader{edition}="+compact(lines)+";\n")
    (PUBLIC/"assets/connections.png").write_bytes(print_map(3600))
    (PUBLIC/"assets/map-preview.png").write_bytes(print_map(480))
