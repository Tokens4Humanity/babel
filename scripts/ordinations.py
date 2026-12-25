"""Match ordinations and local offices by full name. Exclude private and contact details."""
import json
import re
import sys
import unicodedata
from datetime import datetime
from pathlib import Path
from bs4 import BeautifulSoup

def key(name):
    return "".join(c for c in unicodedata.normalize("NFD", name.lower()) if c.isalnum())

def extract(page):
    parishes = json.loads(Path("data/church-parishes.json").read_text())
    local = {key(name): name for p in parishes if p["see"] == "sj"
             for role, name, *_ in p["staff"] if role != "Deacon"}
    rows = BeautifulSoup(page, "lxml").select("tr")
    assert "ORDENAÇÃO" in rows[0].get_text().upper()
    result = {}
    for row in rows[1:]:
        cells = row.select("td")
        if len(cells) != 4:
            continue
        name = local.get(key(re.sub(r"^(PE|MONS)\.\s*", "", cells[1].get_text(strip=True), flags=re.I)))
        if not name:
            continue
        assert name not in result, name
        result[name] = datetime.strptime(cells[3].get_text(strip=True), "%d/%m/%Y").date().isoformat()
    assert result
    return {"url": "https://diocesesaojoao.org.br/padres-diocesanos/", "dates": result}

def offices(folder):
    parishes = json.loads(Path("data/church-parishes.json").read_text())
    local = {key(name): name for p in parishes if p["see"] == "sj"
             for role, name, *_ in p["staff"] if role != "Deacon"}
    records = []
    for slug, en, pt, prefix in [
        ("conselho-presbiteros","Presbyteral council","Conselho de presbíteros",""),
        ("colegio-consultores","College of consultors","Colégio de consultores",""),
        ("curia-diocesana","Vicar general","Vigário geral","Vigário Geral:"),
        ("curia-diocesana","Finance officer","Ecônomo","Ecônomo:"),
        ("curia-diocesana","Chancellor","Chanceler","Chanceler do Bispado:"),
    ]:
        page = BeautifulSoup((folder/(slug+".html")).read_bytes(), "lxml")
        names = []
        for element in page.select("p"):
            text = element.get_text(" ",strip=True)
            if not text.startswith(prefix):
                continue
            person = re.split("[,–]|E-mail", text[len(prefix):])[0].strip()
            found = local.get(key(re.sub(r"^(Pe|Mons)\.\s*", "",person)))
            if found and found not in names:
                names.append(found)
        if names:
            records.append(dict(name=dict(en=en,pt=pt),names=names,
                                url="https://diocesesaojoao.org.br/"+slug+"/"))
    return records

if __name__ == "__main__":
    data = extract(Path(sys.argv[1]).read_bytes())
    data["offices"] = offices(Path(sys.argv[1]).parent)
    Path("data/church-ordinations.json").write_text(json.dumps(data,ensure_ascii=False,indent=2)+"\n")
    print(len(data['dates']), "local matches")
