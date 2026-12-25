"""Build the dated personnel index from Holy See press notices.
python scripts/appointments.py --fetch   # fill the local cache
python scripts/appointments.py           # rebuild without network requests
Requires Beautiful Soup 4, lxml, curl. Skip uncertain sentence patterns.
"""
import json
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import re
import subprocess
import sys
import time
from bs4 import BeautifulSoup
ROOT=Path(__file__).resolve().parents[1]
CACHE=ROOT/'raw'/'appointments'
CACHE.mkdir(exist_ok=True,parents=True)
DOMAIN='https://press.vatican.va'
BASE=DOMAIN+'/content/salastampa/en/bollettino/pubblico/'
UNTIL='2026-12-25'
def cache(url):
    name=CACHE/url[len(BASE):].replace('/','-')
    if not name.exists() and '--fetch' in sys.argv:
        time.sleep(0.33)
        result=subprocess.run(['curl','-fsSL','--max-time','14','--retry','1',url],capture_output=True)
        if result.returncode==0 and b'Appoint' in result.stdout:
            name.write_bytes(result.stdout)
        else:
            print("Skipped",url,flush=True)
    return name

def urls():
    with ThreadPoolExecutor(max_workers=3) as pool:
        pages=list(pool.map(cache,[BASE+f"{year}/{month:02d}.html" for year in (2026,2025) for month in range(12,0,-1)]))
    links=set()
    for page in pages:
        if not page.exists(): continue
        doc=BeautifulSoup(page.read_bytes(),'lxml')
        for a in doc.select('a[href]'):
            if not re.search(r'Resignations? and Appointments?',a.get_text(),re.I): continue
            url=DOMAIN+a['href']
            if url.startswith(BASE) and url[len(BASE):len(BASE)+10].replace('/','-')<=UNTIL:
                links.add(url)
    return sorted(links,reverse=True)

def paragraphs(url):
    page=cache(url)
    if not page.exists(): return []
    doc=BeautifulSoup(page.read_text(),'lxml')
    return [' '.join(p.get_text().split()) for p in doc.select('p')]
if __name__=='__main__' and '--fetch' in sys.argv:
    links=urls()
    print(len(links),'notices',flush=True)
    with ThreadPoolExecutor(max_workers=3) as pool:
        list(pool.map(cache,links))


def record(date,person,kind,old,new,en,pt,url,**extra):
    return {'date':date,'person':person,'type':kind,'from':old,'to':new,'note':{'en':en,'pt':pt},'url':url,**extra}

def personal(s):
    s=re.sub(r'^(?:the Reverend (?:Msgr\. |Fr\. |Father |Monsignor |Dr\. )?|His Eminence Cardinal |His Excellency (?:Arch)?Bishop |(?:Arch)?bishop |Bishop |the Rev\. (?:Fr\. |Msgr\. )?)','',s)
    s=s.split(',')[0].split(' of ')[0].strip().rstrip('.')
    if not 2<=len(s.split())<=8 or re.search(r'[;:/()\d]| (?:and|in|until|from|as|to|for|at|the|who) |^(?:His|The|Reverend|Father|Rev\.|Msgr\.|Bishop|Cardinal|Dr\.) ',s):return ''
    if not s[0].isupper():return ''
    return s

def parse(date,url,p):
    resign=re.fullmatch(r'The Holy Father has accepted the resignation from (?:the pastoral care of |the office of )(.*?),? presented by ((?:Bishop |Archbishop |His Eminence Cardinal ).+?)\.',p)
    if resign:
        office= resign[1].removeprefix('the ')
        name=personal(resign[2])
        if name and len(office)<115 and not re.search(r'from the (?:rights|cardinalate)',office):
            return record(date,name,'resignation',office,'','The pope accepted the resignation from this office.','O papa aceitou a renúncia ao cargo.',url)
    if not p.startswith('The Holy Father has appointed '):return
    s=p.removeprefix('The Holy Father has appointed ')
    if ' as ' not in s:return
    subject,assignment=s.rsplit(' as ',1)
    if not subject.startswith(('the Reverend ','Bishop ','Archbishop ','His Eminence Cardinal ','the Rev. ')):return
    person=personal(subject)
    if not person:return
    if not re.match(r'(?:(?:first |auxiliary |coadjutor |metropolitan )?(?:arch)?bishop of |apostolic nuncio (?:in|to) |vicar apostolic of |military ordinary (?:of|for) |apostolic administrator of )',assignment,re.I):return
    target=re.split(r',? (?:transferring|conserving|assigning|assigninig|elevating|uniting|again uniting|with the|raising|at the same time|according to|retaining|giving|conferring|granting|taking|who |until now|hitherto|leaving|entrusting|to whom|currently|previously|bringing|effective|designating|presently|titular of|auxiliary of)|[.;] ',assignment,1)[0].strip(',. ')
    if "same " in target or len(target)>120 or target.endswith(' of') or '\n' in target:return
    transfer=re.search(r'transferring him from (.*?)(?:, (?:conserving|retaining|assigning|assigninig|elevating|granting|at the same time)|\.$)',assignment)
    if transfer:
        old=transfer[1].removeprefix('the ')
        if 'same ' in old or len(old)>170:return
        return record(date,person,'transfer',old,target,'The Holy See explicitly reports a transfer.','A Santa Sé informa expressamente a transferência.',url)
    if 'transferring' in assignment:return
    return record(date,person,'appointment','',target,'Appointment announced by the Holy See.','Nomeação anunciada pela Santa Sé.',url)

def auto():
    for url in urls():
        date=url[len(BASE):len(BASE)+10].replace('/','-')
        for p in paragraphs(url):
            event=parse(date,url,p)
            if event:yield event


def manual():
    cohorts={
      '2023-09-30':('https://press.vatican.va/content/salastampa/it/bollettino/pubblico/2023/09/30/0682/01498.html',
        ['Robert Francis Prevost','Claudio Gugerotti','Víctor Manuel Fernández','Emil Paul Tscherrig','Christophe Pierre','Pierbattista Pizzaballa','Stephen Brislin','Ángel Sixto Rossi','Luis José Rueda Aparicio','Grzegorz Ryś','Stephen Ameyu Martin Mulla','José Cobo Cano','Protase Rugambwa','Sebastian Francis','Stephen Chow Sau-yan','François-Xavier Bustillo','Américo Manuel Alves Aguiar','Ángel Fernández Artime','Agostino Marchetto','Diego Rafael Padrón Sánchez','Luis Pascual Dri']),
      '2024-12-07':(BASE+'2024/12/07/241207g.html',
        ['Angelo Acerbi','Carlos Gustavo Castillo Mattasoglio','Vicente Bokalic Iglic','Luis Gerardo Cabrera Herrera','Fernando Natalio Chomalí Garib','Tarcisio Isao Kikuchi','Pablo Virgilio Siongco David','Ladislav Nemet','Jaime Spengler','Ignace Bessi Dogbo','Jean-Paul Vesco','Dominique Joseph Mathieu','Roberto Repole','Baldassare Reina','Frank Leo','Rolandas Makrickas','Mykola Bychok','Timothy Peter Joseph Radcliffe','Fabio Baggio','George Jacob Koovakad','Domenico Battaglia'])
    }
    for date,(url,names) in cohorts.items():
        assert len(names)==21
        for person in names:
            yield record(date,person,'promotion','','Cardinal','Pope Francis created him cardinal at a public consistory.','O papa Francisco o criou cardeal em consistório público.',url)
    leo='Robert Francis Prevost'
    bio='https://www.vatican.va/content/leo-xiv/en/biography/documents/biografia_leone-xiv.html'
    yield record('2015-09-26',leo,'appointment','','Bishop of Chiclayo, Peru','Appointed by Pope Francis.','Nomeado pelo papa Francisco.',bio)
    yield record('2023-01-30',leo,'promotion','Bishop of Chiclayo','Archbishop · Prefect of the Dicastery for Bishops','Francis conferred the dignity of archbishop and appointed Prevost prefect.','Francisco conferiu a dignidade de arcebispo a Prevost e o nomeou prefeito.',bio)
    yield record('2025-02-06',leo,'promotion','Cardinal deacon','Cardinal bishop · Albano','Francis elevated him to the order of cardinal bishops.','Francisco o elevou à ordem dos cardeais bispos.',bio)
    yield record('2025-05-08',leo,'appointment','','Pope Leo XIV','The conclave elected Prevost, who chose the name Leo XIV.','O conclave elegeu Prevost, que escolheu o nome Leão XIV.',bio)
    yield record('2026-10-09','Luis Antonio G. Tagle','appointment','','Dean of the College of Cardinals','The pope approved his election on 8 October. The bulletin appeared the next day.','O papa aprovou a eleição em 8 de outubro. A notícia saiu no dia seguinte.',BASE+'2026/10/09/291009b.html')
    yield record('2018-07-28','Theodore Edgar McCarrick','rank-loss','College of Cardinals','','Francis accepted his resignation from the cardinalate. Dismissal from the clerical state came separately.','Francisco aceitou a renúncia ao cardinalato. A demissão do estado clerical veio em decisão separada.','https://press.vatican.va/content/salastampa/it/bollettino/pubblico/2018/07/28/0548/01187.html')
    yield record('2019-02-16','Theodore Edgar McCarrick','dismissal','Clerical state','','The Congregation confirmed the dismissal on appeal on 13 February and notified him on 15 February.','A Congregação confirmou a demissão do estado clerical em recurso em 13 de fevereiro e o notificou no dia 15.',BASE+'2019/02/16/190216a.html')
    yield record('2023-11-11','Joseph E. Strickland','removal','Bishop of Tyler, United States','','The pope removed him from pastoral care of the diocese. The notice gives no reason.','O papa o destituiu do governo pastoral da diocese. O comunicado não informa o motivo.',BASE+'2023/11/11/231111d.html')
    for person,office in [('Ignace Youssif III Younan','Syriac Patriarch of Antioch'),('Raphaël Bedros XXI Minassian','Armenian Patriarch of Cilicia')]:
        yield record('2026-12-04',person,'removal',office,'','The synod removed him from patriarchal office under CCEO canon 126 §4. The pope assented.','O sínodo o destituiu do ofício patriarcal segundo o cânon 126 §4 do CCEO. O papa deu seu assentimento.',BASE+'2026/12/04/261204c.html')
    atl='https://georgiabulletin.org/news/2026/12/archbishop-hartmayer-makes-appointment-announcements/'
    yield record('2026-12-04','David Joseph DesPres','transfer','Parochial vicar · Immaculate Heart of Mary, Atlanta','Parochial vicar · St. Thomas the Apostle, Smyrna','The Atlanta parish directory records his previous role. The archdiocese announced a January start.','O diretório da paróquia de Atlanta indica o cargo anterior. A arquidiocese anunciou o início em janeiro.',atl,effective='2027-01-01',previousURL='https://ihmatlanta.org/parish-clergy')
    yield record('2026-12-04','Jorge I. Camas','appointment','','Parochial vicar · Immaculate Heart of Mary, Atlanta','Appointment announced in advance.','Nomeação anunciada com antecedência.',atl,effective='2027-01-01')

if __name__=='__main__':
    data=sorted([*auto(),*manual()],key=lambda row:row['date'],reverse=True)
    data=list({(e["date"],e["person"],e["type"],e["from"],e["to"]):e for e in data}.values())
    if len(data)<650: raise SystemExit('Incomplete bulletin cache. Use --fetch first.')
    (ROOT/'data'/'church-changes.json').write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
    print(len(data),'records')
