# Publishing Babel

[The live site](https://babel.tokens4humanity.com/) uses Cloudflare Workers Static Assets. [wrangler.jsonc](../wrangler.jsonc) publishes only [public/](../public/) and binds the custom domain. The workers.dev and preview URLs are disabled. The release is manual. Opening a pull request or pushing a commit does not change production.

Every file committed to this repository is visible on GitHub. The public directory separates the site from development files. The generated library.js includes the selected data, commentary and model output that the browser uses. Confidential notes belong in the ignored private/ directory or separate private storage. The research/ directory holds archived editions, scans and review packets. The raw/ directory contains the working cache and screenshots. Both and the root manuscripts.md index stay outside the deployed site.

## Page indexing

The [page directory](https://babel.tokens4humanity.com/pages) and [sitemap](https://babel.tokens4humanity.com/sitemap.xml) come from one route list in [pages.mjs](../scripts/pages.mjs). Run `node scripts/pages.mjs` with Node 22 or newer after rebuilding the data. Wrangler runs the generator before deployment. Commit the public homepage, sitemap, robots file and AI guidance. Other generated HTML is ignored by Git and rebuilt locally. Keep the offline entry point at public/index.html.

The build renders the initial English HTML for readers and crawlers using the same research records as the browser. Each canonical path gets a title, description, canonical link and matching social tags. The [metadata definitions](../public/metadata.js) describe pages and disambiguate similarly named records. Site language, editions, temporary verse lookups, map filters and sort choices share the canonical URL of the underlying research page.

Use ordinary links for public routes. Keep fragments for in-page targets. Old shared fragment links are migrated by [the browser](../public/routes.js) because the fragment never reaches the server. Missing paths return HTTP 404. See [Google’s guidance on JavaScript navigation](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics) and [Cloudflare HTML handling](https://developers.cloudflare.com/workers/static-assets/routing/advanced/html-handling/).

Use the [project skill](../.agents/skills/babel-indexing/SKILL.md) and [commit hook](../.githooks/pre-commit) to check a staged snapshot. The [workflow](../.github/workflows/indexing.yml) checks pushed changes and pull requests. The check runs without deployment credentials. The [AI guide](../public/llms.txt) also appears at /llm.txt.

## Release from the repository root

Use an authenticated Cloudflare account with access to the project and domain. Wrangler 4.177.0 was used for the initial release. Add --profile followed by your profile name to the Wrangler commands if you use named profiles. Keep credentials outside Git.

~~~sh
python3 scripts/bundle.py
python3 tests/check.py
node scripts/pages.mjs
node scripts/pages.mjs --check
node tests/browser.cjs
git status --short
npx wrangler@4.177.0 deploy --dry-run
~~~

Review the public files, including untracked files. Confirm the bundled evidence is suitable for redistribution. Check the hostname and inspect the screenshots under raw/review/. For the Chrome dependency, see [the testing instructions](../README.md#reproduce-the-research).

~~~sh
npx wrangler@4.177.0 deploy
python3 tests/live.py
BABEL_URL=https://babel.tokens4humanity.com/ node tests/indexing.cjs
BABEL_URL=https://babel.tokens4humanity.com/ node tests/browser.cjs
~~~

The live check compares the served assets with the local release and checks that research paths return 404. Save the Cloudflare version ID for rollback. To restore a previous version, use the deployment history for the babel Worker, then rerun the live checks against the corresponding checkout.

See the Cloudflare documentation for [static assets](https://developers.cloudflare.com/workers/static-assets/get-started/), [custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) and [response headers](https://developers.cloudflare.com/workers/static-assets/headers/).

## Film playback

The browser loads [the film](https://babel.tokens4humanity.com/Babel.mp4) or the [chart tour](https://babel.tokens4humanity.com/Church.mp4) when someone opens the corresponding URL. The [Worker](../scripts/video.mjs) handles both paths first. It streams single byte ranges so that playback can start at any point in browsers that rely on HTTP 206. The only asset directory remains public/. See [selective routing](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/) and [FixedLengthStream](https://developers.cloudflare.com/workers/runtime-apis/streams/transformstream/#fixedlengthstream).

Run `node tests/video.mjs` before deployment. After deployment, check the video response with `curl --range 10-19 -D - -o /dev/null https://babel.tokens4humanity.com/Babel.mp4` and confirm HTTP 206. Seek to 0:19, 0:36 and 2:07 in a browser to check the correction, the swipe and the closing invitation.

When replacing public/Babel.mp4 or public/Church.mp4, update FILM_BYTES or CHURCH_BYTES respectively in wrangler.jsonc to match its length in bytes. The asset binding may omit Content-Length. The video test checks this fallback against the local file.
