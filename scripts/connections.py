"""Rebuild the chapter map, verse reader and downloadable print from the archive."""
import base64
import hashlib
import json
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
    records = bytearray()
    for line in raw[1:]:
        source, target, votes = line.lower().split("\t")
        dest = target.split("-")
        a,b,c = index[source],index[dest[0]],index[dest[-1]]
        assert b <= c and len(dest) <= 2
        records.extend(struct.pack("<HHHh", a,b,c,int(votes)))
    data = dict(order=order, bookStart=book_start, starts=starts, lengths=lengths,
                chapters=chapters, packed=base64.b64encode(records).decode())
    assert len(records) == 344799*8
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
    (PUBLIC/"reference-data.js").write_text("window.referenceData="+compact(data)+";\n")
    for edition,lines in texts.items():
        (PUBLIC/f"reader-{edition}.js").write_text(f"window.reader{edition}="+compact(lines)+";\n")
    (PUBLIC/"assets/connections.png").write_bytes(print_map(3600))
