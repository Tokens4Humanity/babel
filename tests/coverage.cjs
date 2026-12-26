const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const path = require("./path.cjs");
const home = process.env.BABEL_URL || "http://localhost:8787/";
const fs = require("node:fs");
fs.mkdirSync("raw/review", { recursive: true });
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const [width, lang] of [
      [1440, "en"],
      [390, "pt"],
      [320, "en"],
    ]) {
      const p = await browser.newPage({
        viewport: { width, height: 930 },
        colorScheme: width === 390 ? "dark" : "light",
      });
      const errors = [];
      p.on("pageerror", (e) => {
        errors.push(e.message);
        console.error(e.message);
      });
      p.setDefaultTimeout(18000);
      const shot = async (n) => {
        await p.evaluate(() => document.fonts.ready);
        await p.screenshot({
          path: "raw/review/coverage-" + n + "-" + width + ".png",
        });
        assert(
          await p.evaluate(() => document.body.scrollWidth <= innerWidth + 1),
          n,
        );
      };
      await p.goto(path(home, "/bible/church/coverage", lang), {
        waitUntil: "domcontentloaded",
      });
      await p.waitForSelector(".coverage-list article");
      await shot("main");
      await p
        .locator(".coverage-countries details")
        .last()
        .locator("summary")
        .click();
      const country = p
        .locator(".coverage-countries details[open] [data-country]")
        .first();
      if (await country.count()) {
        const value = await country.getAttribute("data-country");
        await country.click();
        assert.equal(await p.locator("#coverage-country").inputValue(), value);
        assert(
          (await p.locator(".coverage-summary").innerText()).includes(value),
        );
        assert(
          Number(
            await p
              .locator('.coverage-counts [data-coverage="units"] b')
              .innerText(),
          ) < 3206,
        );
        await p.locator("#coverage-country").selectOption("Poland");
        await p.waitForSelector('[data-unit="dpozn"]');
        assert.equal(
          (await p
            .locator('.coverage-counts [data-coverage="named"] b')
            .innerText()
            .then((s) => Number(s.replace(/\D/g, "")))) > 1900,
          true,
        );
        await shot("poland");
        await p.locator("#coverage-country").selectOption("");
      }
      if (await p.locator(".coverage-countries details[open]").count())
        await p.locator(".coverage-countries details[open] summary").click();
      console.log(width, await p.locator(".coverage-counts").innerText());
      await p.locator('[data-coverage="failed"]').click();
      await p.waitForSelector(".coverage-failed");
      await p.locator('[data-failure="directory"]').click();
      assert(await p.locator(".coverage-list article").count());
      await p.locator('[data-failure="parish"]').click();
      assert(p.url().includes("type=parish"));
      assert(await p.locator(".coverage-list article").count());
      await shot("failed");
      await p.locator('[data-coverage="empty"]').click();
      await p.waitForSelector(".coverage-list article");
      await p.locator('.coverage-counts [data-coverage="units"]').click();
      await p.fill("#coverage-search", "Toronto");
      await p.locator('[data-unit="dtoro"]').click();
      await p.fill("#coverage-search", "Lemieux");
      await shot("people");
      await p.locator(".coverage-list article b a").first().click();
      await p.waitForSelector("#org-sheet .org-card");
      await shot("parish");
      const person = p
        .locator('#org-sheet button[data-person^="staff-"]')
        .first();
      await person.click();
      if (await p.locator(".path-target").count())
        await p.locator(".path-target").click();
      await p.waitForSelector("dialog .person-detail");
      assert(await p.locator("dialog a[href^='https://']").count());
      await shot("record");
      await p.keyboard.press("Escape");
      await p.goto(path(home, "/bible/church/chart/dtoro", lang), {
        waitUntil: "domcontentloaded",
      });
      await p.waitForSelector("#org-sheet [data-branch^=par-]");
      assert(
        (await p.locator("#org-sheet [data-branch^=par-]").count()) >= 190,
      );
      await shot("toronto");
      await p.locator(".org-search input").fill("Christopher Lemieux");
      await p.locator("#org-matches [data-person]").first().click();
      await p.waitForSelector(".path-target");
      await shot("path");
      await p.reload({ waitUntil: "domcontentloaded" });
      await p.waitForSelector(".path-target");
      const poznan = new URL(path(home, "/bible/church/chart/dpozn", lang));
      poznan.searchParams.set("parish", "46346aa6271a52");
      await p.goto(poznan.href, { waitUntil: "domcontentloaded" });
      await p
        .locator("#org-sheet")
        .getByText("Krzysztof Frąszczak", { exact: true })
        .first()
        .waitFor();
      assert(
        (await p.locator("#org-sheet").innerText()).includes("Henryk Nowak"),
      );
      await shot("poznan");
      assert.deepEqual(errors, []);
      await p.close();
    }
  } finally {
    await browser.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
