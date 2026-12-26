// The publication credential stays with GitHub Actions. Only this Worker knows
// the OpenRouter credential. Limit scheduled captures to two text readers.
const current = "parishes/current.json.gz";
const empty = (code) =>
  new Response(null, {
    status: code,
    headers: { "cache-control": "no-store" },
  });
const answer = (data) =>
  Response.json(data, { headers: { "cache-control": "no-store" } });
async function read(request, env) {
  if (!env.OPENROUTER_API_KEY) return empty(503);
  if (Number(request.headers.get("content-length")) > 64000) return empty(413);
  const { model, messages, max_tokens } = await request.json();
  if (
    !["google/gemini-2.5-flash-lite", "openai/gpt-4.1-nano"].includes(model) ||
    !Array.isArray(messages) ||
    messages.length !== 2 ||
    !messages.every(
      (m, i) =>
        m.role === ["system", "user"][i] &&
        typeof m.content === "string" &&
        m.content.length <= 24000,
    ) ||
    !Number.isInteger(max_tokens) ||
    max_tokens < 1 ||
    max_tokens > 6200
  )
    return empty(422);
  const response = await fetch(
    "https://openrouter.ai/api/v1/chat/completions",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + env.OPENROUTER_API_KEY,
      },
      body: JSON.stringify({
        // Keep a second reader available if the primary provider is at capacity.
        ...(model === "google/gemini-2.5-flash-lite"
          ? { models: [model, "openai/gpt-4.1-mini"] }
          : { model }),
        max_tokens,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: messages.map(({ role, content }) => ({ role, content })),
      }),
    },
  );
  if (!response.ok) return empty(502);
  const { choices, usage } = await response.json();
  return answer({
    choices: [{ message: { content: choices[0].message.content } }],
    usage: { cost: usage?.cost },
  });
}
export async function parishJob(request, env) {
  if (request.method !== "POST") return empty(405);
  if (
    !env.BABEL_REFRESH_KEY ||
    request.headers.get("authorization") !== "Bearer " + env.BABEL_REFRESH_KEY
  )
    return empty(403);
  const size = Number(request.headers.get("content-length"));
  if (!size || size > 32 * 1024 * 1024) return empty(413);
  if (new URL(request.url).pathname.endsWith("/read-directory"))
    return read(request, env);
  const old = await env.CHURCH.get(current);
  if (!old || request.headers.get("if-match") !== old.httpEtag)
    return empty(409);
  const bytes = new Uint8Array(await request.arrayBuffer());
  const end = bytes.indexOf(10);
  if (end < 1 || end > 1024) return empty(422);
  let stamp, compressed, zip, info;
  try {
    info = JSON.parse(new TextDecoder().decode(bytes.subarray(0, end)));
    const { checkedAt, length, total, named, previous, attempted } = info;
    if (
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(checkedAt) ||
      !Number.isFinite(Date.parse(checkedAt)) ||
      Date.parse(checkedAt) > Date.now() + 300000 ||
      !(checkedAt > previous) ||
      !Number.isSafeInteger(length) ||
      length < 1 ||
      length > 12582912 ||
      !Number.isSafeInteger(attempted) ||
      attempted < 1
    )
      return empty(422);
    stamp = checkedAt.replace(/[:-]/g, "");
    compressed = bytes.subarray(end + 1, end + 1 + length);
    zip = bytes.subarray(end + 1 + length);
    if (zip.length < 22 || zip[0] !== 80 || zip[1] !== 75) return empty(422);
    const data = await new Response(
      new Blob([compressed])
        .stream()
        .pipeThrough(new DecompressionStream("gzip")),
    ).json();
    if (
      data.checkedAt !== checkedAt ||
      data.units.length < 3206 ||
      data.rows.length !== total ||
      total < 25000 ||
      named < 10000 ||
      data.rows.filter((r) => r[5].length).length !== named ||
      !data.urls.every((url) => /^https?:\/\/[^\s"<>]+$/.test(url)) ||
      !data.rows.every(
        (r) =>
          (r.length === 8 || (r.length === 9 && data.urls[r[8]])) &&
          data.urls[r[4]] &&
          /^[a-z0-9_-]+$/i.test(r[1]) &&
          /^\d{4}-\d\d-\d\d$/.test(r[6]),
      )
    )
      return empty(422);
    if (
      old.customMetadata?.checkedAt &&
      (old.customMetadata.checkedAt !== previous ||
        Number(old.customMetadata.total) > total ||
        Number(old.customMetadata.named) > named)
    )
      return empty(409);
  } catch {
    return empty(422);
  }
  const prefix = "parishes/releases/" + stamp;
  await env.CHURCH.put(prefix + ".zip", zip);
  await env.CHURCH.put(prefix + ".json.gz", compressed);
  const written = await env.CHURCH.put(current, compressed, {
    onlyIf: { etagMatches: old.etag },
    customMetadata: {
      checkedAt: info.checkedAt,
      total: String(info.total),
      named: String(info.named),
    },
  });
  return written ? answer(info) : empty(409);
}

export async function queue(request, env) {
  const key = "parishes/queue.json";
  if (request.method === "GET") {
    const state = await env.CHURCH.get(key);
    if (!state) return empty(204);
    const data = await state.json();
    if (Date.now() - data.updated > 60000) return empty(204);
    return answer(data);
  }
  if (request.method !== "POST") return empty(405);
  if (
    !env.BABEL_REFRESH_KEY ||
    request.headers.get("authorization") !== "Bearer " + env.BABEL_REFRESH_KEY
  )
    return empty(403);
  const size = Number(request.headers.get("content-length"));
  if (!size || size > 4096) return empty(413);
  try {
    const { phase, active } = await request.json();
    if (
      !["directory", "extract", "idle"].includes(phase) ||
      !Array.isArray(active) ||
      active.length > 6 ||
      !active.every(
        ({ country, done, total }) =>
          typeof country === "string" &&
          country.length <= 100 &&
          Number.isSafeInteger(done) &&
          Number.isSafeInteger(total) &&
          done >= 0 &&
          total >= done &&
          total <= 10000,
      ) ||
      new Set(active.map((a) => a.country)).size !== active.length
    )
      return empty(422);
    const data = {
      phase,
      active: active.map(({ country, done, total }) => ({
        country,
        done,
        total,
      })),
      updated: Date.now(),
    };
    await env.CHURCH.put(key, JSON.stringify(data));
    return empty(204);
  } catch {
    return empty(422);
  }
}
