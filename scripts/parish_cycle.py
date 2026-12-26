"""Drain successive country batches and checkpoint every verified publication.
Every batch has its own disposable capture folder and only the two trusted
steps that need authentication receive the publishing credential.
"""

from pathlib import Path
import tempfile, subprocess, sys, os, json, shutil, time
from urllib.request import Request, urlopen
import gzip

root = Path(__file__).resolve().parents[1]
api = "https://babel.tokens4humanity.com/api/church/"


def batch():
    with tempfile.TemporaryDirectory(prefix="babel-parishes-") as directory:
        folder = Path(directory)
        (folder / "data").symlink_to(root / "data", target_is_directory=True)
        shutil.copytree(
            root / "scripts",
            folder / "scripts",
            ignore=shutil.ignore_patterns("__pycache__"),
        )
        clean = {
            k: v
            for k, v in os.environ.items()
            if k in ["PATH", "LANG", "HOME", "LC_ALL", "LD_LIBRARY_PATH", "PYTHONPATH"]
        }
        script = [sys.executable, "-u", "scripts/refresh_parishes.py"]
        subprocess.run(script + ["collect"], env=clean, cwd=folder, check=True)
        stage = folder / "raw/parish-job"
        if (stage / "caught-up").exists():
            print(
                "Every jurisdiction has a recent attempt. Backing off until the next eligible pass."
            )
            return False
        key = os.environ["BABEL_REFRESH_KEY"]
        subprocess.run(
            script + ["reconcile"],
            env=dict(clean, BABEL_REFRESH_KEY=key),
            cwd=folder,
            check=True,
        )
        headers = {
            "Authorization": "Bearer " + key,
            "If-Match": (stage / "etag").read_text(),
            "Content-Type": "application/octet-stream",
        }
        req = Request(
            api + "publish-parishes",
            headers=headers,
            data=(stage / "release.bin").read_bytes(),
        )
        with urlopen(req, timeout=140) as res:
            status = json.load(res)
        check = Request(
            api + "parishes?checked=" + status["checkedAt"],
            headers={"Accept-Encoding": "gzip"},
        )
        with urlopen(check, timeout=90) as res:
            body = res.read()
            if res.headers.get("Content-Encoding") == "gzip":
                body = gzip.decompress(body)
        if body != (stage / "expected.json").read_bytes():
            raise ValueError("Published snapshot differs from prepared records")
        print("Verified", status, flush=True)
        return True


if __name__ == "__main__":
    # End before the runner deadline, so another run can continue from R2.
    until = time.monotonic() + 2 * 3600 + 40 * 60
    while batch():
        if "--once" in sys.argv or time.monotonic() >= until:
            break
