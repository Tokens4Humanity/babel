const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const path = require("./path.cjs");
const { pathToFileURL } = require("node:url");
const fs = require("node:fs");
const home = process.env.BABEL_URL || "http://localhost:8787/";
fs.mkdirSync("raw/review", { recursive: true });
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const [root, width] of [
      [home, 1366],
      [pathToFileURL(process.cwd() + "/public/bible.html").href, 390],
    ]) {
      const page = await browser.newPage({
        viewport: { width, height: 960 },
        colorScheme: width === 390 ? "dark" : "light",
      });
      const external = [],
        errors = [];
      const local = root.startsWith("file:");
      await page.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (
          local ? url.protocol !== "file:" : url.origin !== new URL(root).origin
        ) {
          external.push(url.href);
          return route.abort();
        }
        return route.continue();
      });
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("requestfailed", (r) => {
        if (
          r.resourceType() === "image" &&
          !r.failure().errorText.includes("ERR_ABORTED")
        )
          errors.push(r.url());
      });
      await page.goto(path(root, "/bible/church", local ? "pt" : "en"), {
        waitUntil: "domcontentloaded",
      });
      await page.locator(".org-pope img").waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.evaluate(() =>
        document.querySelector(".org-pope img").decode(),
      );
      await page.screenshot({
        path: "raw/review/local-people" + width + ".png",
      });
      const images = await page.evaluate(() => [
        ...new Set(
          [
            ...PERSONNEL.cardinals,
            ...Object.values(BABEL["church-photos"]),
          ].map((p) => p.image),
        ),
      ]);
      assert.equal(
        images.length,
        Object.keys(require("../data/church-images.json")).length,
      );
      for (let i = 0; i < images.length; i += 8)
        await page.evaluate(
          async (list) =>
            Promise.all(
              list.map(async (src) => {
                if (!src.startsWith("assets/church/")) throw Error(src);
                const img = new Image();
                img.src = Site.asset(src);
                await img.decode();
                if (img.naturalWidth === 0) throw Error(src);
              }),
            ),
          images.slice(i, i + 8),
        );
      for (const [url, selector] of [
        ["church/parish/ihm", ".staff-grid img"],
        ["church/parish/mogi", ".facade img"],
        ["manuscripts", ".page-base img"],
        ["manuscripts/psalm-110", ".fragment img"],
      ]) {
        await page.evaluate((url) => Site.visit("/bible/" + url), url);
        await page.locator(selector).first().waitFor();
        await page.locator(selector).evaluateAll((imgs) =>
          Promise.all(
            imgs.map((el) => {
              el.loading = "eager";
              return el.decode();
            }),
          ),
        );
        await page.screenshot({
          path: "raw/review/local-" + url.split("/").pop() + width + ".png",
        });
      }
      assert.deepEqual(external, []);
      assert.deepEqual(errors, []);
      console.log(
        width,
        images.length,
        "Church images decoded plus manuscript checks, no external requests",
      );
      await page.close();
    }
  } finally {
    await browser.close();
  }
})();
