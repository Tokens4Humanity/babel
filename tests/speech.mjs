import assert from "node:assert/strict";
import { speech } from "../scripts/speech.mjs";
let calls = 0,
  mismatch = "",
  badTake = "";
const voices = [],
  scripts = [];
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
  let voice, words;
  return {
    webSocket: {
      addEventListener(k, f) {
        listeners[k] = f;
      },
      accept() {},
      close() {},
      send(text) {
        const event = JSON.parse(text);
        if (event.type === "session.update") {
          voice = event.session.audio.output.voice;
          voices.push(voice);
        }
        if (event.type === "conversation.item.create") {
          words = event.item.content[0].text;
          scripts.push(words);
        }
        if (event.type === "response.create") {
          if (badTake === voice) {
            badTake = "";
            return listeners.message({
              data: JSON.stringify({ type: "error" }),
            });
          }
          for (const e of [
            { type: "response.output_audio.delta", delta: "AAAA" },
            {
              type: "response.output_audio_transcript.done",
              transcript: mismatch || words,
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
assert.equal((await res.json()).pcm.length, 1);
assert.deepEqual(voices, ["marin"]);
const all = await speech(request("rite-14-lines-0"), env);
assert.equal((await all.json()).pcm.length, 1);
assert.deepEqual(voices, ["marin", "marin"]);
badTake = "marin";
const retried = await speech(request(line), env);
assert.equal((await retried.json()).pcm.length, 1);
assert.deepEqual(voices.slice(2), ["marin", "marin"]);
assert.equal(calls, 4);
for (const [id, voice, end] of [
  ["rite-32-lines-0", "cedar", /given up for you\.$/],
  ["rite-32-lines-1", "cedar", /Do this in memory of me\.$/],
  ["rite-40-lines-0", "echo", /peace\.$/],
  ["rite-19-lines-0-1", "marin", /living and the dead\.$/],
]) {
  const res = await speech(request(id), env);
  assert.equal(res.status, 200);
  assert.match(res.headers.get("server-timing"), /generation;dur=/);
  assert.equal(voices.at(-1), voice);
  assert.match(scripts.at(-1), end);
}
mismatch = "Take this, all of you, and eat of it,";
assert.equal((await speech(request("rite-32-lines-0"), env)).status, 502);
assert.equal((await speech(request("rite-19-lines-0-2"), env)).status, 404);
console.log(
  "Live voice guard, transcript, complete sentences and single-voice retries passed",
);
