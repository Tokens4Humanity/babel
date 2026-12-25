"""Reproduce the six regional sections of Wikipedia's List of Catholic dioceses.
Structured adaptation, CC BY-SA 4.0. No claims of official or universal coverage.
"""
import json
from pathlib import Path
import re
import sys
from urllib.parse import unquote
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
WIKI = "https://en.wikipedia.org/w/index.php?title=List_of_Catholic_dioceses&oldid=1390504464"
MATCH = re.compile(r'dioces|archdioc|eparch|archiep|prelature|prefecture|vicariate|abbey|abbacy|administration|ordinariate|exarchate|patriarchate|see of|mission sui|bishopric',re.I)


def extract(file):
    html=Path(file).read_text()
    assert "1390504464" in html
    doc=BeautifulSoup(html, "lxml")
    groups=[]
    rows=[]
    for h in doc.select("h2"):
        if 'Latin and Eastern' not in h.text:
            continue
        area=h.get_text(strip=True).split(" (")[0]
        group=area
        parents={}
        for node in h.find_parent("section").select("h3,h4,li"):
            if node.name in ("h3","h4"):
                group=node.get_text(" ",strip=True)
                continue
            a=next((x for x in node.select('a[href]') if x.find_parent('li') is node
                    and MATCH.search(x.text) and '/wiki/' in x["href"] and 'redlink' not in x["href"]),None)
            if a is None:
                continue
            title=' '.join(a.stripped_strings)
            if len(title)<8 or len(title)>165 or ':' in title or 'List of ' in title:
                continue
            slug=unquote(a["href"].split('/wiki/',1)[1])
            entry=[area,group]
            if entry not in groups:
                groups.append(entry)
            parent=node.find_parent('li')
            prev=parents.get(id(parent),None)
            parents[id(node)]=len(rows)
            rows.append([groups.index(entry),title,slug,prev])
    return {"source":WIKI,"license":"CC BY-SA 4.0","groups":groups,"rows":rows}


if __name__=="__main__":
    result=extract(sys.argv[1])
    print(len(result['rows']),len(result['groups']))
    (ROOT/"data/church-atlas.json").write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+"\n")
