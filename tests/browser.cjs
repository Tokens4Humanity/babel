const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const out = "raw/review";
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const p = await browser.newPage({ viewport: { width: 1350, height: 940 } });
    p.setDefaultTimeout(4500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    await p.goto(process.env.BABEL_URL || pathToFileURL(process.cwd() + "/public/index.html").href);
    await p.evaluate(() => document.fonts.ready);
    const shot = async (n) => {
      await p.waitForTimeout(100);
      await p.screenshot({ path: out + "/" + n + ".png" });
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        "horizontal overflow " + n,
      );
    };
    const act = (a) =>
      p
        .locator('[data-act="' + a + '"]')
        .first()
        .click();
    const select = (a, v) =>
      p.locator('select[data-act="' + a + '"]').selectOption(v);
    const top = () => p.evaluate(() => window.scrollTo(0, 0));
    const footer = async (label, name) => {
      const link = p.getByRole("link", {name: label + " Tokens4Humanity"});
      assert.equal(await link.getAttribute("href"), "https://tokens4humanity.com/");
      await link.scrollIntoViewIfNeeded();
      await shot(name);
      await top();
    };
    await shot("front");
    await footer("Created by", "footer");
    await act("node:KJV:0,1,2");
    await p.locator("dialog button").last().click();
    assert((await p.locator("#compare").innerText()).includes("Psalm"));
    await select("version0", "source");
    await act("swap");
    await p.locator("#compare summary").click();
    assert.equal(await p.locator("#compare mark").count(), 3);
    await act("control");
    await act("heat:1:4");
    await act("modelHelp");
    await act("close");
    await select("column0", "Wycliffe");
    await select("column1", "Tyndale");
    await act("graphHelp");
    await act("close");
    await select("column0", "Geneva1599");
    await select("column1", "KJV");
    for (const k of ["hell", "metanoia", "pistis", "hamartia", "ekklesia"]) {
      await act("concept:" + k);
      const count = await p.locator("[data-act=row] option").count();
      for (let i = 0; i < count; i++) {
        await select("row", String(i));
        for (const ed of await p
          .locator("[data-act=version1] option")
          .evaluateAll((a) => a.map((e) => e.value))) {
          await select("version1", ed);
          assert.equal(
            await p.locator("#compare .compare mark").count(),
            k === "pistis" && i === 1 ? 4 : 2,
            k + i + ed,
          );
        }
      }
    }
    await act("pt");
    await p.locator('a[href="#manuscripts"]').click();
    await shot("mark");
    await footer("Criado por", "footer-pt");
    for (const i of [2, 0, 1]) {
      await act("w:" + i);
      await act("spaces");
      await act("continuous");
      await act("reveal");
      await p.locator("#reveal").waitFor();
      if (i === 0) await shot("john");
    }
    await p.locator('a[href="#origins"]').click();
    await p.locator(".entry summary").first().click();
    await shot("origins");
    await p.locator('a[href="#sources"]').click();
    await shot("sources");
    await p.locator('a[href$="/CONTRIBUTING.md"]').waitFor();
    await p.locator('nav a[href="#translations"]').click();
    await p.setViewportSize({ width: 375, height: 812 });
    for (const k of ["hell", "metanoia", "pistis", "hamartia", "ekklesia"]) {
      await act("concept:" + k);
      await top();
      await shot("pt-" + k);
    }
    await act("en");
    await act("concept:hell");
    await shot("phone");
    await footer("Created by", "footer-phone");
    assert.deepEqual(errors, []);
    console.log("Browser checks passed");
  } finally {
    await browser.close();
  }
})();
