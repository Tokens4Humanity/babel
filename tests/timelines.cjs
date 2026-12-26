const pageURL = require("./path.cjs");
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const home =
  process.env.BABEL_URL ||
  require("node:url").pathToFileURL(process.cwd() + "/public/bible.html").href;
require("node:fs").mkdirSync("raw/review", { recursive: true });
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    for (const [width, lang, colorScheme] of [
      [1280, "en", "light"],
      [375, "pt", "dark"],
      [320, "en", "light"],
    ]) {
      const p = await b.newPage({
        viewport: { width, height: 900 },
        colorScheme,
      });
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(5000);
      await p.goto(pageURL(home, "/bible/origins", lang), {
        waitUntil: "domcontentloaded",
      });
      const shot = async (n) => {
        await p.evaluate(() => document.fonts.ready);
        await p.screenshot({ path: "raw/review/" + n + width + ".png" });
      };
      for (const t of [
        "origins",
        "homily/history",
        "homily/preaching",
        "church/history",
        ...[
          "pater",
          "apostles",
          "nicene",
          "gloria",
          "confiteor",
          "ave",
          "rosary",
          "angelus",
          "memorare",
          "michael",
        ].map((k) => "prayers/" + k),
      ]) {
        await p.evaluate((t) => {
          Site.visit("/bible/" + t);
        }, t);
        await p.waitForTimeout(100);
        await p.waitForSelector(".history-pair");
        const id = t.replace("/", "");
        const items = p.locator(".history-pair");
        const count = await items.count();
        assert(count >= 3);
        const first = await items.first().getAttribute("id");
        assert.equal(
          await p.locator(".history-pair .stage").count(),
          count * 2,
        );
        assert.equal(
          await p.locator(".history-pair details:has(a)").count(),
          count,
        );
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          t,
        );
        if (!t.startsWith("prayers/") || /pater|nicene|michael/.test(t))
          await shot("timeline" + id);
        await p.selectOption("#history-order", "new");
        assert.notEqual(await items.first().getAttribute("id"), first);
        await items.first().locator("summary").click();
        assert(
          await items.first().locator("details[open] a").first().isVisible(),
        );
        if (t === "prayers/pater") {
          await shot("france");
          await p.click(".prayer-context summary");
          assert(await p.locator(".prayer-context a").first().isVisible());
          await shot("prayercontext");
        }
        if (t === "homily/history") {
          await p.selectOption("#history-topic", "1973");
          assert.equal(await items.count(), 5);
          await shot("massfiltered");
          assert.equal(await p.locator("[data-speech]").count(), 10);
        }
        assert.deepEqual(errors, []);
      }
      console.log("Paired histories passed", width);
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
