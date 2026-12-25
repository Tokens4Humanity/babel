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
assert len(rows) == 20 and len(db["witnesses"]) == 3
assert {r["concept"] for r in rows.values()} == set(db["audit"]) == set(db["lexicon"])
assert "animam meam" in rows["Ps16.10"]["verses"]["VulgClementine"]
assert "Notas mihi" in rows["Ps16.10"]["context"]["Wycliffe"][1] or "Thou hast" in rows["Ps16.10"]["context"]["Wycliffe"][1]
assert rows["Ro6.23"]["verses"]["Wycliffe"].startswith("For the wagis")
assert all(not rows[k]["verses"]["Tyndale"] for k in ("Ps16.10","Ga2.16"))
for key,p in rows.items():
    if p["source"] == "SBLGNT":
        assert sum(t[1] == p["lemma"] for t in p["tokens"]) == (2 if key in {"Ga2.16","Ac2.34","Jn1.1"} else 1)
    assert all(p["verses"][ed] and p["terms"][ed] for ed in portuguese)
    results = db["analysis"][key]
    assert set(p["prints"]) == {"PorAlmeida", "PorFigueiredo"}
    assert p["prints"]["PorAlmeida"]["year"] == (1819 if key.startswith("Ps") else 1681)
    assert p["prints"]["PorFigueiredo"]["year"] == 1828
    for ed in p["prints"]:
        assert p["prints"][ed]["url"].startswith("https://archive.org/details/")
    for matrix in results["verse"].values():
        assert set(matrix) == portuguese.union(p["prints"])
        for a,row in matrix.items():
            assert row[a] < .0001 and set(row)==set(matrix)
            assert all(0 <= d <= 2 and matrix[b][a] == d for b,d in row.items())
    assert set(results["candidates"]) == {e for e,v in p["verses"].items() if v and e != "source"}
    for kind in ("control","distances"):
        matrix = results[kind]
        assert set(matrix) == set(p["context"])
        for a,row in matrix.items():
            assert row[a] < .0001
            assert all(0 <= d <= 2 and matrix[b][a] == d for b,d in row.items())
    assert all(v in Path("data/inputs.json").read_text() for v in ("tokenizer.json","e5.onnx"))
assert list(db['audit'])[-2:]==['god','christ']
assert rows["Ps110.1"]["references"]["VulgClementine"]=="109:1"
assert rows["Ps82.1"]["references"]["PorFigueiredo"]=="81:1"
assert rows["Jn1.41"]["references"]["PorAlmeida"]=="1:42"
assert rows["Ps110.5"]["terms"]["source"]=="אֲדֹנָ֥י"
assert rows["Ps110.5"]["strong"]=="H136"
assert rows["Ps110.5"]["references"]["Wycliffe"]=="109:5"
assert rows["Ps110.1"]["terms"]["WEB"] == "Yahweh"
assert rows["Ac2.34"]["terms"]["WEB"] == "Lord"
assert rows["Ps2.2"]["terms"]["KJV"] == "anointed"
assert rows["Ac4.26"]["terms"]["KJV"] == "Christ"
assert rows["Ps2.2"]["terms"]["PorNVA"] == "Messias"
assert rows["Ac4.26"]["terms"]["PorNVA"] == "Ungido"
assert all(not p["verses"]["Tyndale"] for p in rows.values() if p["source"]=="WLC")
assert all(p["occurrences"]["source"]==[1] for p in rows.values() if p["concept"]=="god")
assert sum(len(p["context"])+len(p["prints"]) for p in rows.values())==254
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

for p in rows.values():
    for ed in ("Geneva1599","KJV","WEB","Wycliffe","Tyndale","ASV","DRC","RV"):
        term = p["terms"][ed]
        assert not term or db["glosses"][term]
    for info in p["prints"].values():
        if info.get("detail"):
            name = p["id"].lower().replace(".", "-")
            assert Path(f"public/assets/almeida-1681-{name}.jpg").is_file()
for topic,group in db["usage"].items():
    for example in group["examples"]:
        assert example["term"] in example["quote"]
        if "passage" in example:
            p = rows[example["passage"]]
            assert p["concept"] == topic and example["quote"] in p["verses"][example.get("edition","source")]
        else:
            assert example["url"].startswith("https://")
print("Offline checks passed")
