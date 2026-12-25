"""Offline regression checks for the shipped sample and known failure cases."""
from pathlib import Path
import json
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from bundle import build

assert Path("public/library.js").read_text() == build(), "Rebuild library.js with scripts/bundle.py"
db = json.loads(build()[len("window.BABEL="):-2])
rows = {p["id"]: p for p in db["passages"]}
portuguese = {"PorAlmeida1911", "PorBLivre", "PorNVA"}
assert len(rows) == 11 and len(db["witnesses"]) == 3
assert {r["concept"] for r in rows.values()} == set(db["audit"]) == set(db["lexicon"])
assert "animam meam" in rows["Ps16.10"]["verses"]["VulgClementine"]
assert "Notas mihi" in rows["Ps16.10"]["context"]["Wycliffe"][1] or "Thou hast" in rows["Ps16.10"]["context"]["Wycliffe"][1]
assert rows["Ro6.23"]["verses"]["Wycliffe"].startswith("For the wagis")
assert all(not rows[k]["verses"]["Tyndale"] for k in ("Ps16.10","Ga2.16"))
for key,p in rows.items():
    if p["source"] == "SBLGNT":
        assert sum(t[1] == p["lemma"] for t in p["tokens"]) == (2 if key == "Ga2.16" else 1)
    assert all(p["verses"][ed] and p["terms"][ed] for ed in portuguese)
    results = db["analysis"][key]
    assert set(results["candidates"]) == {e for e,v in p["verses"].items() if v and e != "source"}
    for kind in ("control","distances"):
        matrix = results[kind]
        assert set(matrix) == set(p["context"])
        for a,row in matrix.items():
            assert row[a] < .0001
            assert all(0 <= d <= 2 and matrix[b][a] == d for b,d in row.items())
    assert all(v in Path("data/inputs.json").read_text() for v in ("tokenizer.json","e5.onnx"))
for item in db["witnesses"]:
    assert item["early"].replace(" ","").upper().replace("Σ","Ϲ") == item["continuous"]
assert [rows[k]["terms"]["PorAlmeida1911"] for k in ("Mt5.22","Ac2.27","Ps16.10")] == ["inferno"]*3
assert "salario do peccado" in rows["Ro6.23"]["verses"]["PorAlmeida1911"]
assert rows["Ps16.10"]["context"]["PorAlmeida1911"][1].startswith("Far-me-has")

assert set(db["folios"]) == {w["id"] for w in db["witnesses"]}
for page in db["folios"].values():
    assert (Path("public") / page["image"]).is_file()
    assert page["focus"] in {r["verse"] for r in page["regions"]}
    for r in page["regions"]:
        x,y,w,h = r["box"]
        assert 0 <= x < x+w <= page["width"] and 0 <= y < y+h <= page["height"]
        assert all(r[key] for key in ("en","pt","la","grc"))

print("Offline checks passed")
