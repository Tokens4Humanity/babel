"""Validate the evidence and package JSON for offline use, including file://."""
import json,csv,re
from pathlib import Path
def read(name):return json.loads(Path(name+'.json').read_text())
def build():
    db={k:read(k) for k in ('history','lexicon','witnesses')}
    for k in ('passages','analysis','editions','audit','folios','glosses','usage'):db[k]=read('data/'+k)
    historical = read("data/portuguese")
    for p in db["passages"]:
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
