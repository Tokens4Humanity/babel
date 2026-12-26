const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const home =
  (process.env.BABEL_URL && new URL("/bible", process.env.BABEL_URL).href) ||
  require("node:url").pathToFileURL(process.cwd() + "/public/bible.html").href;
require("node:fs").mkdirSync("raw/review", { recursive: true });

(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    for (const [width, lang] of [
      [1280, "en"],
      [390, "pt"],
      [320, "en"],
      [1181, "pt"],
    ]) {
      const p = await b.newPage({
        viewport: { width, height: 900 },
        colorScheme: "dark",
      });
      p.setDefaultTimeout(9000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      await p.goto(home + "?lang=" + lang, { waitUntil: "domcontentloaded" });
      const control = p.getByRole("switch", {
        name: lang === "en" ? "Dark mode" : "Modo escuro",
      });
      const check = async (dark) => {
        await p.waitForSelector(
          'html[data-theme="' + (dark ? "dark" : "light") + '"]',
        );
        assert.equal(await control.getAttribute("aria-checked"), String(dark));
      };
      const shot = async (name) => {
        await p.evaluate(() => document.fonts.ready);
        await p.waitForTimeout(170);
        await p.screenshot({ path: "raw/review/" + name + width + ".png" });
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          name + width,
        );
        assert.deepEqual(errors, []);
      };
      await check(true);
      await shot("night");
      await p.emulateMedia({ colorScheme: "light" });
      await check(false);
      await shot("day");
      await control.press("Space");
      await check(true);
      await p.reload({ waitUntil: "domcontentloaded" });
      await check(true);
      if (width === 390 || width === 1280) {
        for (const tab of [
          "books",
          "authors",
          "evidence",
          "manuscripts",
          "connections",
          "prayers",
          "homily",
          "sources",
          "church",
          "church/history",
        ]) {
          await p.evaluate((t) => Site.visit("/bible/" + t), tab);
          await p.waitForTimeout(120);
          if (tab === "church") await p.waitForSelector(".org-pope");
          await check(true);
          await shot("night" + tab.replace("/", ""));
        }
        await p.evaluate(() =>
          document.querySelector("footer").scrollIntoView(),
        );
        await shot("nightfoot");
      }
      await control.click();
      await check(false);
      await p.emulateMedia({ colorScheme: "dark" });
      await p.reload({ waitUntil: "domcontentloaded" });
      await check(false);
      await p.close();
      console.log("OK", width, lang);
    }
  } finally {
    await b.close();
  }
})();
