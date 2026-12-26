import { church } from "./church-feed.mjs";
import { speech } from "./speech.mjs";
// Some static asset responses ignore Range, so browsers cannot seek in an MP4.
// Support a single byte range without buffering the video in Worker memory.
export function interval(header, size) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(header);
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1]
    ? Number(match[1])
    : Math.max(0, size - Number(match[2]));
  const end =
    match[2] && match[1] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return start > end ? [] : [start, end];
}

function slice(body, start, end) {
  let offset = 0;
  const reader = body.getReader();
  return new ReadableStream({
    async pull(controller) {
      while (offset <= end) {
        const { done, value } = await reader.read();
        if (done) throw new Error("Incomplete media");
        const from = Math.max(start - offset, 0);
        const to = Math.min(end + 1 - offset, value.byteLength);
        offset += value.byteLength;
        if (from < to) {
          controller.enqueue(value.subarray(from, to));
          if (offset > end) {
            controller.close();
            await reader.cancel();
          }
          return;
        }
      }
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });
}

export default {
  async fetch(request, env) {
    const path = new URL(request.url).pathname;
    if (path.startsWith("/api/speech/")) return speech(request, env);
    if (
      env.CHURCH &&
      (path.startsWith("/api/church/") ||
        path.startsWith("/bible/church/") ||
        ["/bible/church", "/pages", "/sitemap.xml"].includes(path))
    )
      return church(request, env);
    const asset = await env.ASSETS.fetch(request);
    if (!["/Babel.mp4", "/Church.mp4"].includes(path) || asset.status !== 200)
      return asset;
    const fallback = path === "/Church.mp4" ? env.CHURCH_BYTES : env.FILM_BYTES;
    const size = Number(asset.headers.get("content-length") || fallback);
    if (!size) return asset;
    const headers = new Headers(asset.headers);
    headers.set("Accept-Ranges", "bytes");
    const validator = request.headers.get("if-range");
    const range =
      request.method === "GET" &&
      (!validator || validator === headers.get("etag"))
        ? interval(request.headers.get("range"), size)
        : null;
    if (!range) return new Response(asset.body, { headers });
    if (!range.length) {
      await asset.body.cancel();
      headers.set("Content-Range", "bytes */" + size);
      headers.delete("Content-Length");
      return new Response(null, { status: 416, headers });
    }
    const [start, end] = range;
    headers.set("Content-Range", `bytes ${start}-${end}/${size}`);
    const part = new FixedLengthStream(end - start + 1);
    slice(asset.body, start, end)
      .pipeTo(part.writable)
      .catch(() => {
        // The client may have sought to another position.
      });
    return new Response(part.readable, { status: 206, headers });
  },
};
