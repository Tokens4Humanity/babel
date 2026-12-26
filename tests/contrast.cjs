const pageURL = require("./path.cjs");
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const home =
  process.env.BABEL_URL ||
  require("node:url").pathToFileURL(process.cwd() + "/public/bible.html").href;
require("node:fs").mkdirSync("raw/review", { recursive: true });
function contrast() {
  const canvas = document
    .createElement("canvas")
    .getContext("2d", { willReadFrequently: true });
  const rgb = (s) => {
    if (!s.startsWith("color(")) return s.match(/[.\d]+/g).map(Number);
    canvas.fillStyle = s;
    canvas.fillRect(0, 0, 1, 1);
    return [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3);
  };
  function luma(c) {
    let [r, g, b] = c
      .map((v) => v / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const problems = new Set();
  for (const el of document.querySelectorAll(
    "input,select,button,summary,h1,h2,h3,a,p,b,small,span",
  )) {
    const style = getComputedStyle(el);
    if (
      !el.getClientRects().length ||
      style.opacity < 0.7 ||
      el.matches("input[type=range],:disabled") ||
      el.closest(
        ".folio,.map-art,.xref-figure,.arc-figure,.map-canvas,.likeness,.arc-stage",
      )
    )
      continue;
    if (
      !el.matches("input,select") &&
      ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())
    )
      continue;
    let bg;
    for (let n = el; n; n = n.parentElement) {
      const color = getComputedStyle(n).backgroundColor;

      const c = rgb(color);
      if (c.length < 4 || c[3] > 0.95) {
        bg = c;
        break;
      }
    }
    if (!bg) continue;
    for (const col of [
      style.color,
      ...(el.placeholder ? [getComputedStyle(el, "::placeholder").color] : []),
    ]) {
      if (!col.startsWith("rgb")) continue;
      const a = luma(bg),
        b = luma(rgb(col));
      const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
      if (ratio < (parseFloat(style.fontSize) >= 24 ? 3 : 4.5))
        problems.add(
          [el.id || el.className || el.tagName, ratio.toFixed(2), col, bg].join(
            " ",
          ),
        );
    }
  }
  return [...problems];
}
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const fallback = await b.newPage({ colorScheme: "dark" });
    await fallback.addInitScript(() => {
      window.matchMedia = undefined;
    });
    await fallback.goto(home, { waitUntil: "domcontentloaded" });
    await fallback.waitForSelector("#theme-switch", { timeout: 5000 });
    assert.equal(
      await fallback.locator("html").getAttribute("data-theme"),
      "light",
    );
    await fallback.click("#theme-switch");
    assert.equal(
      await fallback.locator("html").getAttribute("data-theme"),
      "dark",
    );
    await fallback.close();
    const failures = [];
    for (const width of [1280, 375]) {
      const p = await b.newPage({
        colorScheme: "dark",
        viewport: { width, height: 900 },
      });
      const lang = width === 375 ? "pt" : "en";
      await p.goto(pageURL(home, "/bible/church/changes", lang), {
        waitUntil: "domcontentloaded",
      });
      await p.waitForSelector("#notice-type");
      await p.evaluate(() => document.fonts.ready);
      await p.screenshot({ path: "raw/review/darkchanges" + width + ".png" });
      await p.selectOption("#notice-type", "transfer");
      await p.selectOption("#notice-year", "2026");
      await p.fill("#notice-q", "DesPres");
      assert.equal(
        await p.locator("#notice-count").textContent(),
        lang === "en"
          ? "1 notice · Announcement date"
          : "1 comunicado · Data do anúncio",
      );
      assert.deepEqual(await p.evaluate(contrast), []);
      await p.screenshot({ path: "raw/review/darkselected" + width + ".png" });
      for (const t of [
        "church/changes",
        "church/world",
        "church/curia",
        "religions",
        "religions/orthodox",
        "church/chart/dtoro",
        "church/east",
        "church/diocese/sj",
        "church",
        "church/history",
        "church/person/local-joao_paulo_ferreira_ielo",
        "translations",
        "authors",
        "books",
        "evidence",
        "homily",
        "homily/history",
        "homily/preaching",
        "prayers",
        "connections",
        "interpret",
        "manuscripts",
        "origins",
        "sources",
      ]) {
        await p.evaluate((t) => {
          Site.visit(t === "translations" ? "/bible" : "/bible/" + t);
        }, t);
        await p.waitForTimeout(140);
        if (t === "church") await p.waitForSelector(".org-pope");
        const problems = await p.evaluate(contrast);
        if (problems.length) {
          console.log(width, t, problems.slice(0, 7));
          failures.push(t);
        }
      }
      await p.close();
    }
    assert.deepEqual(failures, []);
    console.log("Contrast and missing system preference passed");
  } finally {
    await b.close();
  }
})();
