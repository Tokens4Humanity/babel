"""Verify the deployed static release and the boundary of the public directory."""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from subprocess import check_output

host = "https://babel.tokens4humanity.com/"
root = Path("public")
# Verify shared assets and representative routes. The offline build checks every page.
def check(name, path=None):
    raw = check_output(["curl", "-sS", "--max-time", "50", "--retry", "2",
                        "--suppress-connect-headers", "-D", "-", host+name])
    head, body = raw.split(b"\r\n\r\n", 1)
    status = int(head.split()[1])
    if path:
        assert status == 200, name
        if b"x-babel-snapshot:" in head.lower():
            assert name in ("pages","sitemap.xml","bible/church") or name.startswith("bible/church/"), name
            if name == "sitemap.xml":
                assert b"<urlset " in body and b"/bible/church</loc>" in body, name
            else:
                assert ('rel="canonical" href="'+host+name+'"').encode() in body, name
                assert b"<title>" in body and b'name="description"' in body, name
        else:
            assert body == path.read_bytes(), name
        assert b"x-content-type-options: nosniff" in head.lower(), name
    else:
        assert status == 404, name
    print(status, name)

assets = {path.relative_to(root).as_posix():path for path in root.rglob("*")
          if path.is_file() and path.suffix != ".html" and path.name not in ("_headers","_redirects")}
assets[""] = root/"index.html"
for name in ("religions", "religions/orthodox", "religions/restoration", "church/chart/dtoro",
             "church/chart/east-ukrainian", "church/person/bbarmar", "church","church/coverage","church/changes","church/history/pope","church/person/local-joao_paulo_ferreira_ielo",
             "translations/god","connections/gen","authors/dan","books/catholic/dan","prayers/rosary",
             "manuscripts/psalm-110","homily","interpret/john/1/1"):
    name = "bible/" + name
    assets[name] = root/(name+".html")
for name in ("bible","constitution","constitution/origins","constitution/brazil","constitution/correlation","constitution/method","pages"):
    assets[name] = root/(name+".html")
for name in ("README.md","manuscripts.md","research/editions/61-Mt.txt","data/passages.json",
             "docs/METHOD.md","scripts/bundle.py","private/README.md","raw/review/phone.png",
             "wrangler.jsonc","_headers","_redirects","bible/books/not-a-book","bible/church/person/unknown","constitution/unknown",
             "api/church/current.json","api/church/sources.zip","api/church/publish"):
    assets[name] = None
with ThreadPoolExecutor(4) as pool:
    list(pool.map(check, assets.keys(), assets.values()))
