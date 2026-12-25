const { chromium } = require("playwright"),
  assert = require("node:assert/strict");
const home =
  process.env.BABEL_URL ||
  require("node:url").pathToFileURL(process.cwd() + "/public/index.html").href;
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
          .locator('a[href="#' + href + '"]')
          .first()
          .click();
        await p.waitForFunction((h) => location.hash === "#" + h, href);
        await p.waitForTimeout(80);
      };
      const go = async (h) => {
        await p.evaluate((h) => (location.hash = h), h);
        await p.waitForTimeout(120);
      };
      await p.goto(home + "?lang=" + lang + "#church", {
        waitUntil: "domcontentloaded",
      });
      await p.waitForSelector(".org-pope");
      assert.equal(await p.locator(".org-head").count(), 7);
      assert.equal(
        await p.locator("#num-names").textContent(),
        lang === "pt" ? "6.173" : "6,173",
      );
      await shot("tree");
      await p.locator(".org-pope").click();
      await p.locator(".org-modal .move-record").first().waitFor();
      await shot("person");
      await p.locator(".org-close").click();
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
        await p.locator('#church-results a[href="#church/parish/ihm"]').count(),
      );
      await shot("atlanta");
      await go("church/diocese/sj");
      await p.fill("#directory", "mogi guacu");
      await click("church/parish/mogi");
      await p.getByText("João Paulo Ferreira Ielo", { exact: true }).waitFor();
      await p.waitForTimeout(400);
      await shot("mogi");
      await click("church/changes");
      await p.selectOption("#notice-type", "transfer");
      await p.fill("#notice-q", "DesPres");
      await p.locator(".notice-row").first().waitFor();
      await shot("transfer");
      await click("church/world");
      await p.selectOption("#region", "South America");
      await p.fill("#directory", "sao joao da boa vista");
      await shot("world");
      await p.locator(".world-record a").first().click();
      await p.locator('.faith h2 + p a[href="#church/diocese/sj"]').waitFor();
      await shot("see");
      for (const [name, count] of [
        ["curia", 26],
        ["east", 23],
      ]) {
        await click("church/" + name);
        await p.locator(".office summary").first().click();
        assert.equal(await p.locator(".office").count(), count);
        await shot(name);
      }
      await click("church/history");
      assert.equal(await p.locator(".entry").count(), 20);
      await shot("churchhistory");
      await click("prayers");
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
