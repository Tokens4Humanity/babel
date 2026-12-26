const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const home = process.env.BABEL_URL || "http://localhost:8787/";
const fs = require("node:fs");
fs.mkdirSync("raw/review", { recursive: true });
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const [width, lang] of [
      [1280, "en"],
      [375, "pt"],
      [320, "en"],
    ]) {
      const p = await browser.newPage({
        viewport: { width, height: 940 },
        colorScheme: width === 375 ? "dark" : "light",
      });
      const errors = [];
      p.setDefaultTimeout(10500);
      p.on("pageerror", (e) => errors.push(e.message));
      const shot = async (n) => {
        await p.evaluate(() => document.fonts.ready);
        await p.waitForTimeout(170);
        assert.deepEqual(errors, []);
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        );
        await p.screenshot({ path: "raw/review/" + n + width + ".png" });
      };
      const go = async (path) => {
        await p.goto(
          new URL("bible/church" + (path ? "/" + path : "") + "?lang=" + lang, home)
            .href,
          {
            waitUntil: "domcontentloaded",
          },
        );
        await p.waitForSelector("#organization[aria-busy=false]");
      };
      const search = async (query, k) => {
        await p.fill(".org-search input", query);
        await p.locator('#org-matches [data-person="' + k + '"]').click();
        await p.locator('.path-target[data-person="' + k + '"]').waitFor();
        assert.equal(await p.locator("dialog.org-modal").count(), 0);
      };
      const count = async (selector) =>
        p.locator("#org-sheet " + selector).count();
      const onePope = async () => {
        assert.equal(await count('[data-person="bprevost"]'), 1);
        assert.equal(await count('.org-pope[data-person="bprevost"]'), 1);
      };
      await go("");
      await onePope();
      assert.match(
        await p.locator('#org-sheet [data-branch="curia"]').first().innerText(),
        /24/,
      );
      await shot("onepope");
      const chartFrame = () =>
        p.locator("#org-window").evaluate((el) => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return [x, y + scrollY, width, height];
        });
      const frame = await chartFrame();
      const about = p.locator(".org-about");
      const dialog = p.locator("dialog.org-modal[open]");
      await p.locator('[data-branch="central"]').first().click();
      assert.deepEqual(await chartFrame(), frame);
      assert.equal(
        await p.locator(".branch-record, dialog.org-modal").count(),
        0,
      );
      await shot("holysee");
      await about.click();
      await dialog.locator("summary").click();
      assert(await dialog.locator("a").first().isVisible());
      assert.deepEqual(await chartFrame(), frame);
      await p.keyboard.press("Escape");
      await p.locator("dialog.org-modal").waitFor({ state: "detached" });
      assert(await about.evaluate((el) => document.activeElement === el));
      await p.locator("#org-sheet [data-branch=curia]").first().click();
      assert.deepEqual(await chartFrame(), frame);
      await onePope();
      await shot("curiateam");
      await p.selectOption("#org-filter", "current");
      await p.locator('[data-branch="office1"]').first().click();
      await onePope();
      assert.deepEqual(await chartFrame(), frame);
      await about.click();
      assert.match(await dialog.innerText(), /Prevost/);
      await shot("papaloffice");
      await dialog.locator(".org-close").click();
      await p.locator("#org-trail").click();
      assert.deepEqual(await chartFrame(), frame);
      await p.locator("#enlarge").click();
      const full = await chartFrame();
      await p.locator("#org-sheet [data-branch=east]").first().click();
      assert.deepEqual(await chartFrame(), full);
      await about.click();
      await p.keyboard.press("Escape");
      await p.locator("dialog.org-modal").waitFor({ state: "detached" });
      assert.deepEqual(await chartFrame(), full);
      await p.locator("#enlarge").click();
      assert.deepEqual(await chartFrame(), frame);
      await go("chart/droma");
      await onePope();
      await go("chart/dtoro");
      const chain = () =>
        p
          .locator(".org-ancestors .org-parent")
          .evaluateAll((nodes) => nodes.map((n) => n.dataset.branch));
      assert.deepEqual(await chain(), ["r1", "ccanada"]);
      assert.equal(await count(".org-pope"), 1);
      assert.equal(await count("[data-person=bleofm]"), 1);
      assert.equal(await count(".show-branch, [data-focus]"), 0);
      await shot("toronto");
      await p.locator("[data-person=bleofm]").click();
      await p.locator(".path-target[data-person=bleofm]").waitFor();
      assert.equal(await count('.org-subtree [data-person^="b"]'), 3);
      assert.equal(
        await count('.org-subtree [data-branch^="par-"]'),
        await p.evaluate(
          () => window.PARISH_PACK.rows.filter((r) => r[0] === "dtoro").length,
        ),
      );
      assert((await count('.org-subtree [data-person^="staff-"]')) > 180);
      await p.locator(".path-target").click();
      await p.locator("dialog.org-modal[open]").waitFor();
      await p.keyboard.press("Escape");
      await p.goBack();
      await p.locator(".org-ancestors").waitFor();
      assert.deepEqual(await chain(), ["r1", "ccanada"]);
      await p.locator(".org-parent[data-branch=ccanada]").click();
      assert.deepEqual(await chain(), ["r1"]);
      await p.locator("#org-sheet [data-branch=dtoro]").first().click();
      assert.deepEqual(await chain(), ["r1", "ccanada"]);
      await go("chart/local-ihm");
      await p
        .locator('[data-person="local-carlos_gustavo_ortega_valera"]')
        .click();
      await p.locator("dialog.org-modal[open]").waitFor();
      await go("person/bbarmar");
      await shot("brazil");
      assert.equal(await count("[data-branch^=local-]"), 78);
      assert.equal(await count('[data-person="bbracab"]'), 0);
      assert.equal(
        await count(".org-subtree [data-person]"),
        await p.evaluate(() =>
          Organization.build()
            .groups.get("dsajb")
            .children.reduce((n, g) => n + g.people.length, 0),
        ),
      );
      await p.locator('[data-person="local-joao_paulo_ferreira_ielo"]').click();
      assert.equal(await count(".org-subtree [data-person]"), 4);
      await shot("ieleaf");
      await p
        .locator('.org-subtree [data-person="local-dirceu_de_cassio_frizo"]')
        .click();
      await p.locator("dialog[open]").waitFor();
      await p.keyboard.press("Escape");
      await p.locator("dialog.org-modal").waitFor({ state: "detached" });
      await search("Dirceu de Cassio Frizo", "local-dirceu_de_cassio_frizo");
      await shot("deacon");
      assert.equal(await count("[data-person]"), 4);
      assert.equal(await count(".org-subtree"), 0);
      await search("Hartmayer", "bhartma");
      await shot("atlbranch");
      assert.equal(await count("[data-branch^=local-]"), 106);
      assert.equal(await count('[data-branch="local-atl10"]'), 0);
      assert.equal(await count("[data-person=bkonzen]"), 1);
      await search("Ortega Valera", "local-carlos_gustavo_ortega_valera");
      assert.equal(await count(".org-subtree [data-person]"), 5);
      await search("Paulo Sergio de Souza", "local-paulo_sergio_de_souza");
      assert.equal(await count(".org-subtree"), 1);
      assert.equal(
        await count(".org-subtree [data-person=local-paulo_sergio_de_souza]"),
        0,
      );
      await shot("tworoles");
      await go("person/bbracab");
      assert.equal(await count(".org-subtree"), 0);
      await go("chart/east");
      assert((await count(".org-card[data-person]")) > 30);
      assert.equal(await count('[data-person="bshevchuk"]'), 1);
      assert.equal(
        await count(
          '[data-person="bshevchuk"] img[src^="/assets/church/"][data-photo="bshevchuk"]',
        ),
        1,
      );
      await shot("eastteams");
      await p.selectOption("#org-filter", "old");
      assert((await count(".org-card[data-person]")) > 0);
      assert.equal(await count('[data-person="bshevchuk"]'), 0);
      await go("chart/east-ukrainian");
      await shot("ukr");
      assert.equal(await count("[data-person=bdanylo]"), 1);
      await search("Bohdan John Danylo", "bdanylo");
      await shot("danylo");
      assert.equal(await count('[data-branch="local-conyers"]'), 1);
      await p.locator('a[href="/bible/church/parish/conyers"]').click();
      await p.locator('.to-see[href="/bible/church/chart/dpauk"]').waitFor();
      await go("chart/east-russian");
      assert.equal(await count(".org-pope"), 1);
      await go("chart/east-macedonian");
      assert.equal(await count("[data-person=bstojanov]"), 1);
      if (width === 1280) {
        await search("Pope Leo XIV", "bprevost");
        await onePope();
        assert.equal(
          await p
            .locator("#org-sheet [data-person]")
            .evaluateAll(
              (list) => new Set(list.map((b) => b.dataset.person)).size,
            ),
          await p.evaluate(() => Organization.build().people.size),
        );
        await shot("expandedpope");
        console.log(
          await p.evaluate(() => {
            const m = Organization.build();
            return {
              people: m.people.size,
              expanded: [...m.people.values()].filter((p) => p.branches).length,
              eastern: m.groups.get("east").members.size,
            };
          }),
        );
      }
      console.log("branches ok", width);
      await p.close();
    }
  } finally {
    await browser.close();
  }
})();
