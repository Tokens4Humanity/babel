const pageURL = require("./path.cjs");
const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const home =
  process.env.BABEL_URL ||
  pathToFileURL(process.cwd() + "/public/bible.html").href;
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
      await p.goto(pageURL(home, "/bible/evidence", lang));
      await p.waitForSelector(".papyrus img");
      assert(
        await p.locator(".papyrus img").evaluate((x) => x.naturalWidth === 600),
      );
      assert(
        (await p.locator(".papyrus figcaption").innerText()).includes(
          lang === "en" ? "200 AD" : "200 DC",
        ),
      );
      await shot("evidence");
      await p.locator(".expansion summary").click();
      assert(await p.locator(".expansion details p").first().isVisible());
      await p.locator(".papyrus-image").scrollIntoViewIfNeeded();
      await shot("expansion");
      await p.locator(".trail details summary").nth(1).click();
      assert((await p.locator(".trail details[open] a").count()) >= 4);
      await p
        .locator(".trail h2")
        .first()
        .evaluate((x) => x.scrollIntoView());
      await shot("trail");
      await p.locator("nav a[href='/bible/books']").click();
      await p.waitForSelector(".book-group");
      await shot("books");
      assert.equal(await p.locator(".book-group a").count(), 24);
      await p.locator('[data-act="sortBooks:order"]').click();
      assert.equal(await p.locator(".book-group").count(), 3);
      await p.locator("#find-book").fill("mal");
      const match = p.locator('.book-group a[href$="/twelve/mal"]');
      await match.click();
      await p.waitForSelector('.book-parts [aria-current][href$="/mal"]');
      await p.locator('[data-act="sortBooks:date"]').click();
      await p.locator("#find-book").fill("xyz");
      assert(await p.locator(".book-scroll p").isVisible());
      await p.locator("#find-book").fill("");
      await p.locator('a[href="/bible/books/tanakh/dan"]').click();
      await p.waitForSelector(".book-trail .carbon");
      assert.match(await p.locator(".book-trail .carbon").innerText(), /4Q114/);
      assert.match(
        await p.locator(".book-trail .composition").innerText(),
        lang === "en" ? /167–164 BC/ : /167–164 AC/,
      );
      assert.match(
        await p.locator(".book-trail .copy").first().innerText(),
        /129r–141r/,
      );
      await p.locator("#book-detail").evaluate((x) => x.scrollIntoView());
      await p.locator(".composition summary").click();
      assert(await p.locator(".composition .refs a").first().isVisible());
      await shot("chronology");
      const pickers = p.locator(".record-selectors select");
      const target = await p
        .locator(".book-trail .copy")
        .first()
        .getAttribute("data-record");
      await pickers.last().selectOption(target);
      assert(await p.locator(".book-trail .copy").first().isVisible());
      assert.equal(await p.locator(".book-trail .stage:visible").count(), 2);
      await shot("bookcomparison");

      for (const [code, n] of [
        ["torah", 5],
        ["tanakh", 24],
        ["protestant", 66],
        ["catholic", 73],
      ]) {
        await p.locator('.shelf a[href^="/bible/books/' + code + '"]').click();
        await p.waitForFunction(
          (count) =>
            document.querySelectorAll(".book-group a").length === count,
          n,
        );
        if (code === "tanakh") {
          await p.locator('a[href="/bible/books/tanakh/twelve"]').click();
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
      assert.equal(
        await p
          .locator('.book-group [href$="/wis"] > span:last-child')
          .innerText(),
        lang === "en" ? "30 BC–40 AD" : "30 AC–40 DC",
      );
      if (width === 375 || width === 1280) {
        const failed = await p.evaluate(async () => {
          const failures = [];
          for (const id of Object.keys(window.BABEL["book-dates"])) {
            const path = "/bible/books/catholic/" + id;
            if (Site.path() !== path) Site.visit(path);
            const current = document.querySelector(
              ".book-group [aria-current]",
            );
            if (
              current.pathname !== path ||
              current.firstElementChild.textContent !==
                document.querySelector("#book-detail h2").textContent ||
              !document.querySelector(
                '.book-trail .copy a[href*="searcharchives.bl.uk"]',
              ) ||
              !document.querySelector(".book-trail .composition a") ||
              !document.querySelector(".book-trail .decree") ||
              document.documentElement.scrollWidth > innerWidth
            )
              failures.push(id);
          }
          return failures;
        });
        assert.deepEqual(failed, []);
      }
      await p.locator('a[href="/bible/books/catholic/tob"]').click();
      await p.waitForFunction(
        () => document.querySelectorAll(".opening").length === 3,
      );
      await p.locator("#book-detail").evaluate((x) => x.scrollIntoView());
      await shot("tob");
      await p.locator('[data-act="openingSeries"]').selectOption("pt");
      assert.equal(await p.locator(".opening").count(), 0);
      if (width <= 700) await p.locator(".back-index").click();
      await p.locator('a[href="/bible/books/catholic/dan"]').click();
      await p.waitForFunction(
        () =>
          document.querySelector("#book-detail h2").textContent === "Daniel",
      );
      await p.locator("#book-detail").evaluate((x) => x.scrollIntoView());
      assert.equal(await p.locator(".opening").count(), 2);
      await shot("dan");
      await p.locator('[data-act="openingSeries"]').selectOption("en");
      assert.equal(await p.locator(".opening").count(), 5);
      await p.locator("nav a[href='/bible/evidence']").click();
      await p.locator(".trail .explore-link").click();
      await p.waitForSelector(".usage[open]");
      assert.equal(await p.locator(".usage article").count(), 4);
      await p.locator(".usage").evaluate((x) => x.scrollIntoView());
      await shot("christ-detail");
      await p.goto(pageURL(home, "/bible/translations/god", lang));
      await p.locator(".explore-link").first().click();
      await p.waitForSelector(".psalm");
      assert(
        (await p.locator(".leaves .small").first().innerText()).includes(
          lang === "en" ? "930 AD" : "930 DC",
        ),
      );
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
