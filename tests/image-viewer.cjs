const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const path = require("./path.cjs");
const base = process.env.BABEL_URL || "http://localhost:8787/";

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const [width, lang, offline] of [
      [1280, "en", false],
      [375, "pt", false],
      [390, "pt", true],
    ]) {
      const page = await browser.newPage({
        viewport: { width, height: 850 },
        colorScheme: width === 375 ? "light" : "dark",
      });
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("popup", () => errors.push("Unexpected new tab"));
      page.setDefaultTimeout(6000);
      async function visit(route) {
        const file = route.startsWith("/bible") ? "bible" : "constitution";
        const root = offline
          ? pathToFileURL(process.cwd() + "/public/" + file + ".html").href
          : base;
        await page.goto(path(root, route, lang));
        await page.evaluate(() => document.fonts.ready);
      }
      let count = 0;
      async function preview(link) {
        const url = page.url();
        const src = await link.evaluate((a) => a.href);
        await link.scrollIntoViewIfNeeded();
        const y = await page.evaluate(() => scrollY);
        if (count === 0) await link.press("Enter");
        else await link.click();
        const dialog = page.locator("dialog.image-viewer[open]");
        const img = dialog.locator("img");
        assert.equal(
          await img.evaluate(async (el) => {
            await el.decode();
            return el.src;
          }),
          src,
        );
        const initial = await img.boundingBox();
        assert(initial.width <= width && initial.height <= 850);
        const controls = dialog.locator("button");
        assert.equal(
          await controls.last().getAttribute("aria-label"),
          lang === "en" ? "Close" : "Fechar",
        );
        await controls.first().click();
        assert((await img.boundingBox()).width > initial.width);
        await img.click();
        assert.equal((await img.boundingBox()).width, initial.width);
        if (count % 3 === 0) await page.keyboard.press("Escape");
        else if (count % 3 === 1) await page.mouse.click(2, 2);
        else await controls.last().click();
        await page.waitForSelector(".image-viewer", { state: "detached" });
        assert.equal(page.url(), url);
        assert.equal(await page.evaluate(() => scrollY), y);
        assert(await link.evaluate((a) => document.activeElement === a));
        count++;
      }
      await visit("/constitution/origins");
      const photos = page.locator(".origins .folio");
      assert.equal(await photos.count(), 4);
      for (const link of await photos.all()) await preview(link);
      assert.equal(
        await page.locator('figcaption a[target="_blank"]').count(),
        3,
      );
      await visit("/bible/manuscripts/psalm-110");
      for (const link of await page.locator(".fragment").all())
        await preview(link);
      for (const suffix of ["", "/john-1-34", "/matthew-6-13"]) {
        await visit("/bible/manuscripts" + suffix);
        await preview(page.locator(".folio-links a").first());
      }
      await visit("/bible/translations/metanoia?editions=pt");
      for (const i of [0, 1]) {
        await page.click('[data-act="node:PorAlmeida:' + i + '"]');
        await preview(page.locator("a.detail"));
      }
      assert.equal(count, 11);
      assert.deepEqual(errors, []);
      console.log(
        width,
        lang,
        offline ? "offline" : "online",
        count,
        "image previews passed",
      );
      await page.close();
    }
  } finally {
    await browser.close();
  }
})();
