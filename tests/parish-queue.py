"""Offline regression checks for the parish workers, publication and source boundaries."""

import json, sys, os, threading, tempfile, time
from pathlib import Path
from unittest.mock import patch

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from parish_checkpoint import combine
from parish_pl_cards import parse as cards
from parish_poznan import parse as poznan
import parish_cycle as cycle
import refresh_parishes as refresh


def run():
    assert cards(
        b'<div class="comment-inner"><div class="comment-info">Ks. Kanonik mgr Jan Kucharski</div><div class="post-date"><b>proboszcz</b> od 2023-07-01</div></div>',
        "dgdan",
    ) == [["Pastor", "Jan Kucharski"]]
    assert (
        cards(
            b'<div class="comment-inner"><div class="post-date"><b>proboszcz</b> od 2023-07-01</div></div>',
            "dgdan",
        )
        == []
    )
    assert cards(
        b'<ul class="listaks"><li><a>Ks. Jan Kowalski - <em>proboszcz</em></a></li></ul>',
        "dbial",
    ) == [["Pastor", "Jan Kowalski"]]
    assert poznan(
        '<div class="p-misc"><strong>ksiądz w parafii:</strong> ks. Test A, ks. Test B<br></div>'
    )[0] == [["Priest", "Test A"], ["Priest", "Test B"]]
    before = dict(
        checkedAt="1",
        urls=["https://a.example"],
        rows=[],
        units=[{"id": "d1"}],
        failures=[dict(see="d1", url="https://a.example")],
    )
    current = dict(
        before,
        checkedAt="2",
        rows=[
            [
                "d1",
                "r1",
                "Place",
                "Town",
                0,
                [["Pastor", "Test One"]],
                "2026-01-01",
                "detail",
            ]
        ],
        units=[dict(id="d1", attempted="2")],
        pageChecks={"r1": "2"},
        failures=[],
    )
    fresh = dict(
        before,
        checkedAt="3",
        urls=["https://b.example"],
        rows=[["d1", "r2", "Other", "Town", 0, [], "2026-01-02", "pl_a"]],
        units=[dict(id="d1")],
    )
    item = combine(fresh, before, current)
    assert (
        len(item["rows"]) == 2
        and item["urls"][item["rows"][1][4]] == "https://a.example"
    )
    assert (
        item["units"][0]["attempted"] == "2"
        and not item["failures"]
        and item["pageChecks"] == {"r1": "2"}
    )
    with tempfile.TemporaryDirectory() as t:
        root = Path(t)
        refresh.JOB = root
        running = set()
        visited = []
        peak = 0
        wait = threading.Barrier(6, timeout=10)
        lock = threading.Lock()

        def visit(item):
            nonlocal peak
            country, i = item
            with lock:
                assert country not in running
                running.add(country)
                peak = max(peak, len(running))
            if country < 6 and i == 0:
                wait.wait()
            time.sleep(0.005)
            with lock:
                visited.append(item)
                running.remove(country)
            return item

        items = [(c, i) for c in range(13) for i in range(3)]
        assert refresh.by_country(items, lambda r: r[0], visit) == items
        assert set(visited) == set(items) and len(visited) == len(items) and peak == 6
        assert json.loads((root / "workers.json").read_text())["active"] == []
        # Only captured files named by these markers may enter the checkpoint.
        source = root / "source"
        source.mkdir()
        target = root / "target"
        target.mkdir()
        marker = source / "d1.json"
        marker.write_text(
            json.dumps([{"see": "d1"}, {"see": "d1", "state": "no_site"}])
        )
        docs = source / "raw/enrich/world"
        docs.mkdir(parents=True)
        for k in ("d1", "d2"):
            (docs / (k + ".html")).write_text("test")
        with patch.dict(
            os.environ, BABEL_REFRESH_KEY="test", OPENROUTER_API_KEY="test"
        ):
            _, clean, stage = cycle.prepare(target)
            assert not {"BABEL_REFRESH_KEY", "OPENROUTER_API_KEY"} & set(clean)
        cycle.copy_capture(target, source, [marker])
        assert json.loads((stage / "prepared.json").read_text())[0][0]["see"] == "d1"
        assert (target / "raw/enrich/world/d1.html").exists()
        assert not (target / "raw/enrich/world/d2.html").exists()
    print(
        "Six distinct country workers, clean capture handoff, checkpoint merge and Polish profiles passed"
    )


if __name__ == "__main__":
    run()
