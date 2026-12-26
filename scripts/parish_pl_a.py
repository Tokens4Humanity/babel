#!/usr/bin/env python3
"""Collect public Polish parish directory evidence for Babel see IDs."""
from __future__ import annotations
import json, re, time, urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path
from urllib.parse import urljoin
from bs4 import BeautifulSoup

ROOT=Path(__file__).resolve().parents[1]
CACHE=ROOT/'raw/enrich/pl_a/cache'
OUT=ROOT/'raw/enrich/pl_a/results.jsonl'
TODAY=date.today().isoformat()
EXCLUDE={'dpozn','delbl','delkp','dkosz','dlodz','dlubl','dtarn','dwarm','dwloc','dwroc','dzalu'}
TARGET={'dgdan','dwars','dkrak','dbial','dkato','ddroh','dploc','dswid','dlegn'}
PATTERNS={
 'dbial':r'/parafie/info/', 'dploc':r'/kontakt/parafie/[^/]+$',
 'dgdan':r'/parafie/\d+', 'dkato':r'/o-diecezji/parafie/\d+',
 'dswid':r'/parafie/[^/]+,[a-f0-9-]+', 'dlegn':r'/parafie/[^/]+,[a-f0-9-]+',
 'dpelp':r'/parafie/parafia-', 'ddroh':r'/parafie/[^/]+', 'dwars':r'/parafie/[^/]+',
 'dtoru':r'/parafia/[^/]+', 'drado':r'/parafia/[^/]+', 'dsarz':r'/parafia/[^/]+',
 'dgnie':r'/parafie/[^/]+', 'dbydg':r'/parafia/[^/]+', 'dkali':r'/parafie/[^/]+',
}

def clean(s): return ' '.join(s.split())
def source_rows():
 out={}
 for line in (ROOT/'raw/enrich/discovery/sources.jsonl').open():
  x=json.loads(line)
  if x.get('see') not in EXCLUDE and x.get('state')=='directory' and x.get('see') in TARGET|{'dpelp','dtoru','drado','dsarz','dgnie','dbydg','dkali'}: out[x['see']]=x
 return out
SOURCES=source_rows()

def cached_index(source):
 return (ROOT/'raw/enrich/discovery/cache'/(source['cache']+'.html')).read_bytes()

def fetch(url,key):
 CACHE.mkdir(parents=True,exist_ok=True)
 p=CACHE/(key+'.html')
 if p.exists(): return p.read_bytes()
 req=urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0 (compatible; Babel parish research/1.0)'})
 with urllib.request.urlopen(req,timeout=18) as r: body=r.read()
 p.write_bytes(body); time.sleep(.35)
 return body

ROLE_RE=re.compile(r'(?:ks\.?|o\.?|dr\.?\s+ks\.?)\s*([^,;–-]{3,90}?)\s*[-–]\s*(proboszcz|wikariusz(?:e)?|administrator|rezydent|pomoc duszpasterska|misjonarz|kapelan)',re.I)
PREFIX_ROLE_RE=re.compile(r'\b(Proboszcz|Wikariusz|Administrator|Rezydent|Kapelan)\s+(?:(?:prof\.?|mgr\.?|dr\.?|kan\.?|prał\.?|ks\.?)\s+)*(?:ks\.?|o\.?)\s*([^,;–-]{3,90})',re.I)
def staff_for(text,see):
 out=[]
 if see=='dbial':
  m=re.search(r'Księża pracujący w parafii(.*?)(?:Msze Święte|Informacje o parafii)',text,re.I)
  area=m.group(1) if m else ''
  for name,role in ROLE_RE.findall(area):
   pair=[role.lower(),clean(name).strip(' .')]
   if pair not in out: out.append(pair)
  return out
 # Parish pages in Poland use explicit office labels or name – role lines.
 for name,role in ROLE_RE.findall(text):
  pair=[role.lower(),clean(name).strip(' .')]
  if pair not in out: out.append(pair)
 for role,name in PREFIX_ROLE_RE.findall(text):
  pair=[role.lower(),clean(name).strip(' .')]
  if pair not in out: out.append(pair)
 return out

def get_index_rows(see,source):
 soup=BeautifulSoup(cached_index(source),'lxml')
 out=[]; seen=set(); pattern=PATTERNS.get(see)
 for a in soup.select('a[href]'):
  href=a.get('href',''); label=clean(a.get_text(' ',strip=True))
  if not pattern or not re.search(pattern,href,re.I) or not label or len(label)<3: continue
  url=urljoin(source.get('home') or source['url'],href)
  if url==source['url'] or url in seen: continue
  seen.add(url)
  if label.lower() in {'więcej','więcej »','zobacz więcej'}:
   cells=a.find_parent('tr').select('td') if a.find_parent('tr') else []
   if len(cells)>=2:
    city=clean(cells[0].get_text(' ',strip=True)); name=clean(cells[1].get_text(' ',strip=True)); label=name+' - '+city
   else: continue
  # Indexed cards often expose “Parish – Town”; keep the literal source label.
  bits=re.split(r'\s+[–—-]\s+',label)
  city=bits[-1].strip() if len(bits)>1 else ''
  name=bits[0].strip() if len(bits)>1 else label
  # Białystok directory names start “Town parafia ...”.
  if see=='dbial':
   m=re.match(r'(.+?)\s+parafia\b',label,re.I)
   city=m.group(1).strip() if m else ''
   name=label
  out.append((name,city,url,label))
 return out

def process_source(item):
 see,source=item
 records=[]
 links=get_index_rows(see,source)
 for idx,(name,city,url,label) in enumerate(links):
  if see not in {'dbial','dploc','dswid','dlegn','dkato','dgdan','dpelp'}:
   records.append(dict(see=see,name=name,city=city,url=url,staff=[],status='partial',reason='Official parish directory lists location but no public clergy assignment',date=TODAY));continue
  key=see+'-'+hashlib_slug(url)
  try:
   raw=fetch(url,key)
   if len(raw)<800 or b'captcha' in raw.lower(): raise RuntimeError('challenge or incomplete page')
   page=BeautifulSoup(raw,'lxml'); text=clean(page.get_text(' ',strip=True))
   title=page.select_one('h1,h2')
   if see=='dbial' and title and ('parafia' in title.get_text(' ',strip=True).lower()): name=clean(title.get_text(' ',strip=True))
   staff=staff_for(text,see)
   # Płock profile text gives the town after its title; use explicit page heading if card did not.
   if not city:
    m=re.search(r'\b(?:ul\.|pl\.)\s+[^,]{2,100},\s*\d{2}-\d{3}\s+([A-ZĄĆĘŁŃÓŚŹŻ][\wĄĆĘŁŃÓŚŹŻąćęłńóśźż .-]+)',text)
    if m: city=clean(m.group(1))
   records.append(dict(see=see,name=name,city=city,url=url,staff=staff,status='verified' if staff else 'partial',reason='' if staff else 'Official parish page lists no named clergy assignment',date=TODAY))
  except Exception as exc:
   records.append(dict(see=see,name=name,city=city,url=url,staff=[],status='failed',reason=f'Official parish detail unavailable: {type(exc).__name__}',date=TODAY))
 print(see,len(records),sum(bool(r['staff']) for r in records),flush=True)
 return records

def hashlib_slug(url):
 import hashlib
 return hashlib.sha256(url.encode()).hexdigest()[:20]

def main():
 rows=[]
 # Fetch different diocesan origins concurrently, with one request at a time per origin.
 with ThreadPoolExecutor(max_workers=8) as pool:
  for result in pool.map(process_source,SOURCES.items()): rows.extend(result)
 unique={}
 for r in rows: unique[(r['see'],r['url'])]=r
 rows=sorted(unique.values(),key=lambda r:(r['see'],r['city'],r['name']))
 OUT.parent.mkdir(parents=True,exist_ok=True)
 OUT.write_text(''.join(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n' for r in rows))
 print('wrote',len(rows),'records to',OUT)
 from collections import Counter
 print(Counter(r['see'] for r in rows))
if __name__=='__main__': main()
