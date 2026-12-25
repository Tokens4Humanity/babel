const { chromium } = require("playwright");
const { pathToFileURL } = require("node:url");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const out = "raw/review";
fs.mkdirSync(out, { recursive: true });
(async () => {
  const browser = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const p = await browser.newPage({
      locale: "en-US",
      viewport: { width: 1350, height: 940 },
    });
    p.setDefaultTimeout(4500);
    const errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    await p.goto(
      process.env.BABEL_URL ||
        pathToFileURL(process.cwd() + "/public/index.html").href,
    );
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
      const link = p.getByRole("link", { name: label + " Tokens4Humanity" });
      assert.equal(
        await link.getAttribute("href"),
        "https://tokens4humanity.com/",
      );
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
    await act("concept:hell");
    const editionValues = (key) =>
      p
        .locator('select[data-act^="' + key + '"]')
        .evaluateAll((els) => els.map((el) => el.value));
    const ptEditions = ["PorAlmeida1911", "PorBLivre", "PorNVA"];
    assert.deepEqual(await editionValues("column"), ptEditions);
    assert.deepEqual(await editionValues("version"), [
      ptEditions[0],
      ptEditions[2],
    ]);
    assert.equal(
      await p
        .locator(".chart .node")
        .getByText("hell", { exact: true })
        .count(),
      0,
    );
    assert.deepEqual(
      await p.locator(".chart .node:not(.left)").allTextContents(),
      ["inferno", "inferno", "mundo dos mortos", "inferno", "Hades", "Sheol"],
    );
    await shot("pt-desktop");
    await act("node:PorAlmeida1911:0,1,2");
    await act("node:PorAlmeida1911:1");
    assert.deepEqual(
      await p.locator("#compare .compare mark").allTextContents(),
      ["inferno", "Hades"],
    );
    await act("heat:2:1");
    assert.deepEqual(await editionValues("version"), ptEditions.slice(1));
    assert.deepEqual(
      await p.locator("#compare .compare mark").allTextContents(),
      ["mundo dos mortos", "Sheol"],
    );
    await select("column0", "PorNVA");
    assert.deepEqual(await editionValues("column"), [...ptEditions].reverse());
    await act("en");
    assert.deepEqual(await editionValues("column"), [
      "Geneva1599",
      "KJV",
      "WEB",
    ]);
    await act("pt");
    assert.deepEqual(await editionValues("column"), [...ptEditions].reverse());
    await select("column0", "PorAlmeida1911");
    await p.locator('a[href="#manuscripts"]').click();
    await shot("mark");
    const divider = p.locator(".folio input");
    const bounds = await divider.boundingBox();
    const drag = async (start, end) => {
      const y = bounds.y + bounds.height * 0.5;
      await p.mouse.move(bounds.x + bounds.width * start, y);
      await p.mouse.down();
      await p.mouse.move(bounds.x + bounds.width * end, y, { steps: 12 });
      await p.mouse.up();
      assert.equal(Number(await divider.inputValue()), Math.round(100 * end));
    };
    await drag(0.52, 0.91);
    await drag(0.91, 0.18);
    await divider.press("Home");
    assert.equal(await divider.inputValue(), "0");
    await divider.press("ArrowRight");
    assert.equal(await divider.inputValue(), "1");
    await divider.press("End");
    assert.equal(await divider.inputValue(), "100");
    await act("original");
    assert.equal(await divider.inputValue(), "0");
    await act("half");
    await act("reading");
    for (const id of ["grc", "la", "gloss"]) {
      await act("layer:" + id);
      assert.equal(await p.locator(".scan-text").count(), 6);
      await select("focusVerse", "3");
      assert.equal(
        await p.locator(".reading-focus .verse").getAttribute("lang"),
        id === "gloss" ? "pt" : id,
      );
      await select("focusVerse", "8");
      await shot("overlay-" + id);
    }
    await act("half");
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
    const checkContribution = async (name) => {
      const link = p.getByRole("link", { name, exact: true });
      assert.equal(
        await link.getAttribute("href"),
        "https://github.com/Tokens4Humanity/babel",
      );
    };
    await checkContribution("Contribua com o Babel");
    await act("en");
    await checkContribution("Contribute to Babel");
    await shot("sources-en");
    await act("pt");
    await p.locator('nav a[href="#translations"]').click();
    await p.setViewportSize({ width: 375, height: 812 });
    for (const k of ["hell", "metanoia", "pistis", "hamartia", "ekklesia"]) {
      await act("concept:" + k);
      await top();
      assert.deepEqual(await editionValues("column"), ptEditions);
      assert.equal(await p.locator("#heat thead th").count(), 3);
      await shot("pt-" + k);
      if (k === "pistis") {
        await select("row", "1");
        assert.deepEqual(
          await p.locator("#compare .compare mark").allTextContents(),
          ["fé de", "fé de", "fé em", "fé Nele"],
        );
      }
    }
    await act("en");
    await act("concept:hell");
    await shot("phone");
    await footer("Created by", "footer-phone");
    const phone = await browser.newPage({
      locale: "en-US",
      viewport: { width: 375, height: 812 },
      isMobile: true,
      hasTouch: true,
    });
    await phone.goto(
      (process.env.BABEL_URL ||
        pathToFileURL(process.cwd() + "/public/index.html").href) +
        "#manuscripts",
    );
    await phone.evaluate(() => document.fonts.ready);
    const slider = phone.locator(".folio input");
    const box = await slider.boundingBox();
    const touch = await phone.context().newCDPSession(phone);
    for (const [type, percent] of [
      ["touchStart", 0.52],
      ["touchMove", 0.76],
      ["touchMove", 0.96],
      ["touchEnd", 0],
    ]) {
      const touchPoints = percent
        ? [{ x: box.x + box.width * percent, y: box.y + 0.5 * box.height }]
        : [];
      await touch.send("Input.dispatchTouchEvent", { type, touchPoints });
    }
    assert(Math.abs(Number(await slider.inputValue()) - 96) <= 1);
    await phone.screenshot({ path: out + "/overlay-phone.png" });
    await phone.close();
    const home =
      process.env.BABEL_URL ||
      pathToFileURL(process.cwd() + "/public/index.html").href;
    for (const locale of [
      "pt",
      "pt-BR",
      "pt-PT",
      "pt-AO",
      "en-US",
      "es-MX",
      "ja-JP",
    ]) {
      const first = await browser.newPage({
        locale,
        viewport: { width: 390, height: 844 },
      });
      if (locale === "pt-AO") {
        await first.addInitScript(() =>
          Object.defineProperty(window, "localStorage", {
            get() {
              throw new DOMException("Unavailable", "SecurityError");
            },
          }),
        );
      }
      if (locale === "en-US") {
        await first.addInitScript(() =>
          Object.defineProperty(navigator, "languages", {
            value: ["en-US", "pt-BR"],
          }),
        );
      }
      await first.goto(home);
      const language = () => first.locator("html").getAttribute("lang");
      const isPT = locale.startsWith("pt");
      assert.equal(await language(), isPT ? "pt-BR" : "en", locale);
      assert.equal(
        await first.locator('[data-act="column0"]').inputValue(),
        isPT ? "PorAlmeida1911" : "Geneva1599",
      );
      if (locale === "pt-PT" || locale === "es-MX") {
        await first.evaluate(() => document.fonts.ready);
        await first.screenshot({ path: out + "/auto-" + locale + ".png" });
      }
      if (isPT) {
        await first.locator('[data-act="en"]').click();
        assert.equal(await language(), "en");
        await first.reload();
        assert.equal(await language(), locale === "pt-AO" ? "pt-BR" : "en");
      } else {
        await first.locator('[data-act="pt"]').click();
        await first.reload();
        assert.equal(await language(), "pt-BR");
        await first.goto(home + "?lang=en#sources");
        assert.equal(await language(), "en");
        await first.goto(home + "?lang=pt#translations");
        assert.equal(await language(), "pt-BR");
        await first.locator('[data-act="en"]').click();
        if (process.env.BABEL_URL) {
          await first.reload();
          assert.equal(await language(), "en");
        }
      }
      await first.close();
    }
    assert.deepEqual(errors, []);
    console.log("Browser checks passed");
  } finally {
    await browser.close();
  }
})();
