---
name: babel-indexing
description: Maintain Babel’s public page URLs, crawler-readable HTML, per-page metadata and sitemap. Use before each Babel commit, and when adding research records, routes, navigation or deployment changes.
---

# Babel indexing

Work from the repository root. Read the relevant changes, including staged research data.

1. Give each distinct research page a stable path and a real link. Use fragments only for targets inside the current page. Preserve existing inbound links through `public/routes.js` or `public/_redirects`. Keep transient filters and ordering out of the sitemap.
2. Check the first HTML response. A reader without JavaScript needs meaningful content, sources and links. Keep page definitions in `public/metadata.js` and the route enumeration in `scripts/pages.mjs` synchronized. Use the actual subject, evidence and location to distinguish similar records. Never append arbitrary IDs just to pass uniqueness checks.
3. Rebuild changed research with `python3 scripts/bundle.py` and refresh the source register with `python3 scripts/catalog.py` when needed. Run `node scripts/pages.mjs`. Inspect the changes in the public homepage, sitemap, robots file and AI guidance. Commit those files with their sources. Other generated HTML is rebuilt by Wrangler.
4. Before each commit run `node scripts/pages.mjs --check`. Resolve missing routes, stale files, duplicate titles or descriptions, invalid links and conflicting canonical URLs at their source. Use `git config --local core.hooksPath .githooks` on a fresh checkout without an existing custom hook setup.
5. For navigation or template changes, run `BABEL_URL=http://localhost:8787/ node tests/indexing.cjs` against a running Wrangler preview. Check direct loads, reloads, browser history and in-page anchors. Capture and inspect desktop and mobile screenshots. Check the deployed URLs after an authorized release. Report what you tested and any gaps. Indexing decisions belong to search engines.
