"""Read selected verses from CrossWire's PorAlmeida1911 SWORD zText module."""
import re
import struct
import zipfile
import zlib

BOOKS = {"Matt": "Matthew", "Acts": "Acts", "Ps": "Psalms",
         "Rom": "Romans", "Gal": "Galatians", "John": "John"}


def extract_almeida(path):
    verses = {}
    with zipfile.ZipFile(path) as archive:
        for testament in ("nt", "ot"):
            base = f"modules/texts/ztext/poralmeida1911/{testament}.bz"
            data = archive.read(base + "z")
            blocks = []
            for start, length, size in struct.iter_unpack("<III", archive.read(base + "s")):
                block = zlib.decompress(data[start:start + length])
                assert len(block) == size
                blocks.append(block)
            # KJV versification has one slot per verse, including empty slots.
            # Reset at each OSIS chapter header to avoid cross-book offsets.
            book = None
            for index, start, length in struct.iter_unpack("<IIH", archive.read(base + "v")):
                value = blocks[index][start:start + length].decode()
                match = re.search(r'<chapter [^>]*osisID="(\w+)\.(\d+)"', value)
                if match and ' sID="' in value:
                    book = BOOKS.get(match[1])
                    chapter, verse = int(match[2]), 0
                elif '<div canonical="true" osisID=' in value:
                    book = None
                elif book:
                    verse += 1
                    text = re.sub(r"<title\b.*?</title>", "", value)
                    verses[book, chapter, verse] = " ".join(re.sub(r"<[^>]+>", "", text).split())
    return verses
