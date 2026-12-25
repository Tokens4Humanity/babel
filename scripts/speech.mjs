import rites from "../data/rites.json" with { type: "json" };
import comparisons from "../data/mass-comparisons.json" with { type: "json" };

// Only the published corpus can trigger generation. Never forward a prompt from the client.
const lines = new Map();
for (const r of rites)
  for (const version of ["lines", "before"])
    r[version].forEach(([role, words], i) => {
      const id = "rite-" + r.step + "-" + version + "-" + i;
      words
        .split("\n")
        .forEach((part, j) => lines.set(j ? id + "-" + j : id, [role, part]));
    });
for (const r of comparisons)
  for (const side of ["before", "after"])
    lines.set(r.id + "-" + side, [r[side].role, r[side].words]);
const roles = {
  Priest: "cedar",
  Deacon: "echo",
  Reader: "marin",
  Minister: "cedar",
  Server: "echo",
  Communicant: "marin",
};
const normal = (s) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/æ/g, "ae")
    .replace(/œ/g, "oe")
    .replace(/[^a-z]/g, "");
const endpoint =
  "https://openrouter.ai/api/alpha/realtime?model=openai/gpt-realtime-2.1-mini";
async function speak(key, voice, words, role) {
  const r = await fetch(endpoint, {
    headers: { Upgrade: "websocket", Authorization: "Bearer " + key },
    redirect: "manual",
    signal: AbortSignal.timeout(12000),
  });
  const ws = r.webSocket;
  if (!ws) throw new Error("upstream-" + r.status);
  return new Promise((resolve, reject) => {
    const frames = [];
    let transcript = "",
      ended = false,
      bytes = 0;
    const timer = setTimeout(() => end("timeout"), 30000);
    function end(reason) {
      if (ended) return;
      ended = true;
      clearTimeout(timer);
      try {
        ws.close(1000, "Done");
      } catch {}
      if (reason) reject(new Error(reason));
      else resolve(frames);
    }
    ws.addEventListener("error", () => end("connection"));
    ws.addEventListener("close", () => end("closed"));
    ws.addEventListener("message", (m) => {
      try {
        const e = JSON.parse(m.data);
        if (e.type === "response.output_audio.delta") {
          bytes += e.delta.length;
          if (bytes > 2200000) return end("size");
          frames.push(e.delta);
        }
        if (e.type === "response.output_audio_transcript.done")
          transcript = e.transcript;
        if (e.type === "error") return end("provider");
        if (e.type === "response.done") {
          if (!frames.length || e.response.status !== "completed")
            return end("incomplete");
          if (normal(words) !== normal(transcript)) return end("mismatch");
          end();
        }
      } catch {
        end("format");
      }
    });
    ws.accept();
    const send = (o) => ws.send(JSON.stringify(o));
    const delivery =
      role === "Priest"
        ? "A solemn, warm priest speaking to a congregation."
        : role === "Deacon"
          ? "A deacon reading to a small parish in a warm, natural speaking voice. Measured, unforced, with gentle emphasis and no dramatic pauses."
          : "One calm voice taking part in a spoken Mass.";
    send({
      type: "session.update",
      session: {
        type: "realtime",
        output_modalities: ["audio"],
        instructions:
          "Read the supplied words exactly once, in the original language, at a steady natural pace. Speak only the words on the page. No introduction, singing, continuation, echo or effects. " +
          delivery,
        audio: {
          input: {
            format: { type: "audio/pcm", rate: 24000 },
            turn_detection: { type: "server_vad" },
          },
          output: { voice, format: { type: "audio/pcm", rate: 24000 } },
        },
      },
    });
    send({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "user",
        content: [{ type: "input_text", text: words }],
      },
    });
    send({ type: "response.create" });
  });
}
const result = (data, status = 200, timing = "") =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      ...(timing ? { "Server-Timing": timing } : {}),
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
export async function speech(request, env) {
  const u = new URL(request.url);
  if (request.method !== "POST") return result({}, 405);
  if (
    request.headers.get("Origin") !== u.origin ||
    request.headers.get("X-Babel-Speech") !== "1" ||
    Number(request.headers.get("content-length")) > 0 ||
    u.search
  )
    return result({}, 403);
  const line = lines.get(u.pathname.slice("/api/speech/".length));
  if (!line) return result({}, 404);
  if (!env.OPENROUTER_API_KEY || !env.VOICE_LIMIT || !env.VOICE_TOTAL)
    return result({}, 503);
  const [role, words] = line,
    voices = roles[role] ? [roles[role]] : ["verse", "marin"];
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  if (
    !(await env.VOICE_LIMIT.limit({ key: ip })).success ||
    !(await env.VOICE_TOTAL.limit({ key: "speech" })).success
  )
    return result({}, 429);
  const start = Date.now();
  // A transient failure in one part must not regenerate its successful partner.
  const take = async (voice) => {
    try {
      return await speak(env.OPENROUTER_API_KEY, voice, words, role);
    } catch (e) {
      if (
        !/^(upstream-(429|5\d\d)|connection|closed|mismatch|provider|incomplete)$/.test(
          e.message,
        ) ||
        request.signal.aborted
      )
        throw e;
      if (e.message === "upstream-429")
        await new Promise((resolve) => setTimeout(resolve, 750));
      return speak(env.OPENROUTER_API_KEY, voice, words, role);
    }
  };
  try {
    const pcm = await Promise.all(voices.map(take));
    return result(
      { pcm, group: pcm.length === 2, rate: 24000 },
      200,
      "generation;dur=" + (Date.now() - start),
    );
  } catch (e) {
    const reason = e.message;
    return result(
      {
        error:
          /^(upstream-\d+|provider|mismatch|closed|timeout|incomplete|connection|size|format)$/.test(
            reason,
          )
            ? reason
            : "unavailable",
      },
      reason === "upstream-429" ? 429 : 502,
    );
  }
}
