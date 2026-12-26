"""Extract public office facts from Catholic-Hierarchy directory snapshots.
Run with .venv/bin/python scripts/roster.py raw/globe. See docs/CHURCH.md.
"""
import json, re, sys, unicodedata, collections
from pathlib import Path
from bs4 import BeautifulSoup
root=Path(__file__).resolve().parents[1]

def read(k):return json.loads((root/'data'/('church-'+k+'.json')).read_text())
def write(k,d):(root/'data'/('church-'+k+'.json')).write_text(json.dumps(d,ensure_ascii=False,separators=(',',':'))+'\n')
def fold(s):
    return ''.join(c for c in unicodedata.normalize("NFD",s.lower()) if c.isalnum())
def plain(s):return ' '.join(s.split())
regions=[
 'France|Italy|Spain|Great Britain|Austria|Belgium|Netherlands|Switzerland|Greece|Germany|Portugal|Albania|Belarus|Bosnia and Herzegovina|Bulgaria|Croatia|Czechia|Denmark|Estonia|Finland|Hungary|Iceland|Ireland|Kosovo|Latvia|Liechtenstein|Lithuania|Malta|Moldova|Montenegro|North Macedonia|Norway|Poland|Romania|Russian Federation|Serbia|Slovakia|Slovenia|Sweden|Ukraine|Monaco|Luxembourg|Gibraltar',
 'USA|Canada|México|Antilles|Costa Rica|Cuba|Dominican Republic|El Salvador|Guatemala|Haïti|Honduras|Nicaragua|Panama|Puerto Rico',
 'Brazil|Argentina|Bolivia|Chile|Colombia|Ecuador|Paraguay|Peru|Uruguay|Venezuela',
 'Nigeria|Algeria|Angola|Benin|Botswana|Burkina Faso|Burundi|Cameroon|Cape Verde|Central African Republic|Chad|Congo|Congo (Dem. Rep.)|Côte d’Ivoire|Egypt|Equatorial Guinea|Eritrea|Ethiopia|Gabon|Gambia|Ghana|Guinea|Guinea-Bissau|Kenya|Lesotho|Liberia|Libya|Madagascar|Malawi|Mali|Mauritania|Mauritius|Morocco|Mozambique|Namibia|Niger|Rwanda|Senegal|Sierra Leone|South Africa|South Sudan|Sudan|Tanzania|Togo|Tunisia|Uganda|Zambia|Zimbabwe|eSwatini|Djibouti|Comores|Seychelles|São Tomé e Príncipe',
 'India|Armenia|Azerbaijan|Bahrain|Bangladesh|Cambodia|China|Indonesia|Iran|Iraq|Israel|Japan|Jordan|Kazakhstan|Korea (North)|Korea (South)|Laos|Lebanon|Malaysia|Mongolia|Myanmar|Nepal|Pakistan|Palestine|Philippines|Sri Lanka|Syria|Taiwan|Thailand|Timor-Leste|Turkey|United Arab Emirates|Viet Nam|Brunei|Singapore|Afghanistan|Turkmenistan|Kyrgyzstan|Tadjikistan|Uzbekistan|Cyprus|Kuwait',
 'Australia|New Zealand|Pacific (Oceania)|Papua New Guinea|Solomon Islands']
area={c:i for i,row in enumerate(regions) for c in row.split('|')}
def location(tag,unit):
    if tag:return plain(tag.text)
    if unit.startswith('Sovereign Military'):return ''
    aliases={'United States of America, Military':'USA','Korea, Military':'Korea (South)','Panamá':'Panama','Santiago de Cabo Verde':'Cape Verde','Hyderabad in Pakistan':'Pakistan','Saint-Louis du Sénégal':'Senegal','Mississauga (Syro-Malabar)':'Canada','Holy Family of London (Ukrainian)':'Great Britain','Cartagena (en España)':'Spain','Saint Vladimir-Le-Grand de Paris (Ukrainian)':'France','Tripoli del Libano {Tarabulus} (Maronite)':'Lebanon'}
    if unit in aliases:return aliases[unit]
    return next((c for c in area if unit==c or unit.endswith(' '+c) or unit.startswith((c+', Military',c+' ('))),'')
def parse(src):
    index={}
    pages={}
    for f in sorted(src.glob('ll?*')):
        t=f.read_bytes().decode('cp1252')
        pages[f.name]=re.search('Data: ([^<]+)',t)[1]
        for line in t.splitlines():
            if not line.startswith('<li><a href="b'):continue
            row=BeautifulSoup(line,'lxml').li
            if not row.a.find('b') or row.a.text.startswith('['):continue
            key=row.a['href'].split('.')[0]
            role=plain(row.text[len(row.a.text):].strip(', '))
            if not role:continue
            role=re.sub(r'^([^,]*\.[^,]*, )+','',role)
            name=plain(re.sub(r'^(Major Archbishop|Archbishop|Bishop|Father|Monsignor|Pope|Patriarch|Abbot|Sister|Mister|Miss) ','',row.a.text).replace(' Cardinal ',' '))
            d=row.select_one('a[href^="/diocese/"]')
            unit=plain(d.text) if d else ''
            see=d['href'].split('/')[-1].split('.')[0] if d else ''
            country=location(row.select_one('a[href^="/country/"]'),unit)
            if country and country not in area: raise ValueError(country)
            index[key]=[name,role,see,unit,country,area.get(country,6),int('Emerit' in role),f.name,int(' Cardinal ' in row.a.text)]
    assert len(index)>5600
    return pages,index

def events(index, src):
    counts=collections.Counter()
    events={}
    for f in sorted(src.glob('b20*')):
        when=None
        for line in f.read_bytes().decode('cp1252').splitlines():
            if not line.startswith('<tr><td'):continue
            day=re.search(r'href="bay(\d\d)(\d\d).html"',line)
            if day:when=f.name[1:5]+'-'+day[1]+'-'+day[2]
            if '/bishop/' not in line or not when:continue
            tr=BeautifulSoup(line,'lxml').tr
            who=tr.select_one('a[href^="/bishop/"]')
            if not who:continue
            k=who['href'].split('/')[-1].split('.')[0]
            if k not in index:continue
            cells=tr.find_all('td')
            j=cells.index(who.parent)
            action=cells[j-1].text.strip()
            counts[action]+=1
            if action not in ('Appointed','Succeeded','Resigned','Installed','Elevated to Cardinal','Created Cardinal','Ordained Bishop','Confirmed','Elected','Retired'):continue
            office=' · '.join(plain(x.text) for x in cells[j+1:j+2] if x.text.strip() and x.text.strip() not in ('Bishop','Archbishop'))
            events.setdefault(k,[]).append([when[:7] if when.endswith('-00') else when,action,office,f.name])
    print(counts.most_common(24))
    return events
def join_cardinals(index):
    cardinals=read('cardinals')
    mapping=read('identity')
    assert set(mapping)=={k for k,r in index.items() if r[-1]}
    assert set(mapping.values())=={c['name'] for c in cardinals}
    for k,row in index.items():
        row[-1]=next((i for i,c in enumerate(cardinals) if c['name']==mapping.get(k)),None)
    return index

if __name__=='__main__':
    src=Path(sys.argv[1])
    pages,index=parse(src)
    print(len(index),sum(1 for v in index.values() if v[5]<6))
    log=events(index, src)
    print(len(log),sum(map(len,log.values())))
    write('roster',dict(pages=pages,people=join_cardinals(index),events=log))
