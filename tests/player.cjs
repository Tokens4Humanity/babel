const pageURL = require("./path.cjs");
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const home = process.env.BABEL_URL || "https://babel.test/";
const live = !!process.env.LIVE_SPEECH;
const path = require("node:path");
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 845 },
      hasTouch: true,
      colorScheme: "dark",
    });
    const calls = [],
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("request", (r) => {
      if (r.url().includes("/api/speech/"))
        calls.push(r.url().split("/").at(-1));
    });
    p.on("response", (r) => {
      if (r.url().includes("/api/speech/"))
        console.log(
          r.status(),
          r.url().split("/").at(-1),
          r.headers()["server-timing"],
        );
    });
    if (!live) {
      const samples = new Int16Array(6000);
      for (let i = 0; i < samples.length; i++)
        samples[i] = Math.round(6000 * Math.sin(i / 15));
      const frames = [Buffer.from(samples.buffer).toString("base64")];
      await p.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (url.pathname.startsWith("/api/speech/")) {
          return route.fulfill({
            json: {
              rate: 24000,
              group: false,
              pcm: [frames],
            },
          });
        }
        const file = path.join(
          "public",
          url.pathname === "/"
            ? "index.html"
            : url.pathname === "/bible/homily"
              ? "bible/homily.html"
              : url.pathname,
        );
        return fs.existsSync(file)
          ? route.fulfill({ path: file })
          : route.abort();
      });
    }
    await p.addInitScript(() => {
      window.starts = [];
      const start = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        window.starts.push([performance.now(), this.buffer.duration]);
        return start.apply(this, args);
      };
      document.addEventListener(
        "click",
        (e) => {
          if (e.target.closest("[data-speech]")) window.at = performance.now();
        },
        true,
      );
    });
    await p.goto(pageURL(home, "/bible/homily", "en"), {
      waitUntil: "domcontentloaded",
    });
    async function play(id, n = 1, replay = false) {
      const line = p.locator('[data-speech="' + id + '"]');
      const from = await p.evaluate(() => window.starts.length);
      const old = calls.length;
      await line.tap();
      await p.waitForFunction(
        (start) =>
          window.starts.length > start ||
          /try|retry/i.test(
            document.querySelector("#speech-status").textContent,
          ),
        from,
        { timeout: 65000 },
      );
      const stats = await p.evaluate(
        (start) => [
          window.starts[start]?.[0] - window.at,
          window.starts[start]?.[1],
          document.querySelector("#speech-status").textContent,
        ],
        from,
      );
      console.log(id, stats);
      assert.equal(stats[2], "Playing");
      assert.equal(await line.getAttribute("aria-pressed"), "true");
      if (replay) {
        assert.equal(calls.length, old);
        assert(stats[0] < 500);
      }
      if (id === "rite-32-lines-1" && !replay) {
        fs.mkdirSync("raw/review", { recursive: true });
        await p.screenshot({ path: "raw/review/playing.png" });
      }
      if (n > 1 || !replay) {
        await p.waitForFunction(
          () => !document.querySelector("#speech-status").textContent,
          null,
          { timeout: 65000 },
        );
        assert.equal(await p.evaluate(() => window.starts.length), from + n);
      } else {
        await p.locator("#speech-stop").tap();
        assert.equal(await p.locator("#speech-status").textContent(), "");
      }
    }
    if (!live) {
      await play("rite-19-lines-0", 2);
      assert.deepEqual(calls, ["rite-19-lines-0", "rite-19-lines-0-1"]);
      await play("rite-19-lines-0", 2, true);
    }
    await play("rite-4-lines-1");
    await play("rite-4-lines-1", 1, true);
    await play("rite-40-lines-0");
    await play("rite-32-lines-0");
    await play("rite-32-lines-1");
    await play("rite-32-lines-1", 1, true);
    assert.deepEqual(errors, []);
    console.log("Player checks passed");
  } finally {
    await b.close();
  }
})();
