// Exercise publication without any network connections or production credentials.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { church } from "../scripts/church-feed.mjs";

const records = JSON.parse(
  readFileSync("public/personnel.js", "utf8").slice(
    "window.PERSONNEL=".length,
    -2,
  ),
);
const store = new Map();
let rev = 0;
const env = {
  BABEL_REFRESH_KEY: "local-fixture",
  ASSETS: { fetch: () => new Response("bundled") },
  CHURCH: {
    async get(key, { range } = {}) {
      const row = store.get(key);
      if (!row) return null;
      if (range)
        return {
          range,
          body: row.bytes.slice(range.offset, range.offset + range.length),
        };
      return {
        etag: row.rev,
        httpEtag: JSON.stringify(String(row.rev)),
        json: () => JSON.parse(row.bytes),
      };
    },
    async put(key, bytes, { onlyIf } = {}) {
      if (
        onlyIf &&
        (onlyIf.etagMatches !== store.get(key)?.rev ||
          (onlyIf.etagDoesNotMatch === "*" && store.has(key)))
      )
        return null;
      store.set(key, { bytes, rev: ++rev });
      return {};
    },
  },
};
const request = (path, init) =>
  church(new Request("https://example.test" + path, init), env);
const post = (body, token = env.BABEL_REFRESH_KEY) =>
  request("/api/church/publish", {
    method: "POST",
    body,
    headers: {
      authorization: "Bearer " + token,
      "Content-Length": String(body.length),
    },
  });
const get = () => request("/api/church/records");
function pack(seconds, previous = null, route = "/bible/church/person/bprevost") {
  const checkedAt =
    new Date(Date.now() - seconds * 1000).toISOString().slice(0, 19) + "Z";
  const asOf = checkedAt.slice(0, 10);
  const bytes = Buffer.from(
    JSON.stringify({ ...records, missing: {}, asOf, checkedAt }),
  );
  const html = Buffer.from("Test profile");
  const privateData = Buffer.from("PK-private-evidence");
  const header = {
    checkedAt,
    previous,
    asOf,
    people: Object.keys(records.people).length,
    notices: records.changes.length,
    events: Object.values(records.events).reduce((n, a) => n + a.length, 0),
    unlisted: 0,
    sources: 82,
    files: {
      "/api/church/records": bytes.length,
      [route]: html.length,
      "sources.zip": privateData.length,
    },
  };
  return Buffer.concat([
    Buffer.from(JSON.stringify(header) + "\n"),
    bytes,
    html,
    privateData,
  ]);
}
assert.equal((await get()).status, 204);
assert.equal((await post(pack(100), "")).status, 403);
assert.equal((await post(pack(100).subarray(0, -1))).status, 422);
assert.equal((await post(pack(100, null, "/unrelated"))).status, 422);
const result = await post(pack(100));
assert.equal(result.status, 200);
const { checkedAt } = await result.json();
assert.equal((await (await get()).json()).checkedAt, checkedAt);
assert.equal((await post(pack(90))).status, 409);
assert.equal((await post(pack(110, checkedAt))).status, 409);
assert.equal((await post(pack(60, checkedAt))).status, 200);
assert.equal(store.size, 3);
assert.equal((await request("/api/church/sources.zip")).status, 404);
assert.equal((await request("/api/church/current.json")).status, 404);
assert.equal(
  await (await request("/bible/church/person/bprevost")).text(),
  "Test profile",
);
assert.equal(await (await request("/bible/church")).text(), "bundled");
const last = JSON.parse(store.get("current.json").bytes);
store.delete(last.key);
assert.equal((await get()).status, 503);
assert.equal(
  await (await request("/bible/church/person/bprevost")).text(),
  "bundled",
);
console.log(
  "Church publication, stale writes, private evidence and fallback checks passed",
);
const parishPath = "/api/church/publish-parishes";
assert.equal((await request(parishPath, { method: "POST" })).status, 403);
assert.equal(
  (await request("/api/church/read-directory", { method: "POST" })).status,
  403,
);
assert.equal((await request("/api/church/parishes/evidence")).status, 404);
const { gzipSync } = await import("node:zlib");
const data = JSON.parse(
  readFileSync("public/parish-pack.js", "utf8").slice(
    "window.PARISH_PACK=".length,
    -2,
  ),
);
data.checkedAt = new Date(Date.now() - 10000).toISOString().slice(0, 19) + "Z";
const compressed = gzipSync(JSON.stringify(data));
const metadata = {
  checkedAt: data.checkedAt,
  previous: "2026-01-01T00:00:00Z",
  total: data.rows.length,
  named: data.rows.filter((r) => r[5].length).length,
  attempted: 48,
  length: compressed.length,
};
const key = "parishes/current.json.gz";
store.set(key, { bytes: compressed, rev: 20 });
const parishPost = (etag, meta) => {
  const body = Buffer.concat([
    Buffer.from(JSON.stringify(meta) + "\n"),
    compressed,
    Buffer.from("PK" + "X".repeat(25)),
  ]);
  return request(parishPath, {
    method: "POST",
    body,
    headers: {
      "if-match": etag,
      authorization: "Bearer " + env.BABEL_REFRESH_KEY,
      "content-length": String(body.length),
    },
  });
};
assert.equal((await parishPost('"stale"', metadata)).status, 409);
assert.equal(
  (await parishPost('"20"', { ...metadata, total: 12 })).status,
  422,
);
assert.equal((await parishPost('"20"', metadata)).status, 200);
assert.equal((await parishPost('"20"', metadata)).status, 409);
assert.deepEqual(store.get(key).bytes, new Uint8Array(compressed));
console.log(
  "Parish publication, stale updates and restricted endpoints passed",
);
const queueUrl = "/api/church/parish-queue";
assert.equal((await request(queueUrl)).status, 204);
assert.equal((await request(queueUrl, { method: "POST" })).status, 403);
const reportQueue = async (active) => {
  const body = JSON.stringify({ phase: "directory", active });
  return request(queueUrl, {
    method: "POST",
    body,
    headers: {
      "content-length": String(Buffer.byteLength(body)),
      authorization: "Bearer " + env.BABEL_REFRESH_KEY,
    },
  });
};
const slots = Array.from({ length: 6 }, (_, i) => ({
  country: "Group " + i,
  done: 1,
  total: 8,
}));
assert.equal((await reportQueue(slots)).status, 204);
assert.deepEqual((await (await request(queueUrl)).json()).active, slots);
assert.equal((await reportQueue([...slots, slots[0]])).status, 422);
assert.equal((await reportQueue([slots[0], slots[0]])).status, 422);
const state = store.get("parishes/queue.json");
state.bytes = JSON.stringify({ updated: Date.now() - 62000, active: slots });
assert.equal((await request(queueUrl)).status, 204);
console.log("Live queue authorization, uniqueness and heartbeat expiry passed");
