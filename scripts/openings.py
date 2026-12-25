"""Reproduce the opening verse samples from the archived editions."""
import json
import re
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EDITIONS = ROOT / "research/editions"


def web_first(archive, code):
    name = next(n for n in archive.namelist() if n.endswith(f"-{code}eng-web.usfm"))
    chapter = re.split(r"\\c 1\s", archive.read(name).decode(), maxsplit=1)[1]
    verse = chapter.split(r"\v 1 ", 1)[1].split(r"\v ", 1)[0]
    verse = re.sub(r"\\([fx]) .*?\\\1\*", "", verse, flags=re.S)
    verse = re.sub(r"\\\+?w ([^|]+)\|.*?\\\+?w\*", r"\1", verse)
    verse = re.sub(r"\\sp [^\n]*", "", verse)
    verse = re.sub(r"\\\w+\*?", "", verse)
    return " ".join(verse.split())


def openings():
    coordinates = json.loads((ROOT / "data/book-keys.json").read_text())
    result = {k: {} for k in coordinates}
    series = json.loads((ROOT / "data/series.json").read_text())
    selected = [ed for group in series.values() for ed in group.get("openings", [])]
    for ed in selected:
        if ed == "WEB":
            with zipfile.ZipFile(EDITIONS / "web.zip") as archive:
                for key, record in coordinates.items():
                    result[key]["WEB"] = web_first(archive, record["usfm"])
            continue
        volumes = json.loads((EDITIONS / (ed + ".json")).read_text())["books"]
        books = {b["name"]: b for b in volumes}
        for key, record in coordinates.items():
            name = record["name"]
            if name in books:
                ch = next(c for c in books[name]["chapters"] if c["chapter"] == 1)
                result[key][ed] = next(v["text"] for v in ch["verses"] if v["verse"] == 1)
    return result


if __name__ == "__main__":
    (ROOT / "data/openings.json").write_text(json.dumps(openings(), ensure_ascii=False, indent=2) + "\n")
