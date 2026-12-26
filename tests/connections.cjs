const pageURL = require("./path.cjs");
const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const home =
  process.env.BABEL_URL ||
  pathToFileURL(process.cwd() + "/public/bible.html").href;
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  fs.mkdirSync("raw/review", { recursive: true });
  try {
    for (const [width, lang] of [
      [1280, "en"],
      [375, "pt"],
      [320, "en"],
      [800, "pt"],
    ]) {
      const p = await browser.newPage({
        viewport: { width, height: width > 900 ? 960 : 840 },
        hasTouch: width < 600,
      });
      p.setDefaultTimeout(12000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      const link = (path) => pageURL(home, path, lang);
      const shot = async (n) => {
        await p.evaluate(() => document.fonts.ready);
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          n,
        );
        await p.screenshot({ path: "raw/review/" + n + width + ".png" });
      };
      const ready = () => p.waitForSelector(".passage-pair p");
      await p.goto(link("/bible/books"));
      await p.locator('.book-heading [href="/bible/connections"]').click();
      await ready();
      const select = await p.locator("#xref-level").elementHandle();
      assert.equal(await select.inputValue(), "-1");
      assert.equal(
        await p.locator('#xref-until option[value="-500"]').textContent(),
        lang === "en" ? "500 BC" : "500 AC",
      );
      assert.equal(
        await p.locator('#xref-until option[value="50"]').textContent(),
        lang === "en" ? "50 AD" : "50 DC",
      );
      assert.equal(await p.locator("#xref-level option").count(), 7);
      await p.selectOption("#xref-level", "1");
      await ready();
      assert(
        await select.evaluate(
          (el) => el === document.querySelector("#xref-level"),
        ),
      );
      assert.match(await p.locator(".arc-count").textContent(), /^37\D/);
      await shot("review");
      await p.selectOption("#xref-level", "-1");
      await ready();
      assert.match(await p.locator(".arc-count").textContent(), /314[.,]921/);
      assert.equal(await p.locator("#xref-book option").count(), 67);
      await shot("xref");
      await p.locator("#xref-book").selectOption("0");
      await p.locator("#xref-ch").selectOption("0");
      await p.locator("#xref-v").selectOption("0");
      await ready();
      assert.match(await p.locator(".arc-count").textContent(), /^62/);
      const first = await p.locator(".passage-pair").innerText();
      assert.match(first, /1:1–3/);
      await p.locator(".map-filter").evaluate((x) => x.scrollIntoView());
      await shot("genesis");
      await p.locator("#next-arc").click();
      assert.notEqual(await p.locator(".passage-pair").innerText(), first);
      await p.locator("#prev-arc").click();
      assert.equal(await p.locator(".passage-pair").innerText(), first);
      await p.locator("#xref-dest").selectOption("42");
      assert(await p.locator("#next-arc").isDisabled());
      assert(
        await p.evaluate(
          () =>
            Site.path() === "/bible/connections/gen" &&
            Site.params().get("to") === "john" &&
            Site.params().get("verse") === "1",
        ),
      );
      await p.reload();
      await ready();
      assert.equal(await p.locator(".passage-pair").innerText(), first);
      await p
        .locator("#read-edition")
        .selectOption(lang === "pt" ? "KJV" : "PorBLivre");
      await ready();
      assert.notEqual(await p.locator(".passage-pair").innerText(), first);
      await p.locator("#xref-dest").selectOption("7");
      await p.waitForSelector(".no-map");
      await p.locator("#xref-reset").click();
      await ready();
      const canvas = p.locator("#arc-canvas");
      const box = await canvas.boundingBox();
      const tap = (x, y) =>
        canvas[width < 600 ? "tap" : "click"]({
          position: { x: box.width * x, y: box.width * y },
        });
      await tap(0.51, 0.21);
      await p.waitForSelector("#arc-highlight path");
      assert(
        await p.evaluate(
          () => Site.path() !== "/bible/connections" || Site.params().has("position"),
        ),
      );
      await shot("chosen");
      await tap(0.5, 0.49);
      assert.equal(await p.locator("#xref-book").inputValue(), "18");
      for (const path of ["matt/4/4/deut", "deut/8/3/matt"]) {
        await p.goto(
          link(
            "/bible/connections/" +
              path.replace(
                /(\w+)\/(\d+)\/(\d+)\/(\w+)/,
                "$1?chapter=$2&verse=$3&to=$4",
              ),
          ),
        );
        await p.waitForSelector('.link-note a[href$="MAT04.htm#V4"]');
        await ready();
        assert.equal(
          await p.locator(".arc-count").innerText(),
          lang === "pt" ? "1\nreferência" : "1\nreference",
        );
        assert.deepEqual(
          await p.locator(".passage-pair h3").allTextContents(),
          lang === "pt"
            ? ["Mateus 4:4", "Deuteronômio 8:3"]
            : ["Matthew 4:4", "Deuteronomy 8:3"],
        );
        await p.locator(".map-filter").evaluate((x) => x.scrollIntoView());
        await shot("citation");
      }
      await p.locator('.passage-pair [href="/bible/interpret/matt/4/4"]').click();
      await p.locator("#reading .citations summary").click();
      await p.waitForSelector('a[href*="questions/63937"]');
      assert.equal(
        await p.locator("nav a.on").getAttribute("href"),
        "/bible/connections",
      );
      await p.goto(link("/bible/connections/gen?chapter=3&verse=15&to=luke"));
      await p.waitForFunction(() =>
        document
          .querySelector(".passage-pair h3")
          ?.textContent.endsWith("3:15"),
      );
      assert.match(
        await p.locator(".link-note").first().innerText(),
        /Editorial|editorial/,
      );
      assert.match(
        await p.locator(".passage-pair h3").last().innerText(),
        /10:19/,
      );
      await p.goto(link("/bible/connections/3john?chapter=1&verse=15"));
      await ready();
      assert.match(
        await p.locator(".passage-pair").innerText(),
        /no separate|sem versículo/,
      );
      await p.locator(".map-notes summary").click();
      await shot("references");
      await p.locator(".book-heading a").click();
      await p.waitForSelector(".book-group");
      await p.locator('#book-detail a[href="/bible/connections/gen"]').click();
      await ready();
      assert.equal(await p.locator("#xref-book").inputValue(), "0");
      assert.deepEqual(errors, []);
      console.log(width, lang, "passed");
      await p.close();
    }
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
