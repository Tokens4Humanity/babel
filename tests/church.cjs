const pageURL = require("./path.cjs");
const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const home =
  process.env.BABEL_URL ||
  require("node:url").pathToFileURL(process.cwd() + "/public/bible.html").href;
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  require("node:fs").mkdirSync("raw/review", { recursive: true });
  try {
    for (const [width, lang] of [
      [1280, "en"],
      [375, "pt"],
      [320, "en"],
      [800, "pt"],
      [1190, "pt"],
    ]) {
      const p = await b.newPage({ viewport: { width, height: 930 } });
      p.setDefaultTimeout(7500);
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("response", (r) => {
        if (r.status() >= 400) console.log(r.status(), r.url().slice(0, 95));
      });
      const shot = async (n) => {
        await p.evaluate(() => document.fonts.ready);
        await p
          .waitForFunction(
            () =>
              [...document.querySelectorAll(".likeness img")].every(
                (i) =>
                  i.getBoundingClientRect().top >= innerHeight || i.complete,
              ),
            null,
            { timeout: 7500 },
          )
          .catch(() => {});
        if (n === "ihm" || n === "mogi")
          console.log(
            n,
            width,
            await p
              .locator(".likeness img")
              .evaluateAll((imgs) => imgs.map((i) => i.naturalWidth)),
          );
        assert.deepEqual(errors, []);
        await p.screenshot({ path: "raw/review/" + n + width + ".png" });
        assert(
          await p.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
          n + width,
        );
      };
      const click = async (href) => {
        await p
          .locator('a[href="/bible/' + href + '"]')
          .first()
          .click();
        await p.waitForFunction((h) => Site.path() === "/bible/" + h, href);
        await p.waitForTimeout(80);
      };
      const go = async (h) => {
        await p.evaluate((h) => Site.visit("/bible/" + h), h);
        await p.waitForTimeout(120);
      };
      await p.goto(pageURL(home, "/bible/church", lang), {
        waitUntil: "domcontentloaded",
      });
      await p.waitForSelector(".org-pope");
      assert.equal(await p.locator(".org-head").count(), 8);
      assert.equal(
        await p.locator("#num-names").textContent(),
        await p.evaluate(
          (language) =>
            Organization.build().people.size.toLocaleString(
              language === "pt" ? "pt-BR" : "en-US",
            ),
          lang,
        ),
      );
      await shot("tree");
      const tabLayout = () =>
        p.locator(".church-page").evaluate((page) =>
          [
            page,
            page.querySelector("h1"),
            page.querySelector(".reading-tabs"),
          ].map((node) => {
            const { x, y, width, height } = node.getBoundingClientRect();
            return node === page ? [x, width] : [x, y + scrollY, width, height];
          }),
        );
      const chartLayout = await tabLayout();
      await p.locator(".org-pope").click();
      await p.locator(".org-pope.path-target").waitFor();
      assert.equal(await p.locator("dialog.org-modal").count(), 0);
      assert.equal(
        await p.evaluate(() => Site.path()),
        "/bible/church/person/bprevost",
      );
      await p.locator(".org-pope").click();
      await p.locator("dialog.org-modal[open]").waitFor();
      await p.locator(".org-modal .move-record").first().waitFor();
      await shot("person");
      await p.locator(".org-close").click();
      await p.locator("#org-trail").click();
      const regular = p
        .locator("#org-sheet .org-card[aria-haspopup=dialog]")
        .first();
      await regular.click();
      await p.locator("dialog.org-modal[open]").waitFor();
      assert.equal(await p.locator(".org-head").count(), 8);
      await p.keyboard.press("Escape");
      await p.locator("dialog.org-modal").waitFor({ state: "detached" });
      await p.locator(".org-search input").fill("João Paulo Ferreira");
      await p.locator("#org-matches [data-person]").first().click();
      await p.locator(".path-target").waitFor();
      assert.equal(await p.locator("dialog.org-modal").count(), 0);
      assert.equal(await p.locator("#org-sheet [data-person]").count(), 7);
      assert.match(
        await p.locator("#org-sheet").innerText(),
        /Eugênio Barbosa Martins/,
      );
      assert.match(
        await p.locator("#org-sheet").innerText(),
        /Paróquia Imaculada Conceição/,
      );
      assert.equal(await p.locator("#org-sheet a").count(), 3);
      await shot("ielo");
      const personPath = p.url();
      await p.locator('#org-sheet [data-person="bbarmar"]').click();
      await p.locator('.path-target[data-person="bbarmar"]').waitFor();
      assert.equal(
        await p.locator(".org-subtree [data-branch^=local-]").count(),
        78,
      );
      await p.locator(".path-target").click();
      await p.locator("dialog.org-modal[open]").waitFor();
      assert.match(
        await p.locator(".org-modal h2").first().innerText(),
        /Eugênio Barbosa Martins/,
      );
      assert.equal(
        await p.evaluate(() => Site.path()),
        "/bible/church/person/bbarmar",
      );
      await p.locator(".org-close").click();
      await p.locator("dialog.org-modal").waitFor({ state: "detached" });
      await p
        .locator('#org-sheet [data-person="local-joao_paulo_ferreira_ielo"]')
        .click();
      assert.equal(p.url(), personPath);
      assert.equal(await p.locator(".path-target").count(), 1);
      await p.locator(".path-target").click();
      await p.locator(".org-modal .move-record").first().waitFor();
      assert.match(await p.locator(".org-modal").innerText(), /1987-12-11/);
      await shot("ielobio");
      await p.locator(".org-close").click();
      await p.reload({ waitUntil: "domcontentloaded" });
      await p.locator(".path-target").waitFor();
      await p.locator("#org-trail").click();
      await p.locator("[data-branch=r4]").first().click();
      await shot("region");
      await p.locator(".org-search input").fill("Immaculate Heart of Mary");
      await p.locator("#org-matches [data-branch=local-ihm]").click();
      await shot("parishbranch");
      await click("church/parish/ihm");
      await p.getByText("David Joseph DesPres", { exact: true }).waitFor();
      await shot("ihm");
      await click("church/diocese/atl");
      await p.fill("#directory", "carlos gustavo");
      assert(
        await p.locator('#church-results a[href="/bible/church/parish/ihm"]').count(),
      );
      await shot("atlanta");
      await go("church/diocese/sj");
      await p.fill("#directory", "mogi guacu");
      await click("church/parish/mogi");
      await p.getByText("João Paulo Ferreira Ielo", { exact: true }).waitFor();
      await p.waitForTimeout(400);
      await shot("mogi");
      await click("church/changes");
      assert.deepEqual(await tabLayout(), chartLayout);
      await p.selectOption("#notice-type", "transfer");
      await p.fill("#notice-q", "DesPres");
      await p.locator(".notice-row").first().waitFor();
      await shot("transfer");
      await click("church");
      assert.equal(await p.locator(".church-page .reading-tabs a").count(), 4);
      await p.locator(".org-search input").fill("sao joao da boa vista");
      await p.locator('#org-matches a[href="/bible/church/see/1534"]').waitFor();
      await p.locator(".org-search input").fill("");
      await p.locator('[data-branch="east"]').first().click();
      await shot("eastern");
      assert.equal(
        await p.locator('#org-sheet .twig-head[data-branch^="east-"]').count(),
        23,
      );
      await p
        .locator('#org-sheet [data-branch="east-ukrainian"]')
        .first()
        .click();
      const showSources = async (label) => {
        await p.locator(".org-about").click();
        const dialog = p.locator("dialog.org-modal[open]");
        await dialog.locator(".branch-record summary").click();
        assert(await dialog.locator(".branch-record a").first().isVisible());
        await shot(label);
        await dialog.locator(".org-close").click();
        await p.locator("dialog.org-modal").waitFor({ state: "detached" });
      };
      await showSources("easternrecord");
      await go("church/chart/counsel");
      await p.locator(".org-about").click();
      assert.equal(await p.locator("dialog .branch-record p").count(), 3);
      await p.keyboard.press("Escape");
      await shot("advisory");
      await go("church/chart/curia");
      assert.equal(
        await p.locator('#org-sheet button[data-branch^="office"]').count(),
        26,
      );
      await p
        .locator('#org-sheet button[data-branch="office0"]')
        .first()
        .click();
      await showSources("curiarecord");
      await click("church/world");
      await p.selectOption("#region", "South America");
      await p.fill("#directory", "sao joao da boa vista");
      await shot("world");
      await p.locator(".world-record a").first().click();
      await p.locator('.faith h2 + p a[href="/bible/church/diocese/sj"]').waitFor();
      await shot("see");
      for (const [name, count] of [
        ["curia", 26],
        ["east", 23],
      ]) {
        await go("church/" + name);
        await p.locator(".office summary").first().click();
        assert.equal(await p.locator(".office").count(), count);
        await shot(name);
      }
      await click("church/history");
      assert.deepEqual(await tabLayout(), chartLayout);
      assert.equal(await p.locator(".history-pair").count(), 20);
      assert.equal(await p.locator(".stage").count(), 40);
      await shot("churchhistory");
      await p.selectOption("#history-topic", "pope");
      assert.deepEqual(await tabLayout(), chartLayout);
      assert.equal(await p.locator(".history-pair").count(), 3);
      await p.locator("#change-pope-election summary").click();
      await shot("election");
      await p.selectOption("#history-order", "new");
      assert.equal(
        await p.locator(".history-pair").first().getAttribute("id"),
        "change-infallibility",
      );
      await p.locator("#theme-switch").click();
      await shot("historyfilter");
      await p.locator("#theme-switch").click();
      await click("prayers");
      await p.locator(".prayer-context summary").click();
      await p.locator(".prayer-origin").waitFor();
      await shot("prayer");
      await click("prayers/rosary");
      await shot("rosary");
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
