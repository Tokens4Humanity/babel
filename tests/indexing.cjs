const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const base = process.env.BABEL_URL || "http://localhost:8787/";
const origin = "https://babel.tokens4humanity.com";
fs.mkdirSync("raw/review", { recursive: true });
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const errors = [];
    const page = await browser.newPage({
      javaScriptEnabled: false,
      viewport: { width: 1250, height: 840 },
    });
    page.setDefaultTimeout(15000);
    const urls = [
      ["/", "Gehenna"],
      ["/translations/christ", "Christ"],
      ["/books/catholic/dan", "Daniel"],
      ["/authors/rom", "Paul"],
      ["/religions", "Qafzeh"],
      ["/religions/orthodox", "Constantinople"],
      ["/religions/restoration", "Joseph Smith"],
      ["/church/chart/central", "Pope Leo XIV"],
      ["/church/chart/east-ukrainian", "Saint Josaphat"],
      ["/church/person/bbarmar", "Paróquia Imaculada Conceição"],
      ["/church/history/pope", "pope"],
      [
        "/church/person/local-joao_paulo_ferreira_ielo",
        "João Paulo Ferreira Ielo",
      ],
      ["/church/see/1534", "São João da Boa Vista"],
      ["/church/changes", "Appointment"],
      ["/church/coverage", "Parish coverage"],
      ["/manuscripts/psalm-110", "Psalm"],
      ["/connections/gen", "Genesis"],
      ["/interpret/john/1/1", "In the beginning"],
      ["/homily/history", "Amen"],
      ["/prayers/rosary", "Rosary"],
    ];
    const titles = new Set(),
      descriptions = new Set();
    for (const [path, text] of urls) {
      const res = await page.goto(new URL(path, base).href, {
        waitUntil: "domcontentloaded",
      });
      assert.equal(res.status(), 200, path);
      assert.equal(new URL(res.url()).pathname, path);
      assert.equal(
        await page.locator("link[rel=canonical]").getAttribute("href"),
        origin + path,
      );
      const title = await page.title();
      const description = await page
        .locator("meta[name=description]")
        .getAttribute("content");
      assert.equal(
        await page.locator('meta[property="og:title"]').getAttribute("content"),
        title,
      );
      assert.equal(
        await page
          .locator('meta[property="og:description"]')
          .getAttribute("content"),
        description,
      );
      assert.equal(
        await page.locator('meta[property="og:url"]').getAttribute("content"),
        origin + path,
      );
      assert(
        (await page.locator("main").textContent())
          .toLowerCase()
          .includes(text.toLowerCase()),
        path,
      );
      assert.equal(await page.locator('a[href^="/#"]').count(), 0);
      if (path === "/church/chart/central") {
        const note = page.locator("#organization .branch-record");
        assert.equal(await note.isVisible(), false);
        await page.locator("#organization > details > summary").click();
        await note.locator("summary").click();
        assert(await note.locator("a").first().isVisible());
      }
      titles.add(title);
      descriptions.add(description);
    }
    assert.equal(titles.size, urls.length);
    assert.equal(descriptions.size, urls.length);
    await page.close();
    console.log("Direct HTML and metadata passed with JavaScript disabled");
    for (const [width, lang, colorScheme] of [
      [1280, "en", "light"],
      [375, "pt", "dark"],
    ]) {
      const p = await browser.newPage({
        viewport: { width, height: 900 },
        locale: lang,
        colorScheme,
      });
      p.setDefaultTimeout(12000);
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("response", (r) => {
        if (r.status() >= 400 && r.url().startsWith(base)) errors.push(r.url());
      });
      const go = (path) =>
        p.goto(new URL(path, base).href, { waitUntil: "domcontentloaded" });
      const check = async (path) => {
        await p.waitForFunction(
          (path) =>
            location.pathname === path &&
            document.querySelector("link[rel=canonical]").href ===
              "https://babel.tokens4humanity.com" + path,
          path,
        );
        assert.equal(new URL(p.url()).hash, "");
        assert.equal(
          await p.title(),
          await p.locator('meta[property="og:title"]').getAttribute("content"),
        );
      };
      const shot = async (n) => {
        await p.evaluate(() => document.fonts.ready);
        await p.screenshot({ path: "raw/review/" + n + width + ".png" });
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          n,
        );
      };
      await go("/#books/catholic/dan");
      await check("/books/catholic/dan");
      await p.click(".book-writer");
      await check("/authors/dan");
      await p.goBack();
      await check("/books/catholic/dan");
      await p.goForward();
      await check("/authors/dan");
      await p.reload();
      await check("/authors/dan");
      await go("/church");
      await p.waitForSelector(".org-pope");
      assert.equal(
        await p.locator("main h1").textContent(),
        lang === "en" ? "The Catholic Church" : "A Igreja Católica",
      );
      assert.deepEqual(
        await p.locator(".church-page .reading-tabs a").allTextContents(),
        lang === "en"
          ? ["Org Chart", "Career changes", "History", "Coverage"]
          : ["Organograma", "Carreiras", "História", "Cobertura"],
      );
      await shot("newchart");
      await go("/#church/person/local-joao_paulo_ferreira_ielo");
      await check("/church/person/local-joao_paulo_ferreira_ielo");
      await p.waitForSelector(".path-target");
      await go("/#connections/gen/1/1/john");
      await check("/connections/gen");
      assert.equal(new URL(p.url()).searchParams.get("to"), "john");
      await go("/church/history/pope#change-infallibility");
      assert.equal(new URL(p.url()).hash, "#change-infallibility");
      await p.waitForFunction(
        () =>
          document
            .getElementById("change-infallibility")
            .getBoundingClientRect().top < innerHeight,
      );
      await p.click("#pages-link");
      await check("/pages");
      await p.waitForSelector("#find-page");
      await shot("directory");
      await p.fill("#find-page", "Joao Paulo Ferreira Ielo");
      await shot("directoryfound");
      await p.click(
        '.page-list a[href="/church/person/local-joao_paulo_ferreira_ielo"]',
      );
      await check("/church/person/local-joao_paulo_ferreira_ielo");
      await go("/");
      await shot("sitehome");
      await p.click('a[href="/translations/god"]');
      await check("/translations/god");
      await p.click('a[href="/manuscripts/psalm-110"]');
      await check("/manuscripts/psalm-110");
      await p.evaluate(() =>
        Promise.all(
          [...document.querySelectorAll(".fragment img")].map((x) =>
            x.decode(),
          ),
        ),
      );
      await shot("deep");
      await p.close();
      console.log(
        "Clean URLs, legacy links, browser history and anchors passed",
        width,
      );
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
