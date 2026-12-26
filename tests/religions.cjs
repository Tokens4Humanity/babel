const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const home = process.env.BABEL_URL || "http://localhost:8787/";
require("node:fs").mkdirSync("raw/review", { recursive: true });
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    for (const [width, lang] of [
      [1440, "en"],
      [390, "pt"],
      [320, "en"],
      [830, "pt"],
      [1200, "pt"],
    ]) {
      const p = await b.newPage({
        viewport: { width, height: 1020 },
        colorScheme: width === 390 || width === 1200 ? "dark" : "light",
      });
      p.setDefaultTimeout(7500);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      const shot = async (n) => {
        await p.evaluate(() => document.fonts.ready);
        await p.waitForTimeout(100);
        await p.screenshot({ path: "raw/review/" + n + width + ".png" });
        assert.deepEqual(errors, []);
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          n + width,
        );
      };
      await p.goto(new URL("religions?lang=" + lang, home).href, {
        waitUntil: "domcontentloaded",
      });
      await shot("roots");
      const length = await p.evaluate(() => db.lineages.length);
      const checkPath = async (id) => {
        const path = await p.evaluate((id) => {
          const records = new Map(db.lineages.map((r) => [r.id, r]));
          const end = records.get(id);
          let events = [];
          for (
            let r = end, year = Infinity;
            r;
            year = r.year, r = records.get(r.parent)
          ) {
            events.unshift(
              r,
              ...(r.milestones || []).filter((m) => m.year < year),
            );
          }
          return [...events.map((s) => tr(s.stage)), tr(end.today)];
        }, id);
        assert.deepEqual(
          await p.locator(".step-description").allTextContents(),
          path,
        );
        assert.deepEqual(
          await p.locator(".line-index").allTextContents(),
          path.map((_, i) => String(i + 1)),
        );
        assert.equal(
          await p.locator(".line-steps li:has(.refs a)").count(),
          path.length,
        );
        assert.equal(await p.locator(".line-compare, .line-path").count(), 0);
      };
      await checkPath("catholic");
      await p.locator(".line-tools a[href='#line-today']").click();
      await p.locator("#line-today summary").click();
      await shot("today");
      assert(await p.locator("#line-today .refs a").first().isVisible());
      await p.locator(".line-return a[href='#lineage-record']").click();
      assert.equal(await p.locator(".wheel-name").count(), length);
      await p.locator("#enlarge-tree").click();
      assert.equal(await p.locator(".magnified").count(), 1);
      await p.locator("#enlarge-tree").click();
      await p.locator('.wheel-name[data-line="orthodox"] text').click();
      await p.locator('.wheel-name.selected[data-line="orthodox"]').waitFor();
      assert(await p.locator(".line-contact").count());
      await p.locator(".line-family-link").click();
      assert.equal(
        await p.locator("#line-family").inputValue(),
        "christianity",
      );
      await p.selectOption("#line-family", "all");
      await p.fill("#line-search", "Qafzeh");
      await p.keyboard.press("Enter");
      await checkPath("qafzeh");
      await p.fill("#line-search", lang === "en" ? "Nicaea" : "Niceia");
      await p
        .locator('#line-matches a[data-position][href="/religions/catholic"]')
        .click();
      assert.match(
        await p.locator(".line-steps summary:focus").innerText(),
        /325/,
      );
      await p.fill("#line-search", "Qafzeh");
      await p.keyboard.press("Enter");
      await p.selectOption("#line-family", "christianity");
      await shot("chris");
      await p.locator(".branch-list [data-line=orthodox]").click();
      assert.match(p.url(), /religions\/orthodox/);
      await checkPath("orthodox");
      await shot("orthodox");
      await p.locator(".line-pivot summary").click();
      assert(await p.locator(".line-pivot .refs a").first().isVisible());
      await shot("orthodoxsources");
      await p
        .locator(".line-rel a[href='/religions/ukrainian-catholic']")
        .first()
        .click();
      assert(
        await p
          .locator('.rome-status a[href="/church/chart/east-ukrainian"]')
          .count(),
      );
      await checkPath("ukrainian-catholic");
      await p.goBack();
      await p
        .locator(".branch-list [aria-current][data-line=orthodox]")
        .waitFor();
      await p.locator("[data-view=dates]").click();
      await shot("line_dates");
      await p.fill("#line-search", "Mormon");
      await p.keyboard.press("Enter");
      await p
        .locator(".line-list a[aria-current][data-line=restoration]")
        .waitFor();
      await p.reload({ waitUntil: "domcontentloaded" });
      await p
        .locator(".line-list a[aria-current][data-line=restoration]")
        .waitFor();
      await checkPath("restoration");
      await p.selectOption("#line-family", "all");
      assert.equal(await p.locator(".line-list a").count(), length);
      await p.locator('.line-list a[data-line="casa-branca"]').click();
      assert.match(
        await p.locator("#lineage-record").innerText(),
        /Casa Branca/,
      );
      await checkPath("casa-branca");
      await shot("line_brazil");
      await p.fill("#line-search", "budismo");
      await p.locator('#line-matches [href="/religions/buddhism"]').click();
      await p.locator("[data-view=tree]").click();
      await p.selectOption("#line-family", "buddhism");
      await shot("line_buddhism");
      await p.goto(new URL("church/history?lang=" + lang, home).href, {
        waitUntil: "domcontentloaded",
      });
      await shot("line_history");
      await p
        .locator(".religion-history a[href='/religions/orthodox']")
        .click();
      await p
        .locator(".branch-list [aria-current][data-line=orthodox]")
        .waitFor();
      await shot("line_split");
      for (const k of await p
        .locator("#line-family option")
        .evaluateAll((nodes) => nodes.map((n) => n.value))) {
        await p.selectOption("#line-family", k);
        assert(
          await p.locator("#line-drawing [data-line][aria-current]").count(),
          k,
        );
      }
      assert.deepEqual(errors, []);
      console.log(
        "Religion tree, dates, search, linked sources and navigation passed",
        width,
      );
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
