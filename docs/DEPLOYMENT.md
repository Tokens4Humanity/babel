# Publishing Babel

[The live site](https://babel.tokens4humanity.com/) uses Cloudflare Workers Static Assets. [wrangler.jsonc](../wrangler.jsonc) publishes only [public/](../public/) and binds the custom domain. The workers.dev and preview URLs are disabled. The release is manual. Opening a pull request or pushing a commit does not change production.

Every file committed to this repository is visible on GitHub. The public directory separates the site from development files. The generated library.js includes the selected data, commentary and model output that the browser uses. Confidential notes belong in the ignored private/ directory or separate private storage. The raw/ directory contains local downloads, review packets and screenshots. Neither directory is deployed.

## Release from the repository root

Use an authenticated Cloudflare account with access to the project and domain. Wrangler 4.177.0 was used for the initial release. Add --profile followed by your profile name to the Wrangler commands if you use named profiles. Keep credentials outside Git.

~~~sh
python3 scripts/bundle.py
python3 tests/check.py
node tests/browser.cjs
git status --short
npx wrangler@4.177.0 deploy --dry-run
~~~

Review the public files, including untracked files. Confirm the bundled evidence is suitable for redistribution. Check the hostname and inspect the screenshots under raw/review/. For the Chrome dependency, see [the testing instructions](../README.md#reproduce-the-research).

~~~sh
npx wrangler@4.177.0 deploy
python3 tests/live.py
BABEL_URL=https://babel.tokens4humanity.com/ node tests/browser.cjs
~~~

The live check compares the served assets with the local release and checks that research paths return 404. Save the Cloudflare version ID for rollback. To restore a previous version, use the deployment history for the babel Worker, then rerun the live checks against the corresponding checkout.

See the Cloudflare documentation for [static assets](https://developers.cloudflare.com/workers/static-assets/get-started/), [custom domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/) and [response headers](https://developers.cloudflare.com/workers/static-assets/headers/).
