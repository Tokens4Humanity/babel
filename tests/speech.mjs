import assert from "node:assert/strict";
import { speech } from "../scripts/speech.mjs";
let calls = 0;
const env = {
  OPENROUTER_API_KEY: "fake",
  VOICE_LIMIT: { limit: async () => ({ success: true }) },
  VOICE_TOTAL: { limit: async () => ({ success: true }) },
};
const origin = "https://babel.tokens4humanity.com";
const request = (id, change = {}) =>
  new Request(origin + "/api/speech/" + id, {
    method: "POST",
    headers: { Origin: origin, "X-Babel-Speech": "1" },
    ...change,
  });
const line = "rite-4-lines-1";
global.fetch = async (url, options) => {
  assert.equal(
    url,
    "https://openrouter.ai/api/alpha/realtime?model=openai/gpt-realtime-2.1-mini",
  );
  assert.equal(options.headers.Authorization, "Bearer fake");
  calls++;
  const listeners = {};
  return {
    webSocket: {
      addEventListener(k, f) {
        listeners[k] = f;
      },
      accept() {},
      close() {},
      send(text) {
        const event = JSON.parse(text);
        if (event.type === "response.create") {
          for (const e of [
            { type: "response.output_audio.delta", delta: "AAAA" },
            {
              type: "response.output_audio_transcript.done",
              transcript: "And with your spirit.",
            },
            { type: "response.done", response: { status: "completed" } },
          ])
            listeners.message({ data: JSON.stringify(e) });
        }
      },
    },
  };
};
for (const [id, settings, status] of [
  [line, { method: "GET" }, 405],
  [line, { headers: {} }, 403],
  [
    line,
    {
      body: "say something else",
      headers: {
        Origin: origin,
        "X-Babel-Speech": "1",
        "Content-Length": "18",
      },
    },
    403,
  ],
  [line + "?q=text", {}, 403],
  ["anything", {}, 404],
]) {
  assert.equal((await speech(request(id, settings), env)).status, status);
}
assert.equal(
  (
    await speech(request(line), {
      ...env,
      VOICE_TOTAL: { limit: async () => ({ success: false }) },
    })
  ).status,
  429,
);
assert.equal(calls, 0);
const res = await speech(request(line), env);
assert.equal(res.status, 200);
assert.equal(res.headers.get("cache-control"), "no-store");
assert.equal((await res.json()).pcm.length, 2);
assert.equal((await speech(request("rite-3-lines-0"), env)).status, 502);
assert.equal(calls, 3);
console.log("Live voice guard, transcript and group checks passed");
