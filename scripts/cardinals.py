"""Reproduce the 10 December 2026 College of Cardinals snapshot.

Requires beautifulsoup4, lxml and curl. Save the two lists and linked biographies
under raw/cardinals (or run with --fetch to retrieve missing pages). The Holy
See revises its pages in place. Review roster, exceptions and totals at refresh.
Geographic attribution is from the list, not a claim about citizenship. Elector
status follows the roster, not an age test. Offices are biographical descriptors,
including former appointments, and do not establish active diocesan authority.
"""
from pathlib import Path
from urllib.parse import urljoin
import json
import re
import subprocess
import sys

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / 'raw/cardinals'
SITE = 'https://press.vatican.va'
BASE = SITE + '/content/salastampa/en/documentation/'
LISTS = {'electors': BASE + 'card_bio_typed/card_bio_ele.html',
         'older': BASE + 'card_bio_typed/card_bio_non.html'}
TOTALS = BASE + 'cardinali---statistiche/composizione-per-area.html'
COUNTRIES = {'Cina': 'China', 'Gerusalemme': 'Jerusalem', 'Giappone': 'Japan',
             'Marocco': 'Morocco', 'Papua Nuova Guinea': 'Papua New Guinea',
             'Sud Sudan': 'South Sudan', 'Thailandia': 'Thailand'}
NAMES = {'baselios_c': 'Cleemis Baselios', 'souraphiel_bd': 'Berhaneyesus Demerew Souraphiel',
         'tagle_la': 'Luis Antonio G. Tagle', 'vesco_j': 'Jean-Paul Vesco',
         'brandmuller_w': 'Walter Brandmüller'}
# Resolve stale introductory titles from dated notices or the full biographies.
# https://press.vatican.va/content/salastampa/it/bollettino/pubblico/2025/07/04/0475/00872.html
# https://press.vatican.va/content/salastampa/en/bollettino/pubblico/2024/11/09/241109c.html
# https://press.vatican.va/content/salastampa/en/bollettino/pubblico/2025/01/25/250125f.pdf#page=2
# https://press.vatican.va/content/salastampa/en/bollettino/pubblico/2026/10/09/291009b.html
ROLES = {
    'grech_m': 'Secretary General of the Synod',
    'lojudice_ap': 'Archbishop of Siena-Colle di Val d’Elsa-Montalcino and Bishop of Montepulciano-Chiusi-Pienza',
    'makrickas_r': 'Archpriest of the Papal Basilica of Saint Mary Major',
    'tagle_la': 'Dean of the College of Cardinals, Pro-Prefect for First Evangelization and New Particular Churches',
    'bocosmerino_a': 'Former Superior General of the Claretians',
    'cantalamessa_r': 'Former Preacher of the Papal Household',
    'gracias_o': 'Metropolitan Archbishop emeritus of Bombay (India)',
    're_gb': 'Dean emeritus of the College of Cardinals',
    'stella_b': 'Prefect emeritus of the Congregation for the Clergy',
}
ORDERS = re.compile(r'^(?:[A-Z][A-Za-z. -]{1,14}\.?|of the Schönstatt Fathers), (.*)$')


def page(filename, url):
    path = CACHE / filename
    if not path.exists() and '--fetch' in sys.argv:
        CACHE.mkdir(parents=True, exist_ok=True)
        subprocess.run(['curl', '-fsSL', '--retry', '2', url, '-o', str(path)], check=True)
    return BeautifulSoup(path.read_bytes(), 'lxml')


def clean(value):
    return ' '.join(value.split()).replace(' ,', ',')


def profile(url, country, elector):
    fn = url.rsplit('/', 1)[-1]
    key = fn.removeprefix('cardinali_bio_').removesuffix('.html')
    doc = page(fn, url)
    txt = next(t for p in doc.select('.text p') if (t := clean(p.get_text(' ', strip=True))))
    intro = re.split(r',? (?:he )?(?:was born|born|is born|è nato|was appointed|was ordained)|\. He ',
                     txt, 1, flags=re.I)[0].strip(' ,')
    name, _, role = intro.partition(', ')
    name = re.sub(r'^.*?(?:Cardinal |Card\. |Rev\. )', '', name)
    name = NAMES.get(key, name)
    if ORDERS.match(role) and ('.' in role.split(',')[0] or role.startswith('of the Schönstatt')):
        role = ORDERS.match(role)[1]
    role = ROLES.get(key, role)
    role = role.replace('M etropolitan', 'Metropolitan').replace('Archshop', 'Archbishop')
    role = role.replace('Corrrese', 'Correse').replace('Cote d’Ivoire', 'Côte d’Ivoire')
    if role == 'Apostolic Nuncio':
        role = 'Former Apostolic Nuncio'
    role = role.split(', President')[0].split(', former Rector')[0].split(', Prefect emeritus')[0].split(', Prefect Emeritus')[0].split(', Vicar General emeritus')[0]
    image = urljoin(url, doc.select_one('img.cq-dd-image')['src'])
    assert url.startswith(BASE) and image.startswith(SITE + '/')
    assert name and role and country and 'born' not in role and len(role.split()) <= 25, (name, role)
    return dict(name=name, role=role, country=COUNTRIES.get(country, country), url=url,
                image=image, elector=elector)


def build():
    result = []
    for group, url in LISTS.items():
        doc = page(group + '.html', url)
        for link in doc.select('.listTitle a[href*="cardinali_biografie"]'):
            country = clean(link.find_parent('tr').find_all('td', recursive=False)[-1].text)
            result.append(profile(urljoin(url, link['href']), country, group == 'electors'))
    assert len(result) == len({r['url'] for r in result}) == len({r['name'] for r in result}) == 239
    assert sum(r['elector'] for r in result) == 116
    target = ROOT / 'data/church-cardinals.json'
    target.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')


if __name__ == '__main__':
    build()
