#!/usr/bin/env python3
"""Extract confirmed clergy assignments from official Polish diocesan parish pages."""
import hashlib, json, re, time
from pathlib import Path
from urllib.parse import urlparse
import urllib.request, urllib.error, subprocess
from bs4 import BeautifulSoup
from urllib.robotparser import RobotFileParser

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'raw/enrich/pl_b/results.jsonl'; CACHE=ROOT/'raw/enrich/pl_b/cache'; CACHE.mkdir(parents=True,exist_ok=True)
TARGET={'delbl','delkp','dkosz','dlodz','dlubl'}
DATE='2026-12-26'; UA='BabelResearch/1.0 (public parish directory research; respectful low-rate crawler)'
robots={}
def allowed(url):
 p=urlparse(url); base=f'{p.scheme}://{p.netloc}'
 if base not in robots:
  rp=RobotFileParser(); rp.set_url(base+'/robots.txt')
  try: rp.read()
  except Exception: return False
  robots[base]=rp
 return robots[base].can_fetch(UA,url)
def get(url):
 key=hashlib.sha256(url.encode()).hexdigest(); fp=CACHE/(key+'.html')
 if fp.exists(): return fp.read_bytes()
 if not allowed(url): return None
 try:
  cp=subprocess.run(['curl','-fsSL','--max-time','20','-A',UA,url],capture_output=True,timeout=23)
  if cp.returncode: raise RuntimeError(cp.stderr.decode(errors='replace')[:120])
  data=cp.stdout
  fp.write_bytes(data); (CACHE/(key+'.url')).write_text(url+'\n'); time.sleep(.25); return data
 except Exception as e:
  print('FETCH_FAIL',url,str(e)[:100]); return None
def clean(s): return re.sub(r'\s+',' ',s).strip(' \t\r\n|:–-')
def staff_from(html):
 soup=BeautifulSoup(html,'lxml'); text=clean(soup.get_text(' ',strip=True)); found=[]
 roles=r'prob[oó]szcz|administrator(?:\s+parafii)?|wikariusz(?:e)?|rezydent|kapelan|duszpasterz(?:e)?'
 def add(role,name):
  role=role.lower().replace('ó','o'); name=clean(name)
  name=re.sub(r'^(?:ks\.?\s*|ks\.\s+kan\.?\s*|o\.\s*)','',name,flags=re.I)
  name=re.sub(r'\s*\([^)]*\)\s*$','',name).strip()
  if re.search(r'[A-ZĄĆĘŁŃÓŚŹŻ][a-ząćęłńóśźż]+',name) and 1<len(name.split())<=6 and not re.search(r'(parafia|kontakt|tel\.?|adres|więcej|diecezj)',name,re.I):
   item=[role,name]
   if item not in found: found.append(item)
 # Role before name, as printed in the Łódź archdiocese cards.
 for m in re.finditer(r'(?i)\b('+roles+r')\s*[:|–—-]\s*(.{3,100}?)(?=\s+(?:'+roles+r')\s*[:|–—-]|\s+(?:Telefon|Adres|O parafii)|$)',text):
  role=m.group(1).split()[0]; chunk=m.group(2)
  for n in re.findall(r'(?i)(?:ks\.?\s*(?:kan\.?\s*)?)([A-ZĄĆĘŁŃÓŚŹŻ][\wĄĆĘŁŃÓŚŹŻąćęłńóśźż-]+(?:\s+[A-ZĄĆĘŁŃÓŚŹŻ][\wĄĆĘŁŃÓŚŹŻąćęłńóśźż-]+){1,3})',chunk): add(role,n)
 # Koszalin details explicitly list: Duszpasterze ks. Name (role), date.
 for area in re.findall(r'(?i)Duszpasterze\s+(.{1,1000}?)(?=\s+(?:Kościoły i kaplice|Msze św\.|Kontakt|Galeria|$))',text):
  for m in re.finditer(r'(?i)ks\.?\s*(?:kan\.?\s*)?([A-ZĄĆĘŁŃÓŚŹŻ][\wĄĆĘŁŃÓŚŹŻąćęłńóśźż-]+(?:\s+[A-ZĄĆĘŁŃÓŚŹŻ][\wĄĆĘŁŃÓŚŹŻąćęłńóśźż-]+){1,3})\s*\(([^)]*)\)',area):
   role=re.search(roles,m.group(2),re.I)
   if role:add(role.group(0),m.group(1))
 # Lublin: Księża | Surname Name – proboszcz / wikariusz
 for area in re.findall(r'(?i)Ksi[eę]ża\s*[|:]\s*(.{1,260}?)(?=\s+(?:Miejscowości|O parafii|Msze święte|Adres|Strona WWW)\s*[|:]|$)',text):
  for m in re.finditer(r'([A-ZĄĆĘŁŃÓŚŹŻ][\wĄĆĘŁŃÓŚŹŻąćęłńóśźż-]+(?:\s+[A-ZĄĆĘŁŃÓŚŹŻ][\wĄĆĘŁŃÓŚŹŻąćęłńóśźż-]+){1,3})\s*[–—-]\s*('+roles+r')',area,re.I): add(m.group(2),m.group(1))
 # Lublin official parish profile uses a table row with a linked priest name and role after an en dash.
 for tr in soup.select('tr'):
  th=tr.find(['th','td'])
  if not th or not re.fullmatch(r'Ksi[eę]ża',clean(th.get_text(' ',strip=True)),re.I): continue
  td=tr.find_all(['td','th'])[-1]
  rowtext=clean(td.get_text(' ',strip=True))
  for m in re.finditer(r'([A-ZĄĆĘŁŃÓŚŹŻ][\wĄĆĘŁŃÓŚŹŻąćęłńóśźż-]+(?:\s+[A-ZĄĆĘŁŃÓŚŹŻ][\wĄĆĘŁŃÓŚŹŻąćęłńóśźż-]+){1,3})\s*[–—-]\s*('+roles+r')',rowtext,re.I): add(m.group(2),m.group(1))
 return found
# use previously extracted official detail URLs as leads, and first-party index pages as proof
sources={}
for line in (ROOT/'raw/enrich/discovery/sources.jsonl').open():
 try:r=json.loads(line)
 except:continue
 if r.get('see') in TARGET and r.get('state')=='directory': sources[r['see']]=r
leads=[]
for line in (ROOT/'raw/enrich/detail/results.jsonl').open():
 try:r=json.loads(line)
 except:continue
 if r.get('see') in TARGET and r.get('url'): leads.append(r)
# add representative directory-linked detail URLs directly from the official cached indexes
leads.append({'see':'dlubl','name':'Parafia św. Marcina w Zemborzycach','city':'Zemborzyce','url':'https://archidiecezjalubelska.pl/parafie/?id=101757','directory':sources['dlubl']['url']})
for see,s in sources.items():
 h=(ROOT/'raw/enrich/discovery/cache'/(s['cache']+'.html'))
 if not h.exists():continue
 soup=BeautifulSoup(h.read_bytes(),'lxml')
 for a in soup.select('a[href]'):
  href=a.get('href','')
  if see=='dlubl' and re.search(r'[?&]id=\d+',href):
   from urllib.parse import urljoin
   leads.append({'see':see,'name':clean(a.get_text(' ',strip=True)),'city':'','url':urljoin(s['url'],href),'directory':s['url']})
seen=set(); results=[]
for r in leads:
 see=r['see']; url=r['url']
 if url in seen:continue
 seen.add(url); data=get(url)
 if not data:continue
 staff=staff_from(data)
 if staff:
  results.append({'see':see,'name':r.get('name',''),'city':r.get('city',''),'staff':staff,'url':url,'status':'verified','date':DATE,'proof':hashlib.sha256(data).hexdigest(),'directory':r.get('directory',sources.get(see,{}).get('url',''))})
# Preserve detail candidates without named staff? output only verified named assignments, no speculative empties.
with OUT.open('w') as f:
 for r in results:f.write(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n')
print('saved',len(results),'verified records from',len(seen),'detail URLs; sees',dict((s,sum(x['see']==s for x in results)) for s in sorted(TARGET)))
