"""Verify the deployed static release and the boundary of the public directory."""
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import urlopen

host = "https://babel.tokens4humanity.com/"
root = Path("public")
for path in sorted(root.rglob("*")):
    if not path.is_file() or path.name == "_headers":
        continue
    url = host if path.name == "index.html" else host + path.relative_to(root).as_posix()
    with urlopen(url, timeout=20) as response:
        assert response.status == 200 and response.read() == path.read_bytes(), url
        assert response.headers["X-Content-Type-Options"] == "nosniff", url
        print("Verified", url)

for item in ("README.md", "manuscripts.md", "research/editions/61-Mt.txt", "data/passages.json", "docs/METHOD.md", "scripts/bundle.py",
             "private/README.md", "raw/review/phone.png", "wrangler.jsonc", "_headers"):
    try:
        with urlopen(host + item, timeout=20):
            raise AssertionError(f"Unexpected public path {item}")
    except HTTPError as error:
        if error.code != 404:
            raise
        print("404", item)
