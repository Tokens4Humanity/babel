"""Populate the optional offline rebuild cache. Refuse silent upstream revisions."""
import hashlib
import json
import subprocess
import shutil
from pathlib import Path

cache = Path("raw")
cache.mkdir(exist_ok=True)
for name, record in json.loads(Path("data/inputs.json").read_text()).items():
    target = cache / name
    archived = Path("research/editions") / name
    if not target.exists() and archived.is_file():
        shutil.copyfile(archived, target)
    if not target.exists():
        subprocess.run(["curl", "-fsSL", "--retry", "2", record["url"], "-o", str(target)], check=True)
    if hashlib.sha256(target.read_bytes()).hexdigest() != record["sha256"]:
        raise SystemExit(f"{name} changed. Review the new release and verse boundaries before updating data/inputs.json.")
    print("Verified", name)
