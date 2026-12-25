"""Validate the evidence and package JSON for offline use, including file://."""
import json,csv,re
from pathlib import Path
def read(name):return json.loads(Path(name+'.json').read_text())
def build():
    db={k:read(k) for k in ('history','lexicon','witnesses')}
    for k in ('passages','analysis','editions','audit','folios','glosses','usage','series','evidence','books-ot','books-nt','collections','openings','psalm'):db[k]=read('data/'+k)
    registered=set()
    for lang, group in db["series"].items():
        ids=set(group["editions"])
        assert len(ids)==len(group["editions"]) and not registered.intersection(ids),lang
        assert ids <= set(db["editions"]) and set(group.get("openings",[])) <= ids,lang
        assert len(set(group["columns"]))==len(group["columns"]) in (3,4),lang
        assert set(group["columns"])<=ids and set(group.get("verseOnly",[]))<=ids,lang
        for pair in [group["pair"],*group.get("pairs",{}).values()]:
            assert len(pair)==len(set(pair))==2 and set(pair)<=ids,lang
        for topic in db["audit"].values():
            assert lang in topic and all(k in topic[lang] for k in ("axis","positive","en","pt")),lang
        registered.update(ids)
    historical = read("data/transcriptions")
    for p in db["passages"]:
        assert set(p["verses"])==registered | {"VulgClementine","source"}, p["id"]
        p["prints"] = {}
        for ed, records in historical.items():
            record = records[p["id"]]
            assert p["verses"][ed] == record["text"]
            p["prints"][ed] = {k:v for k,v in record.items() if k != "text"}
    aligned={x.pop('id'):x for x in csv.DictReader(open('data/alignments.tsv'),delimiter='\t')}
    total=hits=0
    for p in db['passages']:
        terms=p['terms']=aligned[p['id']]
        a=db['analysis'][p['id']]
        assert set(terms)==set(p['verses'])
        for ed,term in terms.items():
            text=p['verses'][ed]
            assert bool(term)==bool(text) and '\\' not in text
            if not term: continue
            assert all(t in text for t in term.split('|')),(p['id'],ed,term)
            if ed=='source':continue
            hits+=a['candidates'][ed][0]['word'] in term.replace('|',' ').split()
            total+=1
        for ed,values in a['distances'].items():
            assert values[ed]<0.0001
            assert all(0<=v<=2 and v==a['distances'][b][ed] for b,v in values.items())
    db['test']={'hits':hits,'total':total}
    print('Top candidate matches',hits,'of',total)
    for x in [*db['history'],*db['lexicon'].values(),*db['witnesses']]:
        assert x['en'] and x['pt'] if 'en' in x else x['title']['en'] and x['title']['pt']
        assert all(s['url'].startswith('http') and s['title'] for s in x['sources'])
    return 'window.BABEL='+json.dumps(db,ensure_ascii=False,separators=(',',':'))+';\n'
if __name__=='__main__':Path('public/library.js').write_text(build())
