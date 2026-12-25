"""Rebuild the research sample using named coordinates, never array positions."""
import json,re,zipfile
from almeida import extract_almeida
from pathlib import Path
from collections import defaultdict
def save(path,data):
    Path(path).write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
books={'Mt':('Matthew','Mateus','MAT'),'Ac':('Acts','Atos','ACT'),'Ps':('Psalms','Salmos','PSA'),'Ro':('Romans','Romanos','ROM'),'Ga':('Galatians','Gálatas','GAL'),'Jn':('John','João','JHN')}
selection=[
 ('hell','Mt5.22','γέεννα','Gehenna','G1067'),('hell','Ac2.27','ᾅδης','Hades','G86'),('hell','Ps16.10','שְׁאוֹל','Sheol','H7585'),
 ('metanoia','Mt3.2','μετανοέω','Metanoeō','G3340'),('metanoia','Mt3.8','μετάνοια','Metanoia','G3341'),
 ('pistis','Ro3.22','πίστις','Pistis','G4102'),('pistis','Ga2.16','πίστις','Pistis','G4102'),
 ('hamartia','Jn1.29','ἁμαρτία','Hamartia','G266'),('hamartia','Ro6.23','ἁμαρτία','Hamartia','G266'),
 ('ekklesia','Mt16.18','ἐκκλησία','Ekklēsia','G1577'),('ekklesia','Ac19.32','ἐκκλησία','Ekklēsia','G1577'),
 ('god','Ps110.1','יהוה','YHWH','H3068'),('god','Ps110.5','אֲדֹנָי','Adonai','H136'),
 ('god','Ac2.34','κύριος','Kyrios','G2962'),
 ('god','Ps82.1','אֱלֹהִים','Elohim','H430'),('god','Jn1.1','θεός','Theos','G2316'),
 ('christ','Ps2.2','מָשִׁיחַ','Mashiach','H4899'),('christ','Ac4.26','Χριστός','Christos','G5547'),
 ('christ','Jn1.41','Μεσσίας','Messias','G3323'),('christ','Ro1.1','Χριστός','Christos','G5547')]
series=json.load(open("data/series.json"))
editions=['WLC','VulgClementine'] + [ed for group in series.values() for ed in group['editions']
                                   if ed not in group.get('verseOnly',[])]
corpus={'PorAlmeida1911':extract_almeida('raw/PorAlmeida1911.zip')}
for ed in editions:
    if ed in ('RV','WEB','PorAlmeida1911'): continue
    a=json.load(open(f'raw/{ed}.json'))
    corpus[ed]={(b['name'],c['chapter'],v['verse']):v['text'].strip() for b in a['books'] if b['name'] in [k[0] for k in books.values()] for c in b['chapters'] for v in c['verses']}

greek=defaultdict(list)
for code,(book,_,usfm) in books.items():
    for ed in ('WEB','RV'):
        web=zipfile.ZipFile(f'raw/{ed.lower()}.zip')
        text=web.read(next(x for x in web.namelist() if x.endswith(f'-{usfm}eng-{ed.lower()}.usfm'))).decode()
        for c,chapter in enumerate(re.split(r'\\c \d+\s',text)[1:],1):
            for v,verse in re.findall(r'\\v (\d+) (.*?)(?=\\v |\Z)',chapter,re.S):
                verse=re.sub(r'\\([fx]) .*?\\\1\*','',verse,flags=re.S)
                verse=verse.replace(r'\+w',r'\w')
                verse=re.sub(r'\\w ([^|]+)\|.*?\\w\*',r'\1',verse)
                verse=re.sub(r'\\\w+\*?','',verse)
                corpus.setdefault(ed,{})[book,c,int(v)]=' '.join(verse.split())
    if code!='Ps':
        for line in next(Path('raw').glob(f'*-{code}.txt')).read_text().splitlines():
            k,pos,morph,raw,word,norm,lemma=line.split()
            greek[book,int(k[2:4]),int(k[4:])].append([re.sub('[⸀⸂⸃]', '', raw),lemma,morph])
# Selected Psalms with different numbering in the Latin tradition.
latin_psalms = {16:15,82:81,110:109}
latin_editions = ('VulgClementine','Wycliffe','DRC')
def get(ed,book,c,v):
    if ed=='Tyndale' and book=='Psalms':return ''
    if book=='Psalms' and ed in latin_editions: c=latin_psalms.get(c,c)
    value=corpus[ed].get((book,c,v),'')
    if ed=='Wycliffe' and book=='Romans' and c==6:
        if v==23: return 'For the wagis'+corpus[ed][book,c,22].split('For the wagis')[1]
        if v==22: return value.split('For the wagis')[0].strip()
    if book=='Psalms' and c==15 and ed in ('VulgClementine','Wycliffe'):
        if v==10: return value.split('.')[0]+'.'
        if v==11: return corpus[ed][book,c,10].split('. ',1)[1]
    return value
historical=json.load(open("data/transcriptions.json"))
rows=[]
for concept,key,lemma,roman,strong in selection:
    book,pt,_=books[key[:2]]
    c,v=map(int,key[2:].split('.'))
    tokens=greek[book,c,v]
    src=' '.join(t[0] for t in tokens) if tokens else get('WLC',book,c,v)
    row=dict(id=key,concept=concept,ref=dict(en=f"{'Psalm' if book=='Psalms' else book} {c}:{v}",pt=f'{pt} {c}:{v}'),lemma=lemma,roman=roman,strong=strong,source='SBLGNT' if tokens else 'WLC',tokens=tokens,verses={'source':src})
    for ed in editions[1:]:
        row['verses'][ed]=get(ed,book,c,v)
    row['context']={ed:[get(ed,book,c,v-1),get(ed,book,c,v+1)] for ed in editions[2:] if row['verses'][ed]}
    for ed, records in historical.items():
        row['verses'][ed] = records[key]['text']
    if book=='Psalms' and c in latin_psalms:
        row['references'] = {ed:f'{latin_psalms[c]}:{v}' for ed in latin_editions}
    for ed, records in historical.items():
        if 'ref' in records[key]:
            row.setdefault('references', {})[ed] = records[key]['ref']
    if concept == 'god':
        # The first Lord, the subject in Ps 82, and the object of "with" in John.
        row['occurrences'] = {ed:[1] for ed,text in row['verses'].items() if text}
    if key == 'Ga2.16':
        # The middle "fé em" in NVA renders the Greek verb, outside the two nouns.
        row['occurrences'] = {'PorNVA':[1,3]}
    rows.append(row)
    print(key,'\n'+'\n'.join(f'{ed} {val}' for ed,val in row['verses'].items()))
save('data/passages.json',rows)
