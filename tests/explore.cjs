const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const home =
  process.env.BABEL_URL ||
  pathToFileURL(process.cwd() + "/public/index.html").href;
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const p = await browser.newPage({ locale: "en-US" }),
      errors = [];
    p.setDefaultTimeout(5000);
    p.on("pageerror", (err) => errors.push(String(err)));
    fs.mkdirSync("raw/review", { recursive: true });
    for (const [width, lang] of [
      [1280, "en"],
      [375, "pt"],
      [320, "en"],
      [780, "pt"],
    ]) {
      await p.setViewportSize({ width, height: width > 900 ? 910 : 815 });
      const shot = async (n) => {
        await p.evaluate(() => document.fonts.ready);
        await p.waitForTimeout(100);
        await p.screenshot({ path: "raw/review/" + n + width + ".png" });
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          n + width,
        );
      };
      await p.goto(home + "?lang=" + lang + "#evidence");
      await p.waitForSelector(".papyrus img");
      assert(
        await p.locator(".papyrus img").evaluate((x) => x.naturalWidth === 600),
      );
      await shot("evidence");
      await p.locator(".expansion summary").click();
      assert(await p.locator(".expansion details p").first().isVisible());
      await p.locator(".papyrus-image").scrollIntoViewIfNeeded();
      await shot("expansion");
      await p.locator(".trail details summary").nth(1).click();
      assert.equal(await p.locator(".trail details[open] a").count(), 4);
      await p
        .locator(".trail h2")
        .first()
        .evaluate((x) => x.scrollIntoView());
      await shot("trail");
      await p.locator("nav a[href='#books']").click();
      await p.waitForSelector(".book-group");
      await shot("books");

      for (const [code, n] of [
        ["torah", 5],
        ["tanakh", 24],
        ["protestant", 66],
        ["catholic", 73],
      ]) {
        await p.locator('.shelf a[href^="#books/' + code + '"]').click();
        await p.waitForFunction(
          (count) =>
            document.querySelectorAll(".book-group a").length === count,
          n,
        );
        if (code === "tanakh") {
          await p.locator('a[href="#books/tanakh/twelve"]').click();
          await p.waitForSelector(".book-parts");
          assert.equal(await p.locator(".book-parts a").count(), 12);
          await p.locator(".book-parts a").last().click();
          await p.locator("#book-detail").evaluate((x) => x.scrollIntoView());
          await shot("twelve");
        }
        if (code === "protestant") {
          await p.waitForFunction(() =>
            document
              .querySelector(".book-group [aria-current]")
              .href.endsWith("/mal"),
          );
        }
      }
      await p.locator('a[href="#books/catholic/tob"]').click();
      await p.waitForFunction(
        () => document.querySelectorAll(".opening").length === 3,
      );
      await p.locator("#book-detail").evaluate((x) => x.scrollIntoView());
      await shot("tob");
      await p.locator('[data-act="openingSeries"]').selectOption("pt");
      assert.equal(await p.locator(".opening").count(), 0);
      if (width <= 700) await p.locator(".back-index").click();
      await p.locator('a[href="#books/catholic/dan"]').click();
      await p.waitForFunction(
        () =>
          document.querySelector("#book-detail h2").textContent === "Daniel",
      );
      await p.locator("#book-detail").evaluate((x) => x.scrollIntoView());
      assert.equal(await p.locator(".opening").count(), 2);
      await shot("dan");
      await p.locator('[data-act="openingSeries"]').selectOption("en");
      assert.equal(await p.locator(".opening").count(), 5);
      await p.locator("nav a[href='#evidence']").click();
      await p.locator(".trail .explore-link").click();
      await p.waitForSelector(".usage[open]");
      assert.equal(await p.locator(".usage article").count(), 4);
      await p.locator(".usage").evaluate((x) => x.scrollIntoView());
      await shot("christ-detail");
      await p.goto(home + "?lang=" + lang + "&topic=god");
      await p.locator(".explore-link").first().click();
      await p.waitForSelector(".psalm");
      for (const [i, word] of ["YHWH", "la’adoni", "Adonai"].entries()) {
        await p.locator('[data-act="psalmLine:' + i + '"]').click();
        await p.evaluate(() =>
          Promise.all(
            [...document.querySelectorAll(".fragment img")].map((x) =>
              x.decode(),
            ),
          ),
        );
        assert.equal(
          await p.locator(".keyline strong").first().innerText(),
          word,
        );
        assert.equal(await p.locator(".fragment").count(), 2);
        if (width <= 700)
          await p.locator(".psalm .tabs").evaluate((x) => x.scrollIntoView());
        await shot("psalm-" + i + "-");
      }
      await p.locator(".psalm details summary").first().click();
      await p.locator(".psalm .citations summary").click();
      assert((await p.locator(".psalm .citations a").count()) >= 8);
      await p.locator('[data-act="w:2"]').click();
      await p.waitForSelector(".folio");
      await p.locator('[data-act="psalm"]').click();
      await p.waitForSelector(".psalm");
    }
    assert.deepEqual(errors, []);
    console.log(
      "Evidence, book connections, edition samples and topic links passed",
    );
  } finally {
    await browser.close();
  }
})();
