"""Drain successive country batches and checkpoint every verified publication.
Every batch has its own disposable capture folder and only the two trusted
steps that need authentication receive the publishing credential.
"""

from pathlib import Path
import tempfile, subprocess, sys, os, json, shutil, time
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import threading
import gzip

root = Path(__file__).resolve().parents[1]
api = "https://babel.tokens4humanity.com/api/church/"


def notify(active):
    try:
        req = Request(
            api + "parish-queue",
            data=json.dumps(active).encode(),
            headers={
                "User-Agent": "Babel-Research/1.0 (+https://babel.tokens4humanity.com)",
                "Content-Type": "application/json",
                "Authorization": "Bearer " + os.environ["BABEL_REFRESH_KEY"],
            },
        )
        with urlopen(req, timeout=10) as res:
            res.read()
    except Exception as exc:
        print("Queue heartbeat unavailable", type(exc).__name__, flush=True)


def heartbeat(stage, stop):
    while not stop.is_set():
        path = stage / "workers.json"
        if path.exists():
            notify(json.loads(path.read_text()))
        stop.wait(12)


def prepare(folder):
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
    stage = folder / "raw/parish-job"
    return script, clean, stage


def copy_capture(folder, source, paths):
    pairs = []
    base = Path("raw/enrich")
    for marker in paths:
        pair = json.loads(marker.read_text())
        profile, directory = pair
        assert marker.stem == profile["see"] == directory["see"]
        pairs.append(pair)
        docs = [base / "world" / (marker.stem + ".html")]
        for url in (profile.get("website"), profile.get("priorDirectory")):
            if url:
                import hashlib

                digest = hashlib.sha256(url.encode()).hexdigest()
                docs.extend(
                    base / "discovery/cache" / (digest + x) for x in (".html", ".url")
                )
        key = directory.get("cache", "")
        if key:
            assert len(key) == 64 and all(t in "0123456789abcdef" for t in key)
            docs.extend(base / "discovery/cache" / (key + x) for x in (".html", ".url"))
        for doc in docs:
            if (source / doc).is_file():
                (folder / doc).parent.mkdir(exist_ok=True, parents=True)
                shutil.copyfile(source / doc, folder / doc)
    stage = folder / "raw/parish-job"
    stage.mkdir(exist_ok=True, parents=True)
    (stage / "prepared.json").write_text(json.dumps(pairs))


def batch(source=None, paths=None):
    with tempfile.TemporaryDirectory(prefix="babel-parishes-") as directory:
        folder = Path(directory)
        script, clean, stage = prepare(folder)
        if paths:
            copy_capture(folder, source, paths)
            return work(script, clean, folder, stage)
        stop = threading.Event()
        reporter = threading.Thread(target=heartbeat, args=(stage, stop), daemon=True)
        reporter.start()
        try:
            return work(script, clean, folder, stage)
        finally:
            stop.set()
            reporter.join()
            notify(dict(phase="idle", active=[]))


def work(script, clean, folder, stage):
    subprocess.run(script + ["collect"], env=clean, cwd=folder, check=True)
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
        "User-Agent": "Babel-Research/1.0 (+https://babel.tokens4humanity.com)",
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
        headers={
            "User-Agent": "Babel-Research/1.0 (+https://babel.tokens4humanity.com)",
            "Accept-Encoding": "gzip",
        },
    )
    with urlopen(check, timeout=90) as res:
        body = res.read()
        if res.headers.get("Content-Encoding") == "gzip":
            body = gzip.decompress(body)
    if body != (stage / "expected.json").read_bytes():
        raise ValueError("Published snapshot differs from prepared records")
    print("Verified", status, flush=True)
    return True


def drain(until):
    with tempfile.TemporaryDirectory(prefix="babel-queue-") as directory:
        source = Path(directory)
        script, clean, stage = prepare(source)
        stop = threading.Event()
        reporter = threading.Thread(target=heartbeat, args=(stage, stop), daemon=True)
        reporter.start()
        producer = subprocess.Popen(script + ["stream"], cwd=source, env=clean)
        conflicts = 0
        try:
            while time.monotonic() < until:
                finished = producer.poll() is not None
                if finished and producer.returncode:
                    raise RuntimeError("Directory collection failed")
                ready = sorted(
                    (stage / "ready").glob("*.json"), key=lambda f: f.stat().st_mtime
                )
                if finished and not ready:
                    print(
                        "All currently eligible country queues have been checked.",
                        flush=True,
                    )
                    break
                if not finished and len(ready) < 48:
                    time.sleep(2)
                    continue
                chosen = ready[:48]
                try:
                    batch(source, chosen)
                except HTTPError as exc:
                    print(
                        "Parish API status",
                        exc.code,
                        "request",
                        exc.headers.get("cf-ray", ""),
                        flush=True,
                    )
                    if exc.code != 409 or conflicts >= 2:
                        raise
                    conflicts += 1
                    time.sleep(3)
                    continue
                conflicts = 0
                for path in chosen:
                    path.unlink()
        finally:
            stage.mkdir(exist_ok=True, parents=True)
            (stage / "stop").touch()
            if producer.poll() is None:
                producer.terminate()
                producer.wait(timeout=20)
            stop.set()
            reporter.join()
            notify(dict(phase="idle", active=[]))


if __name__ == "__main__":
    if "--once" in sys.argv:
        batch()
    else:
        drain(time.monotonic() + 2 * 3600 + 40 * 60)
