"""Read the individual diocesan staff cards for Gdańsk and Białystok.
Use the cached public detail pages from parish_pl_a.py, never the navigation
or an adjacent profile. Dates are in separate elements from personal names.
"""

import re
from bs4 import BeautifulSoup

ROLES = {
    "proboszcz": "Pastor",
    "wikariusz": "Parochial Vicar",
    "administrator": "Administrator",
    "rezydent": "Priest in Residence",
    "pomoc duszpasterska": "Assisting Priest",
}
PREFIX = re.compile(
    r"^(?:(?:ks\.|o\.|mgr|kanonik|kan\.|prałat|prał\.|infułat|lic\.|dr|hab\.|prof\.|kmdr|por\.|ppłk|mjr|płk|kapitan|ppor\.)\s+)+",
    re.I,
)


def parse(body, see):
    soup = BeautifulSoup(body, "lxml")
    staff = []
    for field in soup.select(".comment-inner" if see == "dgdan" else ".listaks li"):
        if see == "dgdan":
            title = field.select_one(".post-date b")
            name = field.select_one(".comment-info")
            if not title or not name:
                continue
            label = title.get_text(" ", strip=True)
            text = name.get_text(" ", strip=True)
        else:
            pieces = re.split(r"\s+[–—-]\s+", field.get_text(" ", strip=True))
            if len(pieces) != 2:
                continue
            text, label = pieces
        role = ROLES.get(label.strip().casefold())
        name = PREFIX.sub("", " ".join(text.split())).replace(", ", " ")
        if (
            role
            and 2 <= len(name.split()) <= 7
            and name[0].isupper()
            and not re.search(
                r"[\d@/<>:;]|\b(?:ks\.|emeryt|proboszcz|wakans)\b", name, re.I
            )
            and [role, name] not in staff
        ):
            staff.append([role, name])
    return staff
