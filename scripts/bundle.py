"""Validate the evidence and package JSON for offline use, including file://."""
import json,csv,re,hashlib
from pathlib import Path
def read(name):return json.loads(Path(name+'.json').read_text())

def local_photos(records):
    # Publisher URLs stay in the research records. Only local asset paths ship.
    images = read("data/church-images")
    for record in records:
        source = record["image"]
        assert source in images, f"Import this image with scripts/church-images.cjs: {source}"
        item = images[source]
        asset = item["asset"]
        assert re.fullmatch(r"assets/church/[0-9a-f]{24}\.webp", asset), asset
        body = (Path("public") / asset).read_bytes()
        assert body[:4] == b"RIFF" and body[8:12] == b"WEBP", asset
        assert hashlib.sha256(body).hexdigest() == item["sha256"], asset
        record["image"] = asset

def build():
    db={k:read(k) for k in ('history','lexicon','witnesses')}
    for k in ('passages','analysis','editions','audit','folios','glosses','usage','series','evidence','books-ot','books-nt','collections','openings','psalm','book-dates','book-evidence','authors','interpretations','rites','mass-comparisons'):db[k]=read('data/'+k)
    for key in ('history-pairs','church-history','church-ordinations','church-atlas','church-photos','church-parishes','curia','east','prayers-devotion','prayers-liturgy','church-roles'):
        db[key]=read('data/'+key)
    for key in ('church-history','church-parishes','curia','east','prayers-devotion','prayers-liturgy','church-roles'):
        rows=db[key]
        if isinstance(rows,dict):
            rows=list(rows.values())
        for row in rows:
            for item in [row]+row.get('events',[]):
                assert item['sources'] and all(s['url'].startswith('https://') and s['title'] for s in item['sources']),key
                for field in item.values():
                    if isinstance(field,dict):
                        assert all(field[lang].strip() for lang in ('en','pt')),key
    local_photos(db['church-photos'].values())
    db['lineages'] = []
    for group in ('world','west','christian','asia'):
        db['lineages'].extend(read('data/lineages-'+group))
    nodes = {e['id']:e for e in db['lineages']}
    assert len(nodes) == len(db['lineages'])
    for k,e in nodes.items():
        assert re.fullmatch('[a-z0-9-]+', k) and isinstance(e['year'], int), k
        assert e['kind'] in ('root','branch','split','union','movement','witness'), k
        assert isinstance(e.get('setting',False),bool) and (not e.get('setting') or e['parent']), k
        assert all(isinstance(a,str) and a.strip() for a in e.get('aliases',[])), k
        assert e.get('rome') in ('context','full','separate',None), k
        assert all(e[field][lang].strip() for lang in ('en','pt') for field in ('before','after','today')), k
        previous = None
        for item in [e] + e.get('milestones', []):
            assert isinstance(item['year'], int) and (previous is None or item['year'] > previous), k
            previous = item['year']
            assert all(item[field][lang].strip() for lang in ('en','pt') for field in ('date','name','stage')), k
            assert item['sources'] and all(s['url'].startswith('https://') and s['title'].strip() for s in item['sources']), k
        for link in e.get('links', []):
            assert link['id'] in nodes and link['id'] != k and link['type'] in ('influence','contact','communion','split','union'), k
        seen = {k}
        while e['parent']:
            parent = e['parent']
            assert parent in nodes and parent not in seen and nodes[parent]['year'] <= e['year'], k
            seen.add(parent)
            e = nodes[parent]
    for i,(group,title,slug,parent) in enumerate(db['church-atlas']['rows']):
        assert 0<=group<len(db['church-atlas']['groups']) and title and slug
        assert parent is None or 0<=parent<i
    roster = read('data/church-roster')['people']
    units = {p[2] for p in roster.values() if p[2]}
    eastern = set()
    for church in db['east']:
        for unit, name, key in church.get('appointments', []):
            assert unit in church['sees'] and key in roster and name
            units.add(unit)
        for unit in church['sees']:
            assert unit in units and unit not in eastern, unit
            eastern.add(unit)
    for record in db['church-parishes']:
        assert record['see'] in ('sj', 'atl') or record['see'] in eastern
        assert all(person[0] and person[1] for person in record['staff'])
    local = db['church-ordinations']
    staff = {row[1] for p in db['church-parishes'] if p['see']=='sj' for row in p['staff']}
    assert local['dates'].keys() <= staff and all(re.fullmatch(r'\d{4}-\d{2}-\d{2}', d) for d in local['dates'].values())
    assert all(set(o['names']) <= staff and o['url'].startswith("https://") for o in local['offices'])
    for key in ('homily','mass-order','mass-history','mass-texts','services-modern','services-historical'):
        db[key]=read('data/'+key)
        fields=('title','role','text','reply') if key=='mass-order' else ('date','title','text')
        for row in db[key]:
            assert all(row[field][lang].strip() for lang in ('en','pt') for field in fields)
            assert row['sources'] and all(s['url'].startswith('https://') and s['title'] for s in row['sources'])
    histories = {r['id']: r['events'] for k in ('prayers-devotion','prayers-liturgy') for r in db[k]}
    histories.update(origins=db['history'], preaching=db['homily'])
    assert histories.keys()==db['history-pairs'].keys()
    for key, rows in histories.items():
        pairs = db['history-pairs'][key]
        ids = {r['id'] for r in rows}
        assert len(rows)==len(ids) and ids=={i for e in pairs for i in e['references']}, key
        for e in pairs:
            assert e['references'] and e['kind'] in ('change','records','parallel')
            assert all(e[k][l].strip() for k in ('beforeLead','afterLead','title') for l in ('en','pt'))
            assert all(len(e['references'])>1 or e[k] for k in ('beforeDate','afterDate'))
    events = db['church-history']
    assert len({e['id'] for e in events}) == len(events)
    for e in events:
        assert e['topic'] in ('bishops', 'east', 'pope', 'missions', 'participation')
        for side in ('before', 'after'):
            assert all(e[side+field][lang].strip() for lang in ('en','pt') for field in ('Date','Lead',''))
    assert len({r['step'] for r in db['rites']}) == len(db['rites'])
    for r in db['rites']:
        assert r['sources'] and r['lines'] and 1<=r['part']<=4
        for role,words in r['lines']+r['before']:
            assert role in ('Priest','People','Reader','Deacon','All','Server','Communicant','Minister') and all(0<len(part.strip())<=360 for part in words.splitlines())
        assert all(w.endswith(('.', '?', '!')) or (r['step']==37 and w.endswith(':')) for _,w in r['lines']), r['step']
    for r in db['mass-comparisons']:
        assert all(r[k]['words'] and r[k]['url'].startswith('https://') for k in ('before','after'))
    books = set(db['books-ot']) | set(db['books-nt'])
    assert db['authors'].keys()==books
    for k,item in db['authors'].items():
        assert all(item[field][lang].strip() for field in ('name','tradition','text','assessment') for lang in ('en','pt')), k
        assert item['sources'] and all(s['url'].startswith('https://') and s['title'] for s in item['sources']), k
    evidence = db['book-evidence']
    mapped = [k for volume in evidence['volumes'].values() for k in volume['folios']]
    assert len(mapped)==len(books) and set(mapped)==books==db['book-dates'].keys()
    for volume in evidence['volumes'].values():
        assert volume['url'].startswith('https://searcharchives.bl.uk/') and volume['title']
        assert all(re.fullmatch(r'\d+[rv](–\d+[rv])?',leaf) for leaf in volume['folios'].values())
    for k,item in db['book-dates'].items():
        a,b = item['range']
        assert (40 <= a < b <= 120 if k in db['books-nt'] else -800 <= a < b <= 100), k
    for event in evidence['events']:
        assert event['books'] and set(event['books'])<=books
        assert 1<=len(event['range'])<=2 and sorted(event['range'])==event['range']
    for entry in [*db['book-dates'].values(), *evidence['events']]:
        assert all(entry[lang] for lang in ['en','pt'])
        assert entry['sources'] and all(s['url'].startswith('https://') and s['title'] for s in entry['sources'])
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

def personnel():
    import datetime
    roster,cardinals,changes=[read("data/church-"+k) for k in ("roster","cardinals","changes")]
    assert len({c["url"] for c in cardinals})==len(cardinals)
    assert all(c["image"].startswith("https://press.vatican.va/") for c in cardinals)
    assert sorted(row[-1] for row in roster["people"].values() if row[-1] is not None)==list(range(len(cardinals)))
    for k,events in roster["events"].items():
        assert k in roster["people"]
        for date,action,office,page in events:
            d=datetime.date.fromisoformat(date+"-01" if len(date)==7 else date)
            assert page=="b"+str(d.year)+("" if d.month==1 else chr(96+d.month)) and action
    for r in changes:
        datetime.date.fromisoformat(r['date'])
        assert r["person"] and r["url"].startswith("https://") and r["note"]["en"] and r["note"]["pt"]
    local_photos(cardinals)
    content=dict(**roster,cardinals=cardinals,changes=changes)
    return 'window.PERSONNEL='+json.dumps(content,ensure_ascii=False,separators=(',',':'))+';\n'

if __name__=='__main__':
    import sys
    for name, value in (("library", build()), ("personnel", personnel())):
        path = Path("public") / (name + ".js")
        if "--check" in sys.argv:
            assert path.read_text() == value, f"Rebuild {path} with python3 scripts/bundle.py"
        else:
            path.write_text(value)
