# Publishing Babel

[The live site](https://babel.tokens4humanity.com/) uses Cloudflare Workers Static Assets. [wrangler.jsonc](../wrangler.jsonc) publishes only [public/](../public/) and binds the custom domain. The workers.dev and preview URLs are disabled. The release is manual. Opening a pull request or pushing a commit does not change production.

Every file committed to this repository is visible on GitHub. The public directory separates the site from development files. The generated library.js includes the selected data, commentary and model output that the browser uses. Confidential notes belong in the ignored private/ directory or separate private storage. The research/ directory holds archived editions, scans and review packets. The raw/ directory contains the working cache and screenshots. Both and the root manuscripts.md index stay outside the deployed site.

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

## Film playback

The browser loads [the film](https://babel.tokens4humanity.com/Babel.mp4) only when someone opens its URL. The [Worker](../scripts/video.mjs) handles that path first. It streams single byte ranges so that playback can start at any point in browsers that rely on HTTP 206. The only asset directory remains public/. See [selective routing](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/) and [FixedLengthStream](https://developers.cloudflare.com/workers/runtime-apis/streams/transformstream/#fixedlengthstream).

Run `node tests/video.mjs` before deployment. After deployment, check the video response with `curl --range 10-19 -D - -o /dev/null https://babel.tokens4humanity.com/Babel.mp4` and confirm HTTP 206. Seek to 0:19, 0:36 and 2:07 in a browser to check the correction, the swipe and the closing invitation.

When replacing public/Babel.mp4, update FILM_BYTES in wrangler.jsonc to match its length in bytes. The asset binding may omit Content-Length. The video test checks this fallback against the local file.
