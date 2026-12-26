import assert from "node:assert/strict";
import worker, { interval } from "../scripts/video.mjs";

assert.deepEqual(interval("bytes=2-5", 9), [2, 5]);
assert.deepEqual(interval("bytes=6-", 9), [6, 8]);
assert.deepEqual(interval("bytes=-2", 9), [7, 8]);
assert.deepEqual(interval("bytes=6-80", 9), [6, 8]);
assert.deepEqual(interval("bytes=9-", 9), []);
assert.deepEqual(interval("bytes=0-1,4-5", 9), null);

globalThis.FixedLengthStream = class extends TransformStream {
  constructor() {
    super();
  }
};
const env = {
  ASSETS: {
    fetch() {
      const body = new ReadableStream({
        start(c) {
          for (const word of ["abc", "def", "ghi"])
            c.enqueue(new TextEncoder().encode(word));
          c.close();
        },
      });
      return new Response(body, { headers: { "content-length": 9 } });
    },
  },
};
for (const media of ["Babel.mp4", "Church.mp4"])
  for (const [range, status, expected] of [
    ["0-0", 206, "a"],
    ["6-", 206, "ghi"],
    ["2-7", 206, "cdefgh"],
    ["9-", 416, ""],
    ["-2", 206, "hi"],
  ]) {
    const req = new Request("https://babel.tokens4humanity.com/" + media, {
      headers: { range: "bytes=" + range },
    });
    const r = await worker.fetch(req, env);
    assert.equal(r.status, status);
    assert.equal(await r.text(), expected);
  }
console.log("Video range checks passed");
const { readFileSync, statSync } = await import("node:fs");
const config = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
assert.equal(Number(config.vars.FILM_BYTES), statSync("public/Babel.mp4").size);
assert.equal(
  Number(config.vars.CHURCH_BYTES),
  statSync("public/Church.mp4").size,
);
