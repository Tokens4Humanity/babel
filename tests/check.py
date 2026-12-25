"""Offline regression checks for the shipped sample and known failure cases."""
from pathlib import Path
import json
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
from bundle import build,personnel
assert Path("public/personnel.js").read_text()==personnel()

assert Path("public/library.js").read_text() == build(), "Rebuild library.js with scripts/bundle.py"
db = json.loads(build()[len("window.BABEL="):-2])
rows = {p["id"]: p for p in db["passages"]}
series = db["series"]
group = {ed:k for k,s in series.items() for ed in s["editions"]}
verse_only = {ed for s in series.values() for ed in s.get("verseOnly", [])}
single_verse = {ed for s in series.values() if s.get("verseOnly") for ed in s["editions"]}
assert len(rows) == 20 and len(db["witnesses"]) == 3
assert {r["concept"] for r in rows.values()} == set(db["audit"]) == set(db["lexicon"])
assert "animam meam" in rows["Ps16.10"]["verses"]["VulgClementine"]
assert "Notas mihi" in rows["Ps16.10"]["context"]["Wycliffe"][1] or "Thou hast" in rows["Ps16.10"]["context"]["Wycliffe"][1]
assert rows["Ro6.23"]["verses"]["Wycliffe"].startswith("For the wagis")
assert all(not rows[k]["verses"]["Tyndale"] for k in ("Ps16.10","Ga2.16"))
for key,p in rows.items():
    if p["source"] == "SBLGNT":
        assert sum(t[1] == p["lemma"] for t in p["tokens"]) == (2 if key in {"Ga2.16","Ac2.34","Jn1.1"} else 1)
    assert all(p["verses"][ed] and p["terms"][ed] for ed in ("PorAlmeida1911","PorBLivre","PorNVA"))
    results = db["analysis"][key]
    assert set(p["prints"]) == verse_only
    assert p["prints"]["PorAlmeida"]["year"] == (1819 if key.startswith("Ps") else 1681)
    assert p["prints"]["PorFigueiredo"]["year"] == 1828
    for ed in p["prints"]:
        assert p["prints"][ed]["url"].startswith("https://")
    for matrix in results["verse"].values():
        assert set(matrix) == {ed for ed in single_verse if p["verses"][ed]}
        for a,row in matrix.items():
            assert row[a] < .0001 and set(row)=={ed for ed in matrix if group[a]==group[ed]}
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
assert sum(sum(bool(p["verses"][ed]) for ed in group) for p in rows.values())==len(json.loads(Path("research/review/key.json").read_text()))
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
from openings import openings
records = {**db["books-ot"], **db["books-nt"]}
assert len(records)==73 and records.keys()==db["openings"].keys()
assert openings() == db["openings"]
groups = db["collections"]
mapped = {}
for k, n in {"torah":5, "tanakh":24, "protestant":66, "catholic":73}.items():
    items = [b for g in groups["sets"][k]["groups"] for b in g["books"]]
    assert len(items)==len(set(items))==n
    flattened = [part for b in items for part in groups["joined"].get(b,{"parts":[b]})["parts"]]
    assert len(flattened) == len(set(flattened))
    mapped[k] = set(flattened)
assert mapped["torah"] < mapped["tanakh"] < mapped["protestant"] < mapped["catholic"] == set(records)
assert mapped["tanakh"] == mapped["protestant"] - set(db["books-nt"])
assert len(mapped["tanakh"]) == 39
for k,record in records.items():
    assert record["url"].startswith("https://") and all(record["about"][lang] for lang in ["en","pt"])
    assert len(db["openings"][k]) >= 3
    assert all(text and not set(text).intersection("<>|") for text in db["openings"][k].values())
for record in db["evidence"].values():
    assert all(record["text"][lang] for lang in ["en","pt"])
    assert record["sources"] and all(r["url"].startswith("https://") for r in record["sources"])
for lang, page in db["psalm"]["pages"].items():
    assert (Path("public") / page["image"]).is_file()
    for line in db["psalm"]["lines"]:
        x,y,w,h = page["frames"][line["verse"]]
        l,t,a,b = line[lang]["box"]
        assert 0<=x<=l<l+a<=x+w<=page["size"][0]
        assert 0<=y<=t<t+b<=y+h<=page["size"][1]
evidence = db['book-evidence']
for k in records:
    events = [ev for ev in evidence['events'] if k in ev['books']]
    assert any(ev['kind'] in ('decree','list') for ev in events)
    assert (k in mapped['protestant']) == any(ev['range']==[1646] and ev['label']['en']=='Reformed confession' for ev in events)
    assert (k in db['books-nt']) == any(ev['range']==[350] for ev in events)
    assert not any(y==0 for y in db["book-dates"][k]["range"])
assert db['book-dates']['dan']['range']==[-167,-164]
assert any(ev['range']==[-230,-160] and ev['kind']=='carbon' and ev['books']==['dan'] for ev in evidence['events'])
from connections import pack, compact
references, readings = pack()
assert Path("public/reference-data.js").read_text()=="window.referenceData="+compact(references)+";\n"
for ed, verses in readings.items():
    assert Path("public/reader-"+ed+".js").read_text()=="window.reader"+ed+"="+compact(verses)+";\n"
assert max(references["lengths"]) == 176
assert references["lengths"][references["bookStart"][references["order"].index("ps")]+118] == 176
# Recompute the directed totals, range-aware one-way count and display invariants.
import base64,struct,zipfile
from collections import defaultdict
records = list(struct.iter_unpack("<HHHh",base64.b64decode(references["packed"])))
assert len(records)==314921 and len(references["reverse"])==29878
assert len({tuple(sorted(((a,a),(b,c)))) for a,b,c,_ in records})==len(records)
assert all(records[i][1]==records[i][2] for i in references["reverse"])
assert all(i in references["reverse"] for i in references["citations"])
assert sum(references["reverse"][i]>records[i][3] for i in references["citations"])==20
def coord(s):
    k,c,v=s.split(".")
    return references["starts"][references["bookStart"][references["order"].index(k)]+int(c)-1]+int(v)-1
for i,entry in references["citations"].items():
    assert records[i][0]==coord(entry["citing"]) and records[i][1]==coord(entry["source"])
x=coord("matt.4.4")
y=coord("deut.8.3")
assert (x,y,y,399) in records and (y,x,x,73) not in records
with zipfile.ZipFile("research/connections/openbible.zip") as archive:
    lines=archive.read("cross_references.txt").decode().splitlines()[1:]
links=defaultdict(list)
for line in lines:
    a,b,_=line.lower().split("\t")
    endpoints=b.split("-")
    links[coord(a)].append((coord(endpoints[0]),coord(endpoints[-1])))
boundary=coord("matt.1.1")
single=[(x,y) for x,ends in links.items() if x<boundary for y,z in ends if y==z and y>=boundary]
assert len(single)==31116
assert sum((x,x) in links[y] for x,y in single)==4021
assert sum(not any(a<=x<=b for a,b in links[y]) for x,y in single)==25280


assert len(db["authors"])==73
assert len(db["mass-order"])==52
assert {row['part'] for row in db["mass-order"]}=={1,2,3,4}
assert len(db["interpretations"]["cases"])==5
assert len(references["ratings"])==51
for i,r in references["ratings"].items():
    a,b,end,_=records[i]
    assert b==end and {a,b}=={coord(r['a']),coord(r['b'])}
    assert r['level'] in 'ABCDE' and r['url'].startswith("https://")
    assert r['en'] and r['pt']
    if r['level']=='A':
        assert i in references['citations']
assert json.loads(Path("public/verse-index.js").read_text().split("=",1)[1][:-2])=={
    k:references[k] for k in ("order","starts","chapters","bookStart","lengths")}

print("Offline checks passed")
