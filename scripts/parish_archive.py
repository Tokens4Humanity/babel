"""Private evidence bundles. Restrict members to captured documents and audit records."""

import hashlib
import json
from pathlib import Path
import sys
import zipfile

ROOT = Path("raw/enrich")
STORE = Path("raw/parish-evidence")
SOURCES = (
    "world",
    "countries",
    "websites",
    "discovery",
    "it",
    "na",
    "br",
    "extra",
    "intl",
    "review",
    "detail",
    "global",
    "wikidata",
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
    "audit",
    "confirm",
    "retried",
    "linked",
    "followup",
)


def archive(destination, folders=SOURCES):
    inventory = {}
    with zipfile.ZipFile(destination, "w", zipfile.ZIP_DEFLATED, compresslevel=5) as z:
        for folder in folders:
            for file in sorted((ROOT / folder).rglob("*")):
                if (
                    not file.is_file()
                    or file.is_symlink()
                    or file.suffix not in [".html", ".url", ".json", ".jsonl"]
                ):
                    continue
                b = file.read_bytes()
                if b"sk-or-v1-" in b or b"Authorization: Bearer " in b:
                    raise ValueError(f"Unexpected credential in capture {file.name}")
                path = str(file.relative_to(ROOT))
                inventory[path] = hashlib.sha256(b).hexdigest()
                z.writestr(path, b)
        z.writestr("sha256.json", json.dumps(inventory, sort_keys=True))
    return len(inventory)


if __name__ == "__main__":
    STORE.mkdir(exist_ok=True, parents=True)
    for folder in sys.argv[1:] or SOURCES:
        assert folder in SOURCES
        path = STORE / (folder + ".zip")
        count = archive(path, [folder])
        if count:
            digest = hashlib.sha256(path.read_bytes()).hexdigest()
            path = path.rename(STORE / f"{folder}-{digest[:16]}.zip")
            print(path, count, path.stat().st_size, digest, flush=True)
        else:
            path.unlink()
