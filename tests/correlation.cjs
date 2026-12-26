const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { pathToFileURL } = require("node:url");
const base = process.env.BABEL_URL || "http://localhost:8787/";
const local = pathToFileURL(process.cwd() + "/public/index.html").href;

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    for (const [url, width, locale] of [
      [base, 1440, "en"],
      [base, 375, "pt-BR"],
      [local, 320, "en"],
    ]) {
      const page = await browser.newPage({
        locale,
        viewport: { width, height: 900 },
        colorScheme: width === 375 ? "dark" : "light",
      });
      const errors = [];
      page.setDefaultTimeout(7500);
      page.on("pageerror", (err) => errors.push(err.message));
      page.on("requestfailed", (req) => {
        // Chrome may cancel a pending favicon request when moving to the next page.
        const reason = req.failure().errorText;
        if (
          reason === "net::ERR_ABORTED" &&
          req.url().includes("/assets/flags/")
        )
          return;
        if (
          reason === "net::ERR_ABORTED" &&
          req.resourceType() === "other" &&
          req.url().endsWith("/assets/babel.svg")
        )
          return;
        errors.push([req.url(), reason]);
      });
      await page.goto(url);
      await page.locator(".volume").first().click();
      await page.waitForSelector("#country-search");
      assert.equal(await page.locator("nav a").count(), 7);
      const pick = async (id, term) => {
        await page.fill("#" + id, term);
        await page.press("#" + id, "Enter");
      };
      const selection = (id) => page.getAttribute("#" + id, "data-picked");
      assert.equal(await selection("side-a"), "brazil");
      assert.equal(await selection("side-b"), "united-states");
      await pick("side-b", "FRA");
      assert.equal(await selection("side-b"), "france");
      await page.click(".match-hero .action");
      await page.waitForFunction(
        () => !!document.querySelector(".match-view #side-b")?.oninput,
      );
      assert.equal(await selection("side-b"), "france");
      assert.equal(await selection("scope"), "expanded");
      const scope = async (i) => {
        await page.click("#scope");
        await page.locator("#scope-options [role=option]").nth(i).click();
      };
      assert.equal(await page.innerText(".agreement strong"), "53%");
      assert.match(await page.innerText(".shared-count"), /37\/40.*18\/40/);
      await page.click('[data-step="1"]');
      assert.match(await page.innerText(".shared-count"), /5\/5.*4\/5/);
      await page.click("[data-flip]");
      assert.match(await page.innerText(".battle"), /1946 ¶11/);
      await page.click('[data-step="0"]');
      await scope(0);
      assert.equal(await page.innerText(".agreement strong"), "24%");
      if (url !== local) {
        await page.reload();
        assert.equal(await selection("scope"), "original");
        assert.equal(await page.innerText(".agreement strong"), "24%");
      }
      await scope(1);
      assert.equal(await page.innerText(".agreement strong"), "53%");
      await pick("side-b", "USA");
      assert.equal(await page.innerText(".agreement strong"), "34%");
      assert.equal(await page.locator(".battle .match-row").count(), 7);
      await page.click('[data-move="1"]');
      await page.click("[data-flip]");
      assert.match(await page.innerText(".battle"), /HEALTHR/);
      await page.click("[data-flip]");
      await page.click('[data-step="0"]');
      await page.locator("nav a").nth(3).click();
      await page.waitForFunction(
        () => !!document.querySelector("#scenario-country")?.oninput,
      );
      assert.equal(await page.locator(".future-line").count(), 2);
      assert.match(await page.innerText(".future-line.rights"), /6 \/ 6/);
      await page.click('[data-window="20"]');
      assert.doesNotMatch(
        await page.innerText(".future-line.rights"),
        /6 \/ 6/,
      );
      await page.click('[data-window="50"]');
      await pick("scenario-country", "USA");
      assert.equal(await selection("scenario-country"), "united-states");
      await page.locator("nav a").nth(4).click();
      await page.waitForFunction(
        () =>
          !!document.querySelector("main")?.onclick &&
          !!document.querySelector(".answers"),
      );
      const cards = page.locator("[data-guess]");
      const countries = () =>
        cards.evaluateAll((buttons) => buttons.map((b) => b.dataset.guess));
      const sizes = () =>
        cards.evaluateAll((buttons) =>
          buttons.map((b) => [b.offsetWidth, b.offsetHeight]),
        );
      for (let n = 0; n < 3; n++) {
        assert.equal(await cards.count(), 2);
        assert.equal(new Set(await countries()).size, 2);
        const before = await sizes();
        assert(Math.abs(before[0][0] - before[1][0]) <= 1);
        const expected = await page.evaluate(() => {
          const label = document.querySelector(".quiz h2").textContent;
          const labels = Correlation.concepts((en, pt) =>
            document.documentElement.lang === "en" ? en : pt,
          );
          const field = Object.keys(labels).find((k) => labels[k] === label);
          const idx = Object.values(window.Characteristics.axes)
            .flat()
            .indexOf(field);
          return [...document.querySelectorAll("[data-guess]")]
            .filter((button) => {
              const record = Scope.record(button.dataset.guess, 2023, "expanded");
              if (record.edits?.[field]) return true;
              const code = record.answers[idx];
              return (
                code === 1 ||
                (field === "strike" && code === 2) ||
                (field === "safework" && code === 3) ||
                (field === "oversght" && code < 4)
              );
            })
            .map((b) => b.dataset.guess);
        });
        assert.equal(expected.length, 1);
        await page
          .locator(
            n === 1
              ? '[data-guess]:not([data-guess="' + expected[0] + '"])'
              : '[data-guess="' + expected[0] + '"]',
          )
          .first()
          .click();
        assert.equal(
          await page.getAttribute('[data-result="correct"]', "data-guess"),
          expected[0],
        );
        assert.equal(
          await page.locator('[data-result="incorrect"]').count(),
          n === 1 ? 1 : 0,
        );
        assert.deepEqual(await sizes(), before);
        assert.equal(await page.locator("[data-guess]:disabled").count(), 2);
        await page.click("[data-next]");
      }
      await page.click('[data-mode="fixed"]');
      for (const id of ["quiz-a", "quiz-b"]) {
        await page.click("#" + id);
        const choices = page.locator("#" + id + "-options [role=option]");
        assert.equal(await choices.count(), 183);
        await page.press("#" + id, "Escape");
      }
      await pick("quiz-b", "pol");
      const poland = new Set();
      for (let n = 0; n < 6; n++) {
        assert.deepEqual(await countries(), ["brazil", "poland"]);
        poland.add(await page.innerText(".quiz h2"));
        await cards.nth(n % 2).click();
        const years = await page.locator(".quiz-years span").allTextContents();
        assert.match(years[0], /2023/);
        assert.match(years[1], /(?:carried forward from|reaproveitados de) 1997/);
        assert.match(await page.innerText('[role="status"]'), /CCP (810|10382)/);
        await page.click("[data-next]");
      }
      assert.equal(poland.size, 6);
      await pick("quiz-a", "USA");
      await pick("quiz-b", "BRA");
      const topics = new Set();
      for (let n = 0; n < 4; n++) {
        assert.deepEqual(await countries(), ["united-states", "brazil"]);
        topics.add(await page.innerText(".quiz h2"));
        await cards.nth(n % 2).click();
        await page.click("[data-next]");
      }
      assert.equal(topics.size, 4);
      if (url !== local) {
        await page.reload();
        await page.waitForSelector("#quiz-a");
        assert.deepEqual(await countries(), ["united-states", "brazil"]);
      }
      await page.click('[data-mode="random"]');
      assert.equal(await page.locator("#quiz-a").count(), 0);
      assert.equal(await cards.count(), 2);
      await page.locator("nav a").first().click();
      await page.fill("#country-search", "Brazil");
      await page.locator(".country-list li:visible a").first().click();
      await page.waitForSelector("#find-change:visible");
      assert.equal(await page.locator(".enactment").count(), 149);
      await page.fill("#find-change", "2023");
      assert.equal(await page.locator(".annual li:visible").count(), 1);
      assert.match(await page.innerText(".annual li:visible"), /EC 132/);
      await page.fill("#find-change", "");
      await page.click('[data-filter="gap"]');
      assert.equal(
        await page.locator(".annual li:visible:not([data-kind=gap])").count(),
        0,
      );
      await page.click('[data-filter="changes"]');
      await page.locator(".change summary:visible").first().click();
      assert.match(await page.innerText(".change[open]"), /CCP/);
      await page.locator(".opening").click();
      await page.waitForSelector("#export-data:visible");
      const country = () => selection("focus-country");
      assert.equal(await page.locator(".balance tbody tr").count(), 168);
      assert.equal(await selection("scope"), "expanded");
      assert.match(await page.innerText(".to-rank"), /#142/);
      assert.equal(
        await page.getAttribute(".dot.current", "data-lead"),
        "brazil",
      );
      assert.equal(await page.locator(".dot.current img").count(), 1);
      assert.match(await page.innerText('.same a[href*="b=nicaragua"]'), /86%/);
      assert.match(await page.innerText('.same a[href*="b=zimbabwe"]'), /78%/);
      assert.match(
        await page.getAttribute('.same a[href*="b=nicaragua"]', "href"),
        /scope=expanded/,
      );
      const activeFlag = () => page.getAttribute(".dot.current img", "src");
      await pick("focus-country", "Poland");
      assert.equal(await country(), "poland");
      assert.match(await activeFlag(), /flags\/pl\.svg$/);
      const group = await page.getAttribute(".dot.current", "data-group");
      await page.locator(".dot.current").hover();
      assert.match(await page.innerText(".plot-tip"), /^(Poland|Polônia),/);
      await pick("focus-country", "France");
      assert.match(await activeFlag(), /flags\/fr\.svg$/);
      assert.match(
        await page.getAttribute(`.dot[data-group="${group}"] img`, "src"),
        /flags\/ru\.svg$/,
      );
      assert.equal(await page.innerText(".feature:first-child b"), "67");
      await scope(2);
      await pick("focus-country", "Cameroon");
      assert.equal(await page.innerText(".feature:first-child b"), "—");
      await scope(0);
      await pick("focus-country", "Brazil");
      assert.match(await page.innerText(".to-rank"), /#141/);
      await scope(1);
      await page.click('[data-band="4"]');
      const subset = await page.locator(".balance tbody tr").count();
      assert(subset > 0 && subset < 168);
      await page.click('[data-band="-1"]');
      await pick("axis-third", locale === "en" ? "Tax" : "Tributos");
      assert.equal(await page.locator(".balance tbody tr").count(), 146);
      await page.focus("#priority");
      await page.keyboard.press("End");
      assert.equal(await page.inputValue("#priority"), "100");
      assert.equal(
        await page.evaluate(() => {
          const rows = Correlation.sample(Correlation.defaults(), (x) => x)
            .outcome.sample;
          return rows.every((r, i) => !i || r.z >= rows[i - 1].z);
        }),
        true,
      );
      await pick("axis-third", locale === "en" ? "None" : "Nenhuma");
      assert.equal(await country(), "brazil");
      await page.locator(".brand img").evaluate((img) => img.decode());
      assert.equal(await page.locator(".feature").count(), 7);
      if (width === 1440) {
        const stats = await page.evaluate(() => {
          const options = Correlation.defaults();
          const sample = (params) =>
            Correlation.sample({ ...options, ...params }, (en) => en);
          const data = sample({});
          const ids = Object.keys(window.Characteristics.axes);
          const counts = ids.flatMap((x, i) =>
            ids.slice(i + 1).map((y) => sample({ x, y }).plotted.length),
          );
          return {
            full: data.rows.filter((row) =>
              Object.values(row.scores).every(Number.isFinite),
            ).length,
            range: data.rows.every((row) =>
              Object.values(row.scores).every(
                (v) => v === null || (v >= 0 && v <= 100),
              ),
            ),
            min: Math.min(...counts),
            r: data.r,
            original: sample({ scope: "original" }).r,
            direct: sample({ include: false }).r,
            constant: Correlation.pearson([1, 1, 1], [1, 2, 3]),
          };
        });
        assert.equal(stats.full, 164);
        assert.equal(stats.range, true);
        assert(stats.min >= 100);
        assert(Math.abs(stats.original - 0.6131311128126805) < 1e-12);
        assert(Math.abs(stats.r - 0.5957571257938189) < 1e-12);
        assert(Math.abs(stats.direct - 0.5419213848892283) < 1e-12);
        assert.equal(stats.constant, null);
      }
      assert.match(await page.locator(".plot-meta").innerText(), /171.+89/s);
      assert.equal(await page.locator(".score-list tbody tr").count(), 199);
      await page.locator(".feature summary").first().click();
      assert.match(
        await page.locator(".feature[open]").innerText(),
        /HEALTHR · 1 · 6; 196/,
      );
      await page.locator(".dot.current").click();
      assert.notEqual(await country(), "brazil");
      assert.equal(await page.getAttribute(".dot.current", "data-lead"), await country());
      await page.click('.same button[data-key="brazil"]');
      assert.equal(await country(), "brazil");
      await pick("focus-country", "albania");
      assert.match(await page.locator(".record-year").innerText(), /2008/);
      await page.uncheck("#imputed");
      assert.match(await page.locator(".plot-meta").innerText(), /82.+0/s);
      assert.equal(await page.locator(".dot.current").count(), 0);
      await pick("axis-year", "2010");
      await pick("axis-x", "civi");
      assert.equal(await selection("axis-y"), "social");
      await pick("axis-y", "econ");
      await pick("focus-country", "USA");
      if (url === base) {
        await page.reload();
        assert.equal(await page.inputValue("#axis-year"), "2010");
        assert.equal(await country(), "united-states");
      }
      await page.click(
        locale === "en" ? '[data-language="pt"]' : '[data-language="en"]',
      );
      assert.equal(await selection("axis-y"), "market");
      assert.equal(await country(), "united-states");
      assert.equal(await page.isChecked("#imputed"), false);
      assert.equal(await selection("scope"), "expanded");
      await pick("focus-country", "vatican-city");
      assert.equal(await page.locator(".dot.current").count(), 0);
      await page.click(".score-list summary");
      await page.click('.score-list table button[data-key="brazil"]');
      assert.equal(await country(), "brazil");
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        page.click("#export-data"),
      ]);
      const csv = fs.readFileSync(await download.path(), "utf8").split("\r\n");
      assert.equal(csv.length, 200);
      assert(csv.slice(1).every((line) => line.includes('"expanded"')));
      assert.match(csv.find((line) => line.includes('"france"')), /healthr/);
      assert.match(csv[0], /"plotted","social","civil"/);
      assert(csv.some((line) => line.includes('"brazil","2010"')));
      await page.click(".country-link");
      await page.waitForSelector("#find-change:visible");
      await page.locator("nav a").last().click();
      await page.waitForSelector(".methodology");
      assert.equal(await page.locator(".methodology details").count(), 7);
      assert.equal(await page.locator("#sources tbody tr").count(), 199);
      assert.deepEqual(errors, []);
      await page.close();
      console.log(
        width,
        "navigation, tied scores, source details, time, filters, missing data and CSV passed",
      );
    }
  } finally {
    await browser.close();
  }
})();
