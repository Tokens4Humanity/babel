const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const { pathToFileURL } = require("node:url");
const home =
  process.env.BABEL_URL ||
  pathToFileURL(process.cwd() + "/public/index.html").href;
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  require("node:fs").mkdirSync("raw/review", { recursive: true });
  try {
    for (const [width, lang] of [
      [1280, "en"],
      [375, "pt"],
      [320, "en"],
      [800, "pt"],
      [1240, "pt"],
    ]) {
      const p = await b.newPage({ viewport: { width, height: 880 } });
      const errors = [];
      p.setDefaultTimeout(7500);
      p.on("pageerror", (e) => errors.push(e.message));
      const shot = async (n) => {
        await p.evaluate(() => document.fonts.ready);
        assert.deepEqual(errors, []);
        await p.screenshot({ path: "raw/review/" + n + width + ".png" });
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          n + width,
        );
      };
      await p.goto(home + "?lang=" + lang + "#homily");
      await p.waitForSelector(".entry");
      await shot("homily");
      assert.equal(await p.locator(".entry").count(), 12);
      const tab = async (key) =>
        p.locator('.reading-tabs [href="#homily/' + key + '"]').click();
      await tab("order");
      await p.waitForSelector(".spoken-scene");
      assert.equal(await p.locator(".spoken-scene").count(), 14);
      await shot("voices");
      const play = async (selector) => {
        await p.locator(selector).first().click();
        await p.waitForFunction(() => {
          const a = document.querySelector(".spoken audio");
          return a && !a.paused && a.currentTime > 0.15 && !a.error;
        });
        assert((await p.locator(".speaking").count()) === 1);
      };
      await play("#whole");
      await shot("listening");
      await play('[data-scene="greeting"]');
      await p.waitForFunction(() =>
        document.querySelector("[data-line=r0].speaking"),
      );
      await play('[data-line="r0"]');
      await p.waitForFunction(
        () => document.querySelector(".spoken audio").ended,
      );
      assert.equal(await p.locator(".spoken [role=status]").innerText(), "");
      await tab("guide");
      await p.waitForSelector(".exchange");
      assert.equal(await p.locator(".exchange").count(), 52);
      await shot("order");
      await p.locator('[data-jump="1"]').click();
      await p
        .locator(".exchange")
        .nth(17)
        .evaluate((x) => x.scrollIntoView());
      await shot("homily-reply");
      await tab("history");
      await p.waitForSelector(".entry");
      await shot("history");
      await tab("1844");
      await p.waitForSelector(".response");
      assert.equal(await p.locator(".response").count(), 53);
      await shot("clerk");
      await p.locator('a[href$="/ordinary"]').click();
      await p.waitForSelector('a[href="gahan-ordinary.txt"]');
      await shot("ordinary");
      await tab("texts");
      await p.waitForSelector(".entry");
      await shot("texts");
      assert.equal(await p.locator(".entry").count(), 10);
      await p.locator('nav [href="#connections"]').click();
      await p.locator('.section-switch [href="#interpret"]').click();
      assert.equal(await p.locator("nav a").count(), 10);
      await p.waitForSelector("#answers");
      await shot("readings");
      await p.selectOption("#minimum", "10");
      assert.equal(await p.locator("#answers article").count(), 0);
      await p.selectOption("#minimum", "0");
      assert.equal(await p.locator("#answers article").count(), 3);
      await p.fill("#quote-search", lang === "pt" ? "Joao 1,1" : "John 1:1");
      await p.locator("#found a").click();
      await p.waitForURL(/interpret\/john\/1\/1/);
      await p.waitForSelector('a[href*="questions/13375"]');
      assert.equal(await p.locator("#answers article").count(), 2);
      await p.fill(
        "#quote-search",
        lang === "pt" ? "no princípio" : "in the beginning God created",
      );
      await shot("phrase");
      await p.locator("#found a").first().click();
      await p.waitForURL(/interpret\/gen\/1\/1/);
      await p.locator('nav [href="#books"]').click();
      await p.locator('.section-switch [href^="#authors/"]').click();
      await p.waitForSelector("#author-detail");
      await shot("author");
      assert.equal(await p.locator(".author-list a").count(), 73);
      await p.fill("#find-author", lang === "pt" ? "romanos" : "romans");
      await p.locator('.author-list a[href="#authors/rom"]').click();
      await p.waitForURL(/#authors\/rom/);
      await p.waitForSelector(
        '.author-list a[aria-current][href="#authors/rom"]',
      );
      await shot("romans");
      await p.locator('nav [href="#connections"]').click();
      await p.waitForSelector("#xref-until");
      await p.selectOption("#xref-level", "2");
      await p.selectOption("#xref-until", "-500");
      assert(
        Number((await p.locator(".arc-count").innerText()).split(/\s/)[0]) < 40,
      );
      await p.selectOption("#xref-until", "-1");
      await p.selectOption("#xref-level", "3");
      await p.waitForSelector(".arc-count");
      assert.match(await p.locator(".arc-count").innerText(), /^3\D/);
      await p.reload();
      await p.waitForSelector(".arc-count");
      assert.equal(await p.locator("#xref-level").inputValue(), "3");
      assert.deepEqual(errors, []);
      await p.close();
      console.log(width, lang, "passed");
    }
  } finally {
    await b.close();
  }
})();
