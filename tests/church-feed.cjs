const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const path = require("./path.cjs");
const host = process.env.BABEL_URL || "http://localhost:8787/";
const fs = require("node:fs");
fs.mkdirSync("raw/review", { recursive: true });
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    for (const [width, lang, offline] of [
      [1280, "en", false],
      [390, "pt", false],
      [390, "en", true],
    ]) {
      const p = await b.newPage({
        viewport: { width, height: 900 },
        colorScheme: width === 390 ? "dark" : "light",
      });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      let calls = 0,
        bundled = 0;
      await p.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (url.origin !== new URL(host).origin) {
          errors.push(url.href);
          return route.abort();
        }
        if (url.pathname === "/personnel.js") bundled++;
        if (url.pathname === "/api/church/records") {
          calls++;
          if (offline) return route.fulfill({ status: 503, body: "" });
        }
        return route.continue();
      });
      await p.goto(path(host, "/church", lang), {
        waitUntil: "domcontentloaded",
      });
      await p.waitForSelector(".org-pope");
      await p.click(".org-facts summary");
      const date = await p.locator("#org-date").innerText();
      assert.match(date, offline ? /Offline edition/ : / UTC$/);
      assert.equal(
        await p.evaluate(() => document.body.scrollWidth <= innerWidth),
        true,
      );
      await p.screenshot({
        path: "raw/review/refresh-" + width + "-" + lang + ".png",
      });
      await p.evaluate(() => Site.visit("/church/changes"));
      await p.waitForSelector(".notice-row");
      assert.equal(calls, 1);
      assert.equal(bundled, Number(offline));
      assert.deepEqual(errors, []);
      console.log(width, lang, date);
      await p.close();
    }
  } finally {
    await b.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
