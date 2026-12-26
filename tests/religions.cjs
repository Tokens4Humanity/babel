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
      await p.goto(new URL("bible/religions?lang=" + lang, home).href, {
        waitUntil: "domcontentloaded",
      });
      await shot("roots");
      const length = await p.evaluate(() => db.lineages.length);
      const checkPath = async (id) => {
        const { expected, sidebar, chart } = await p.evaluate((id) => {
          const records = new Map(db.lineages.map((r) => [r.id, r]));
          const expected = [];
          for (let r = records.get(id); r; r = records.get(r.parent)) {
            expected.unshift([r.id, tr(r.name), tr(r.date)]);
          }
          const sidebar = [
            ...document.querySelectorAll(".line-steps > li"),
          ].map((el) => [
            el.dataset.origin,
            el.querySelector("summary b").textContent,
            el.querySelector(".step-date").textContent,
          ]);
          const chart = [
            ...document.querySelectorAll("#line-drawing a[data-step]"),
          ]
            .sort((a, b) => a.dataset.step - b.dataset.step)
            .map((el) => [el.dataset.line, Number(el.dataset.step)]);
          return { expected, sidebar, chart };
        }, id);
        assert.deepEqual(sidebar, expected, id);
        assert.deepEqual(
          chart,
          expected.map(([key], i) => [key, i + 1]),
          id,
        );
        assert.deepEqual(
          await p.locator(".line-index").allTextContents(),
          expected.map((_, i) => String(i + 1)),
        );
        assert.equal(
          await p.locator(".line-steps > li:has(.refs a)").count(),
          expected.length,
        );
        assert.equal(
          await p.locator(".line-compare, .line-path, #line-today").count(),
          0,
        );
      };
      await checkPath("catholic");
      const panel = p.locator(".line-connections");
      const connection = (id) =>
        panel.locator('a[data-connection="' + id + '"]');
      assert.equal(await panel.evaluate((n) => n.open), false);
      assert.equal(await panel.locator("a[data-connection]").count(), 8);
      await panel.locator("summary").click();
      assert.equal(await panel.locator(".show-wheel").isVisible(), false);
      await connection("orthodox").focus();
      assert.equal(
        await p
          .locator('.line-contact[data-connection="orthodox"].tracing')
          .count(),
        1,
      );
      assert.match(await connection("orthodox").innerText(), /1054–1204/);
      await shot("dotted");
      await connection("orthodox").click();
      await checkPath("orthodox");
      assert.equal(await panel.evaluate((n) => n.open), false);
      await p
        .locator('.line-contact[data-connection="catholic"]')
        .dispatchEvent("click");
      assert.equal(await panel.evaluate((n) => n.open), true);
      assert.equal(
        await connection("catholic").evaluate(
          (a) => document.activeElement === a,
        ),
        true,
      );
      assert.match(await connection("catholic").innerText(), /1054–1204/);
      await connection("catholic").click();
      await p.locator(".wheel-name[data-line=latter-day-saints] text").click();
      await checkPath("latter-day-saints");
      assert.equal(await panel.count(), 0);
      assert.equal(await p.locator(".line-steps > li").count(), 12);
      assert.equal(await p.locator(".wheel [data-dot]").count(), length);
      assert.equal(
        await p.locator(".line-pivot .step-date").innerText(),
        "1844–1847",
      );
      await shot("ldspath");
      await p.locator("[data-origin=latin-catholic] summary").hover();
      assert.equal(
        await p.locator(".wheel [data-dot=latin-catholic].tracing").count(),
        1,
      );
      await p.locator(".line-pivot summary").click();
      assert(await p.locator(".line-pivot .refs a").first().isVisible());
      await shot("ldssources");
      await p.locator(".line-family-link").click();
      await checkPath("latter-day-saints");
      await shot("ldsfamily");
      await p.locator("[data-view=dates]").click();
      await checkPath("latter-day-saints");
      await p.locator("[data-view=tree]").click();
      await p.selectOption("#line-family", "all");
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
        .locator('#line-matches a[data-position][href="/bible/religions/catholic"]')
        .click();
      await checkPath("catholic");
      assert.match(
        await p.locator(".line-pivot .matched-source").innerText(),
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
      await panel.locator("summary").click();
      await panel.locator(".show-wheel").click();
      assert.equal(await panel.evaluate((n) => n.open), true);
      assert.equal(await panel.locator(".show-wheel").isVisible(), false);
      assert.equal(
        await p
          .locator('.wheel .line-contact[data-connection="catholic"]')
          .count(),
        1,
      );
      await p.locator(".line-family-link").click();
      await panel.locator("summary").click();
      await p.locator(".line-pivot summary").click();
      assert(await p.locator(".line-pivot .refs a").first().isVisible());
      await shot("orthodoxsources");
      await p.locator(".line-extras > summary").click();
      await p
        .locator(".line-rel a[href='/bible/religions/ukrainian-catholic']")
        .first()
        .click();
      assert(
        await p
          .locator('.rome-status a[href="/bible/church/chart/east-ukrainian"]')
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
      await p.locator('#line-matches [href="/bible/religions/buddhism"]').click();
      await p.locator("[data-view=tree]").click();
      await p.selectOption("#line-family", "buddhism");
      await shot("line_buddhism");
      await p.goto(new URL("bible/church/history?lang=" + lang, home).href, {
        waitUntil: "domcontentloaded",
      });
      await shot("line_history");
      await p
        .locator(".religion-history a[href='/bible/religions/orthodox']")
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
      if (width === 1440 || width === 390) {
        const failures = await p.evaluate(() => {
          const records = new Map(db.lineages.map((r) => [r.id, r]));
          const failures = [];
          for (const id of records.keys()) {
            const expected = [];
            for (let r = records.get(id); r; r = records.get(r.parent))
              expected.unshift(r.id);
            Site.visit("/bible/religions/" + id + "?family=all");
            const connected = new Set(
              (records.get(id).links || []).map((l) => l.id),
            );
            for (const r of records.values())
              if (r.links?.some((l) => l.id === id)) connected.add(r.id);
            const expectedLinks = [...connected].sort().join("|");
            const keys = (selector) =>
              [...document.querySelectorAll(selector)]
                .map((e) => e.dataset.connection)
                .sort()
                .join("|");
            if (
              keys(".line-contact") !== expectedLinks ||
              keys(".line-connections a[data-connection]") !== expectedLinks ||
              document.querySelector(".line-connections[open]")
            )
              failures.push(id + " dotted connections");
            const sidebar = [...document.querySelectorAll(".line-steps > li")];
            const active = [
              ...document.querySelectorAll(".wheel-name.related"),
            ];
            if (
              sidebar.length !== expected.length ||
              active.length !== expected.length ||
              expected.some(
                (key, i) =>
                  sidebar[i].dataset.origin !== key ||
                  sidebar[i].querySelector(".step-date").textContent !==
                    tr(records.get(key).date) ||
                  active[i].dataset.line !== key ||
                  Number(active[i].dataset.step) !== i + 1 ||
                  document.querySelectorAll(`.wheel [data-dot="${key}"]`)
                    .length !== 1,
              )
            )
              failures.push(id);
          }
          return failures;
        });
        assert.deepEqual(failures, []);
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
