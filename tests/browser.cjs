const pageURL = require("./path.cjs");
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
      (process.env.BABEL_URL &&
        new URL("/bible", process.env.BABEL_URL).href) ||
        pathToFileURL(process.cwd() + "/public/bible.html").href,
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
    // On phones, collapsing browser chrome can fire many resize events.
    const firstColumn = p.locator("select[data-act=column0]");
    const priorEdition = await firstColumn.inputValue();
    await p.evaluate(() => {
      for (let i = 0; i < 20; i++) window.dispatchEvent(new Event("resize"));
    });
    await firstColumn.selectOption({ index: 1 });
    await firstColumn.selectOption(priorEdition);
    assert.equal(await p.locator(".series select[data-act=series]").count(), 1);
    assert.equal(await p.locator(".diagram").count(), 1);
    assert.deepEqual(await p.locator(".concepts a").allTextContents(), [
      "Hell",
      "Repentance",
      "Faith",
      "Sin",
      "Church",
      "God",
      "Christ",
    ]);
    for (const k of ["god", "christ"]) {
      await act("concept:" + k);
      await top();
      await shot("desktop-" + k);
      assert.equal(
        await p.locator("#heat tbody tr").count(),
        k === "god" ? 5 : 4,
      );
      assert.deepEqual(
        await p.locator(".compare mark").allTextContents(),
        k === "god" ? ["Lord", "Yahweh"] : ["Christ", "anointed"],
      );
      await p.locator(".usage summary").click();
      assert.equal(await p.locator(".usage mark").count(), 4);
      await shot("reading-" + k);
      await p.locator(".usage summary").click();
      if (k === "god") {
        await act("node:KJV:0,1,2");
        await act("node:KJV:0");
        await act("parallel");
        assert.match(await p.locator("dialog").innerText(), /109:1/);
        assert.equal(await p.locator("dialog mark").count(), 2);
        await act("close");
        await act("node:source:1");
        assert.deepEqual(await p.locator(".compare mark").allTextContents(), [
          "אֲדֹנָ֥י",
          "Lord",
        ]);
        await select("row", "3");
        await act("parallel");
        assert.match(await p.locator("dialog").innerText(), /81:1/);
        assert.equal(await p.locator("dialog mark").count(), 2);
        await act("close");
        await select("row", "4");
        await act("parallel");
        assert.deepEqual(await p.locator("dialog mark").allTextContents(), [
          "θεόν",
          "Deum",
        ]);
        await act("close");
      } else {
        await act("node:source:1,3");
        await act("node:source:1");
        assert.deepEqual(await p.locator(".compare mark").allTextContents(), [
          "χριστοῦ",
          "Christ",
        ]);
      }
    }
    await act("concept:ekklesia");
    await p.locator(".usage summary").click();
    await shot("greek");
    await act("concept:hell");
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
    for (const k of [
      "hell",
      "metanoia",
      "pistis",
      "hamartia",
      "ekklesia",
      "god",
      "christ",
    ]) {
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
    const enEditions = ["Geneva1599", "KJV", "WEB"];
    assert.deepEqual(await editionValues("column"), enEditions);
    assert.deepEqual(
      await p.locator(".chart .node:not(.left) small").allTextContents(),
      ["hell", "graue", "hell", "Gehenna", "Hades", "Sheol"],
    );
    assert.match(await p.locator(".chart").innerText(), /sepultura/);
    const scores = () =>
      p
        .locator("#heat td button")
        .evaluateAll((els) =>
          els.map((el) =>
            el.getAttribute("aria-label").split(" ").slice(2).join(" "),
          ),
        );
    const before = await scores();
    await act("en");
    assert.deepEqual(await scores(), before);
    await act("pt");
    await act("parallel");
    assert.deepEqual(await p.locator("dialog mark").allTextContents(), [
      "ᾅδην",
      "inferno",
    ]);
    await shot("parallel");
    await act("close");
    await select("series", "pt");
    await top();
    const ptEditions = ["PorAlmeida", "PorFigueiredo", "PorBLivre", "PorNVA"];
    assert.deepEqual(await editionValues("column"), ptEditions);
    assert.deepEqual(await editionValues("version"), [
      ptEditions[0],
      ptEditions[3],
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
      [
        "inferno",
        "inferno",
        "inferno",
        "mundo dos mortos",
        "inferno",
        "Hades",
        "Sheol",
      ],
    );
    await shot("pt-desktop");
    await act("node:PorAlmeida:0,1,2");
    await act("node:PorAlmeida:1");
    assert.deepEqual(
      await p.locator("#compare .compare mark").allTextContents(),
      ["inferno", "Hades"],
    );
    assert.match(
      await p.locator("#compare .compare").innerText(),
      /Vida no sepulchro/,
    );
    await select("row", "2");
    assert.match(await p.locator("#compare .compare").innerText(), /1819/);
    await act("heat:2:0");
    assert.deepEqual(await editionValues("version"), ptEditions.slice(0, 2));
    assert.deepEqual(
      await p.locator("#compare .compare mark").allTextContents(),
      ["inferno", "Inferno"],
    );
    await act("neighbors");
    await act("heat:2:1");
    assert.deepEqual(await editionValues("version"), ["PorBLivre", "PorNVA"]);
    assert.deepEqual(
      await p.locator("#compare .compare mark").allTextContents(),
      ["mundo dos mortos", "Sheol"],
    );
    await act("neighbors");
    await select("column0", "PorNVA");
    const swapped = ["PorNVA", "PorFigueiredo", "PorBLivre", "PorAlmeida"];
    assert.deepEqual(await editionValues("column"), swapped);
    await act("en");
    assert.deepEqual(await editionValues("column"), swapped);
    await act("pt");
    assert.deepEqual(await editionValues("column"), swapped);
    await select("column0", "PorAlmeida");
    await p.locator('a[href="/bible/manuscripts"]').click();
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
    await p.locator('nav a[href="/bible/sources"]').click();
    await p.locator('a[href="/bible/origins"]').click();
    await p.locator(".history-pair summary").first().click();
    await shot("origins");
    await p.locator('a[href="/bible/sources"]').click();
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
    await p.locator('nav a[href="/bible"]').click();
    await p.setViewportSize({ width: 375, height: 812 });
    for (const k of [
      "hell",
      "metanoia",
      "pistis",
      "hamartia",
      "ekklesia",
      "god",
      "christ",
    ]) {
      await act("concept:" + k);
      await top();
      assert.deepEqual(await editionValues("column"), ptEditions);
      assert.equal(await p.locator("#heat thead th").count(), 5);
      await shot("pt-" + k);
      if (k === "god" || k === "christ") {
        await p.locator(".usage summary").click();
        await p.locator(".usage").scrollIntoViewIfNeeded();
        await shot("usage-phone-" + k);
        await p.locator(".usage summary").click();
        if (k === "christ") {
          await select("row", "2");
          assert.match(await p.locator(".compare").innerText(), /Jo 1:42/);
          await select("row", "0");
          await select("version0", "PorFigueiredo");
          assert.match(await p.locator(".compare").innerText(), /em Conselho/);
          await p.locator(".compare").scrollIntoViewIfNeeded();
          await shot("conselho");
        }
        await act("heat:1:3");
        assert.deepEqual(
          await p.locator(".compare mark").allTextContents(),
          k === "god" ? ["Senhor", "Senhor"] : ["Ungido", "Ungido"],
        );
      }
      if (k === "metanoia") {
        for (const [i, word] of [
          [0, "emendai-vos"],
          [1, "conversão"],
        ]) {
          await act("node:PorAlmeida:" + i);
          const scan = p.locator(".detail img");
          await scan.evaluate((el) => el.decode());
          assert((await p.locator("#compare").innerText()).includes(word));
          await shot("spelling-" + i);
        }
      }
      if (k === "pistis") {
        await select("row", "1");
        assert.deepEqual(
          await p.locator("#compare .compare mark").allTextContents(),
          ["fé de", "fé de", "fé em", "fé Nele"],
        );
      }
    }
    await act("concept:ekklesia");
    await p.locator(".usage summary").click();
    assert.equal(await p.locator(".usage mark").count(), 4);
    await p.locator(".usage").scrollIntoViewIfNeeded();
    await shot("greek-phone");
    await select("series", "en");
    await act("concept:hell");
    await top();
    await shot("phone-gloss");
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
      pageURL(
        (process.env.BABEL_URL &&
          new URL("/bible", process.env.BABEL_URL).href) ||
          pathToFileURL(process.cwd() + "/public/bible.html").href,
        "/bible/manuscripts",
      ),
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
      (process.env.BABEL_URL &&
        new URL("/bible", process.env.BABEL_URL).href) ||
      pathToFileURL(process.cwd() + "/public/bible.html").href;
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
        "Geneva1599",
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
        await first.goto(pageURL(home, "/bible/sources", "en"));
        assert.equal(await language(), "en");
        await first.goto(pageURL(home, "/bible", "pt"));
        assert.equal(await language(), "pt-BR");
        await first.locator('[data-act="en"]').click();
        if (process.env.BABEL_URL) {
          await first.reload();
          assert.equal(await language(), "en");
        }
      }
      if (locale === "pt-PT") {
        await first.goto(
          pageURL(home, "/bible/translations/metanoia?editions=pt", "pt"),
        );
        assert.equal(
          await first.locator('[data-act="column0"]').inputValue(),
          "PorAlmeida",
        );
        assert.match(await first.locator(".chart").innerText(), /emendai-vos/);
      }
      await first.close();
    }
    assert.deepEqual(errors, []);
    console.log("Browser checks passed");
  } finally {
    await browser.close();
  }
})();
