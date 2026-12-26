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
      ["/", "Constitution"],
      ["/constitution", "Brazil"],
      ["/constitution/origins", "Carthage"],
      ["/constitution/brazil", "housing"],
      ["/constitution/correlation", "Pearson"],
      ["/constitution/scenarios", "2076"],
      ["/constitution/compare", "Brazil"],
      ["/constitution/quiz", "provision"],
      ["/constitution/method", "provisions"],
      ["/bible", "Gehenna"],
      ["/bible/translations/christ", "Christ"],
      ["/bible/books/catholic/dan", "Daniel"],
      ["/bible/authors/rom", "Paul"],
      ["/bible/religions", "Qafzeh"],
      ["/bible/religions/orthodox", "Constantinople"],
      ["/bible/religions/restoration", "Joseph Smith"],
      ["/bible/church/chart/central", "Pope Leo XIV"],
      ["/bible/church/chart/east-ukrainian", "Saint Josaphat"],
      ["/bible/church/person/bbarmar", "Paróquia Imaculada Conceição"],
      ["/bible/church/history/pope", "pope"],
      [
        "/bible/church/person/local-joao_paulo_ferreira_ielo",
        "João Paulo Ferreira Ielo",
      ],
      ["/bible/church/see/1534", "São João da Boa Vista"],
      ["/bible/church/changes", "Appointment"],
      ["/bible/church/coverage", "Parish coverage"],
      ["/bible/manuscripts/psalm-110", "Psalm"],
      ["/bible/connections/gen", "Genesis"],
      ["/bible/interpret/john/1/1", "In the beginning"],
      ["/bible/homily/history", "Amen"],
      ["/bible/prayers/rosary", "Rosary"],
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
      if (path === "/") {
        assert.equal(title, "Babel — How key texts evolve");
        assert.equal(await page.locator("main h1").textContent(), title);
        assert.equal(
          await page
            .locator('meta[name="twitter:title"]')
            .getAttribute("content"),
          title,
        );
      }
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
      if (["/constitution/compare", "/constitution/correlation"].includes(path)) {
        assert.equal(await page.inputValue("#scope"), "Include verified texts");
      }
      if (path === "/bible/church/chart/central") {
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
      await go("/books/catholic/dan?editions=pt");
      await check("/bible/books/catholic/dan");
      assert.equal(new URL(p.url()).searchParams.get("editions"), "pt");
      await go("/");
      await go("/#books/catholic/dan");
      await check("/bible/books/catholic/dan");
      await p.click(".book-writer");
      await check("/bible/authors/dan");
      await p.goBack();
      await check("/bible/books/catholic/dan");
      await p.goForward();
      await check("/bible/authors/dan");
      await p.reload();
      await check("/bible/authors/dan");
      await go("/bible/church");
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
      await check("/bible/church/person/local-joao_paulo_ferreira_ielo");
      await p.waitForSelector(".path-target");
      await go("/#connections/gen/1/1/john");
      await check("/bible/connections/gen");
      assert.equal(new URL(p.url()).searchParams.get("to"), "john");
      await go("/bible/church/history/pope#change-infallibility");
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
        '.page-list a[href="/bible/church/person/local-joao_paulo_ferreira_ielo"]',
      );
      await check("/bible/church/person/local-joao_paulo_ferreira_ielo");
      await go("/");
      await p.evaluate(() =>
        Promise.all(Array.from(document.images, (img) => img.decode())),
      );
      await p.waitForSelector(".volume img");
      await shot("sitehome");
      await p.click('a[href="/constitution"]');
      await check("/constitution");
      await shot("constitutional");
      await p.click(".opening");
      await check("/constitution/origins");
      await shot("first");
      await p.click(".back");
      await p.fill("#country-search", "brasil");
      await p.click('.country-list a[href="/constitution/brazil"]');
      await check("/constitution/brazil");
      await shot("constitution-brazil");
      await p.goBack();
      await check("/constitution");
      await p.waitForFunction(
        () =>
          document.querySelectorAll(".country-list li:not([hidden])").length ===
          1,
      );
      await p.goForward();
      await check("/constitution/brazil");
      await p.click("#event-order");
      assert.equal(await p.locator("time").first().innerText(), "1824");
      await p.click("#event-order");
      assert.equal(await p.locator("time").first().innerText(), "2026");
      await p.click(".brand");
      await check("/");
      await p.click('a[href="/bible"]');
      await check("/bible");
      await p.waitForFunction(
        (expected) =>
          document.documentElement.lang === expected &&
          typeof Site !== "undefined",
        lang === "pt" ? "pt-BR" : "en",
      );
      await shot("bible");
      await p.click('a[href="/bible/translations/god"]');
      await check("/bible/translations/god");
      await p.click('a[href="/bible/manuscripts/psalm-110"]');
      await check("/bible/manuscripts/psalm-110");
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
