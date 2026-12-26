import { queue } from "./parish-feed.mjs";
import { parishJob } from "./parish-feed.mjs";
// One immutable release per capture. The only mutable object is the pointer.
// Serve only known public members, never the source archive or arbitrary R2 keys.
const records = "/api/church/records";
const status = "/api/church/status";
const pointer = "current.json";
const limit = 48 * 1024 * 1024;
const page =
  /^\/(?:bible\/church(?:\/(?:chart|person)\/[\w-]+|\/changes|\/coverage)?|pages|sitemap\.xml)$/;
const noCache = { "cache-control": "no-store" };
const empty = (code) => new Response(null, { status: code, headers: noCache });
const json = (value) => Response.json(value, { headers: noCache });

export function inspect(bytes) {
  const end = bytes.indexOf(10);
  if (end < 1 || end > 512 * 1024) throw Error("Invalid index");
  const decode = new TextDecoder("utf-8", { fatal: true });
  const { files, previous, ...info } = JSON.parse(
    decode.decode(bytes.subarray(0, end)),
  );
  const { checkedAt, asOf, people, events, notices, sources, unlisted } = info;
  if (
    !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(checkedAt) ||
    !/^\d{4}-\d\d-\d\d$/.test(asOf) ||
    !Number.isFinite(Date.parse(checkedAt)) ||
    !Number.isFinite(Date.parse(asOf)) ||
    Date.parse(checkedAt) > Date.now() + 300000 ||
    asOf > checkedAt.slice(0, 10) ||
    ![people, events, notices, sources, unlisted].every(Number.isSafeInteger) ||
    people < 5901 ||
    events < 11518 ||
    notices < 651 ||
    sources < 45 ||
    unlisted < 0 ||
    unlisted >= people
  )
    throw Error("Invalid totals or dates");
  let offset = end + 1;
  const routes = {};
  for (const [path, length] of Object.entries(files)) {
    if (
      !Number.isSafeInteger(length) ||
      length <= 0 ||
      offset + length > bytes.length
    )
      throw Error("Invalid length");
    if (path === "sources.zip") {
      if (
        bytes[offset] !== 80 ||
        bytes[offset + 1] !== 75 ||
        offset + length !== bytes.length
      )
        throw Error("Invalid archive");
    } else {
      if (path !== records && !page.test(path)) throw Error("Invalid route");
      routes[path] = { offset, length };
    }
    offset += length;
  }
  if (offset !== bytes.length || !files["sources.zip"] || !routes[records])
    throw Error("Incomplete release");
  const part = routes[records];
  const data = JSON.parse(
    decode.decode(bytes.subarray(part.offset, part.offset + part.length)),
  );
  if (
    data.checkedAt !== checkedAt ||
    data.asOf !== asOf ||
    !data.people.bprevost ||
    Object.keys(data.people).length !== people ||
    data.changes.length !== notices ||
    Object.keys(data.missing).length !== unlisted ||
    Object.values(data.events).reduce((n, r) => n + r.length, 0) !== events ||
    !data.cardinals.every((c) => /^assets\/church\/[\w-]+\.webp$/.test(c.image))
  )
    throw Error("Inconsistent records");
  return {
    previous,
    routes,
    info: {
      checkedAt,
      asOf,
      people,
      events,
      notices,
      unlisted,
      sources,
      pages: Object.keys(routes).length - 1,
    },
  };
}

async function publish(request, env) {
  if (
    !env.BABEL_REFRESH_KEY ||
    request.headers.get("authorization") !== "Bearer " + env.BABEL_REFRESH_KEY
  )
    return empty(403);
  const size = Number(request.headers.get("content-length"));
  if (!size || size > limit) return empty(413);
  const bytes = new Uint8Array(await request.arrayBuffer());
  let release;
  try {
    release = inspect(bytes);
  } catch {
    return empty(422);
  }
  const { info, routes, previous } = release;
  const old = await env.CHURCH.get(pointer);
  const before = old && (await old.json()).info;
  if (
    previous !== (before?.checkedAt ?? null) ||
    (before &&
      (info.checkedAt <= before.checkedAt ||
        info.asOf < before.asOf ||
        info.unlisted - before.unlisted > before.people * 0.02 ||
        info.people < before.people ||
        info.notices < before.notices ||
        info.events < before.events))
  )
    return empty(409);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const hash = Array.from(digest, (b) => b.toString(16).padStart(2, "0")).join(
    "",
  );
  const key =
    "snapshots/" + info.checkedAt.replace(/[:-]/g, "") + "-" + hash + ".bin";
  await env.CHURCH.put(key, bytes);
  const written = await env.CHURCH.put(
    pointer,
    JSON.stringify({ key, info, routes, layout: "bible" }),
    {
      onlyIf: old ? { etagMatches: old.etag } : { etagDoesNotMatch: "*" },
    },
  );
  return written ? json(info) : empty(409);
}

export async function church(request, env) {
  const path = new URL(request.url).pathname;
  const api = path.startsWith("/api/church/");
  if (path === "/api/church/parish-queue") return queue(request, env);
  if (
    path === "/api/church/read-directory" ||
    path === "/api/church/publish-parishes"
  )
    return parishJob(request, env);
  if (path === "/api/church/parishes") {
    if (!["GET", "HEAD"].includes(request.method)) return empty(405);
    try {
      const file = await env.CHURCH.get("parishes/current.json.gz", {
        onlyIf: request.headers,
      });
      if (!file) return empty(204);
      const headers = {
        "content-type": "application/json; charset=utf-8",
        "content-encoding": "gzip",
        "cache-control": "public, max-age=60, must-revalidate",
        "x-content-type-options": "nosniff",
        etag: file.httpEtag,
      };
      if (!file.body) return new Response(null, { status: 304, headers });
      return new Response(request.method === "HEAD" ? null : file.body, {
        headers,
        encodeBody: "manual",
      });
    } catch {
      return empty(503);
    }
  }
  if (path === "/api/church/publish" && request.method === "POST")
    return publish(request, env);
  if (api && ![status, records].includes(path)) return empty(404);
  if (!api && !page.test(path)) return env.ASSETS.fetch(request);
  if (!["GET", "HEAD"].includes(request.method)) return empty(405);
  const fallback = () => env.ASSETS.fetch(request);
  try {
    const current = await env.CHURCH.get(pointer);
    if (!current) return api ? empty(204) : fallback();
    const { info, key, routes, layout } = await current.json();
    if (path === status) return json(info);
    // Older releases used unprefixed URLs. Never overlay their directory or
    // sitemap on the new site. The records API remains backward compatible.
    if (!api && layout !== "bible") return fallback();
    const range = routes[path];
    if (!range) return api ? empty(503) : fallback();
    const headers = {
      "content-type":
        (api
          ? "application/json"
          : path === "/sitemap.xml"
            ? "application/xml"
            : "text/html") + "; charset=utf-8",
      "cache-control": "public, max-age=0, must-revalidate",
      "x-babel-snapshot": info.checkedAt,
      "x-content-type-options": "nosniff",
      "content-security-policy":
        "default-src 'self'; img-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; style-src 'self' 'unsafe-inline'; form-action 'none'",
      "referrer-policy": "strict-origin-when-cross-origin",
      "permissions-policy": "camera=(), microphone=(), geolocation=()",
      etag: '"' + key.slice(-68, -4) + '"',
    };
    if (request.headers.get("if-none-match") === headers.etag)
      return new Response(null, { status: 304, headers });
    if (request.method === "HEAD") return new Response(null, { headers });
    const object = await env.CHURCH.get(key, { range });
    if (
      object &&
      object.range?.length === range.length &&
      object.range.offset === range.offset
    )
      return new Response(object.body, { headers });
  } catch {
    console.error("Church snapshot unavailable");
  }
  return api ? empty(503) : fallback();
}
