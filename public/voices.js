"use strict";
// This player only accepts IDs in the server's published corpus.
const MassAudio = (() => {
  let audio, session;
  function samples(frames) {
    const pieces = frames.map((s) =>
      Uint8Array.from(atob(s), (c) => c.charCodeAt(0)),
    );
    const bytes = new Uint8Array(pieces.reduce((n, x) => n + x.length, 0));
    let off = 0;
    for (const x of pieces) {
      bytes.set(x, off);
      off += x.length;
    }
    const a = Float32Array.from(new Int16Array(bytes.buffer), (v) => v / 32768);
    let peak = 0;
    for (const x of a) peak = Math.max(peak, Math.abs(x));
    const loud = (x) => Math.abs(x) > Math.max(0.0005, peak * 0.012);
    let left = a.findIndex(loud),
      right = a.length - 1;
    while (right > 0 && !loud(a[right])) right--;
    if (left === -1) throw Error("empty");
    const cut = a.slice(Math.max(left - 800, 0), right + 1800);
    const rms = Math.sqrt(cut.reduce((n, x) => n + x * x, 0) / cut.length);
    return cut.map((x) => x / Math.max(0.001, rms));
  }
  function normalize(track) {
    let peak = 0.001,
      energy = 0.001;
    for (const x of track) {
      energy += x * x;
      peak = Math.max(peak, Math.abs(x));
    }
    const level = Math.min(
      0.91 / peak,
      0.148 / Math.sqrt(energy / track.length),
    );
    return track.map((x) => x * level);
  }
  function stop() {
    if (!session) return;
    session.controller.abort();
    session.source?.stop();
    session.button?.removeAttribute("aria-pressed");
    session.line?.classList.remove("speaking");
    session = null;
    const live = $("#speech-status");
    if (live) live.textContent = "";
  }
  // Only keep verified audio in the open page. Bound memory on phones.
  const heard = new Map();
  let seconds = 0;
  async function request({ id, key }, signal) {
    if (heard.has(key)) return heard.get(key);
    const r = await fetch("/api/speech/" + id, {
      method: "POST",
      headers: { "X-Babel-Speech": "1" },
      signal,
      cache: "no-store",
    });
    if (!r.ok) throw Error(String(r.status));
    const data = await r.json();
    const track = normalize(samples(data.pcm.at(-1)));
    const b = audio.createBuffer(1, track.length, data.rate);
    b.copyToChannel(track, 0);
    if (signal.aborted) throw Error("cancelled");
    seconds += b.duration;
    heard.set(key, b);
    while (seconds > 120 && heard.size) {
      const oldest = heard.keys().next().value;
      seconds -= heard.get(oldest).duration;
      heard.delete(oldest);
    }
    return b;
  }
  async function play(button, lines) {
    const same = session?.button === button;
    stop();
    if (same || !lines.length) return;
    const live = $("#speech-status");
    const current = (session = { button, controller: new AbortController() });
    button.setAttribute("aria-pressed", "true");
    try {
      audio ??= new AudioContext();
      await audio.resume();
      if (session !== current) return;
      // A printed sentence can span several requests. A tap plays all of it.
      const cues = lines.flatMap((line) =>
        line
          .querySelector("[data-words]")
          .textContent.split("\n")
          .map((part, j) => ({
            line,
            id: line.dataset.speech + (j ? "-" + j : ""),
            key: line.dataset.role + "\n" + part,
          })),
      );
      const load = (cue) =>
        request(cue, current.controller.signal).catch((e) => e);
      let ready = load(cues[0]);
      for (let i = 0; i < cues.length; i++) {
        const { line } = cues[i];
        current.line = line;
        line.classList.add("speaking");
        const bounds = line.getBoundingClientRect();
        if (
          lines.length > 1 &&
          (bounds.top < 72 || bounds.bottom > innerHeight - 30)
        )
          line.scrollIntoView({ block: "center", behavior: "smooth" });
        live.textContent = T("Generating voice…", "Gerando voz…");
        const buffer = await ready;
        if (session !== current) return;
        if (buffer instanceof Error) throw buffer;
        // Start the next request while this audio plays.
        const next = cues[i + 1];
        if (next) ready = load(next);
        const node = (current.source = audio.createBufferSource());
        node.buffer = buffer;
        node.connect(audio.destination);
        live.textContent = T("Playing", "Reproduzindo");
        await new Promise((resolve) => {
          node.onended = resolve;
          node.start();
        });
        if (session !== current) return;
        current.line.classList.remove("speaking");
        current.source = null;
        if (next && next.line !== line)
          await new Promise((r) => setTimeout(r, 200));
        if (session !== current) return;
      }
      stop();
    } catch (err) {
      if (session !== current) return;
      stop();
      live.textContent =
        err.message === "429"
          ? T(
              "Voice limit reached. Try again in a minute.",
              "Limite de voz atingido. Tente em um minuto.",
            )
          : T(
              "Couldn’t render this line. Tap to retry.",
              "Não foi possível gerar a fala. Toque para tentar de novo.",
            );
    }
  }
  function bind() {
    const area = $(".rite-player");
    if (!area) return;
    area.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      if (b.id === "speech-stop") return stop();
      if (b.dataset.speech) return play(b, [b]);
      if (b.hasAttribute("data-play-block"))
        return play(b, [
          ...b.closest(".script-block").querySelectorAll("[data-speech]"),
        ]);
      if (b.id === "play-rite")
        play(b, [...area.querySelectorAll(".rite-current [data-speech]")]);
    });
  }
  return { stop, bind };
})();
