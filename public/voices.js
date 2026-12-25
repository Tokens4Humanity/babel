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
  // Match vowel energy and consonant bursts every 10 ms. Two people may
  // pause at different commas even if their readings have the same length.
  function fingerprint(a) {
    const frames = [];
    const freqs = [260, 430, 700, 1100, 1700, 2600, 4100, 6400];
    const poles = freqs.map((f) => {
      const r = Math.exp((-Math.PI * Math.max(160, f * 0.47)) / 24000);
      return [2 * r * Math.cos((2 * Math.PI * f) / 24000), r * r, 1 - r];
    });
    for (let i = 0; i + 480 <= a.length; i += 240) {
      const features = poles.map(([k, r, g]) => {
        let u = 0,
          v = 0,
          sum = 0;
        for (let j = i; j < i + 480; j++) {
          const w = a[j] + k * u - r * v;
          sum += (w - v) * (w - v);
          v = u;
          u = w;
        }
        return Math.log(1 + g * g * sum * 0.28);
      });
      frames.push(features);
    }
    for (let j = 0; j < poles.length; j++) {
      const avg = frames.reduce((s, f) => s + f[j], 0) / frames.length;
      for (const f of frames) f[j] -= avg;
    }
    return frames;
  }
  function timing(voices, n) {
    if (voices.length !== 2 || n < 4800) return [];
    const [a, b] = voices.map(fingerprint),
      N = a.length,
      M = b.length;
    if (!N || !M || Math.max(N / M, M / N) > 1.9) return [];
    const width = M + 1,
      trace = new Uint8Array((N + 1) * width);
    let prev = new Float64Array(width).fill(Infinity);
    prev[0] = 0;
    for (let i = 1; i <= N; i++) {
      const row = new Float64Array(width).fill(Infinity);
      const mid = Math.round((i * M) / N);
      for (let j = Math.max(1, mid - 65); j <= Math.min(M, mid + 65); j++) {
        let delta = 0;
        for (let k = 0; k < a[i - 1].length; k++)
          delta += Math.abs(a[i - 1][k] - b[j - 1][k]);
        let score = prev[j - 1],
          move = 0;
        if (prev[j] + 1.5 < score) {
          score = prev[j] + 1.5;
          move = 1;
        }
        if (row[j - 1] + 1.5 < score) {
          score = row[j - 1] + 1.5;
          move = 2;
        }
        trace[i * width + j] = move;
        row[j] = delta + score;
      }
      prev = row;
    }
    let i = N,
      j = M;
    const path = new Float32Array(N + M + 1);
    while (i && j) {
      path[i + j] = (i - j) * 120;
      const step = trace[i * width + j];
      if (step === 0) path[i + j - 1] = path[i + j];
      if (step !== 2) i--;
      if (step !== 1) j--;
    }
    const maps = [[], []];
    for (let pos = 0; pos < n; pos += 480) {
      let lag = 0;
      const q = Math.round(pos / 120);
      for (let k = -6; k <= 6; k++)
        lag += path[Math.min(N + M, Math.max(0, q + k))] / 13;
      maps[0].push(Math.max(0, Math.round(pos + lag)));
      maps[1].push(Math.max(0, Math.round(pos - lag)));
    }
    return maps;
  }
  // Overlap-add at matching waveform phases. Every voice reaches the same end.
  function fit(a, n, rate, map) {
    if (n < 1800) return a;
    const hop = 480,
      y = new Float32Array(n + hop * 2);
    for (let i = 0; i < n; i += hop) {
      const center = Math.min(
        a.length - 2 * hop - 35,
        map?.[i / hop] ?? Math.round((i * a.length) / n),
      );
      let start = Math.max(0, center),
        best = -Infinity;
      if (i)
        for (
          let k = Math.max(0, center - 144);
          k < Math.min(a.length - hop * 2 - 35, center + 144);
          k += 3
        ) {
          let dot = 0,
            power = 0.00001;
          for (let j = 0; j < hop; j += 8) {
            const x = a[k + Math.floor(j * rate)];
            dot += x * y[i + j];
            power += x * x;
          }
          const score = dot / Math.sqrt(power);
          if (score > best) {
            best = score;
            start = k;
          }
        }
      for (let j = 0; j < 2 * hop; j++) {
        const pos = start + j * rate,
          lo = Math.floor(pos),
          frac = pos - lo;
        const v = (a[lo] || 0) * (1 - frac) + (a[lo + 1] || 0) * frac,
          w = Math.min(1, j / hop);
        y[i + j] = y[i + j] * (1 - w) + v * w;
      }
    }
    return y.subarray(0, n);
  }
  function mix(data) {
    const voices = data.pcm.map(samples);
    const n = Math.round(
      voices.reduce((s, v) => s + v.length, 0) / voices.length,
    );
    const maps = timing(voices, n);
    const channels = [new Float32Array(n + 400), new Float32Array(n + 400)];
    // All offsets below 13 ms, with a dry center and no delayed room reflections.
    const cast = data.group
      ? [
          [1, 0, -0.12, 1],
          [1, 55, 0.12, 1],
          [0.975, 92, -0.6, 0.38],
          [1.028, 156, 0.65, 0.38],
          [1.014, 240, 0.42, 0.33],
          [0.986, 193, -0.4, 0.33],
          [1.032, 288, -0.72, 0.24],
          [0.971, 128, 0.7, 0.24],
          [0.946, 176, -0.5, 0.47],
          [1.052, 214, 0.42, 0.47],
          [1.046, 272, 0.55, 0.44],
          [0.939, 85, -0.6, 0.44],
        ]
      : [[1, 0, 0, 1]];
    cast.forEach(([rate, offset, pan, gain], i) => {
      const a = voices[i % voices.length];
      const track = data.group ? fit(a, n, rate, maps[i % voices.length]) : a;
      channels.forEach((c, j) => {
        const weight = gain * Math.sqrt(1 + (j ? pan : -pan));
        for (let k = 0; k < track.length; k++)
          c[k + offset] += track[k] * weight;
      });
    });
    let peak = 0.001,
      energy = 0.001;
    for (const c of channels)
      for (const x of c) {
        energy += x * x;
        peak = Math.max(peak, Math.abs(x));
      }
    const level = Math.min(0.91 / peak, 0.148 / Math.sqrt(energy / n / 2));
    return channels.map((c) => c.map((x) => x * level));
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
  async function request(id, signal, retried = false) {
    const r = await fetch("/api/speech/" + id, {
      method: "POST",
      headers: { "X-Babel-Speech": "1" },
      signal,
      cache: "no-store",
    });
    if (r.status === 502 && !retried && !signal.aborted)
      return request(id, signal, true);
    if (!r.ok) throw Error(String(r.status));
    const data = await r.json();
    const tracks = mix(data);
    const b = audio.createBuffer(2, tracks[0].length, data.rate);
    tracks.forEach((a, i) => b.copyToChannel(a, i));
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
      const queue = new Map();
      const load = (i) => {
        if (i >= lines.length || queue.has(i)) return;
        queue.set(
          i,
          request(lines[i].dataset.speech, current.controller.signal).catch(
            (e) => e,
          ),
        );
      };
      for (let i = 0; i < lines.length; i++) {
        load(i);
        load(i + 1);
        current.line = lines[i];
        current.line.classList.add("speaking");
        const bounds = current.line.getBoundingClientRect();
        if (
          lines.length > 1 &&
          (bounds.top < 72 || bounds.bottom > innerHeight - 30)
        )
          current.line.scrollIntoView({ block: "center", behavior: "smooth" });
        live.textContent = T("Generating voice…", "Gerando voz…");
        const buffer = await queue.get(i);
        if (session !== current) return;
        if (buffer instanceof Error) throw buffer;
        queue.delete(i);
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
        if (i < lines.length - 1) await new Promise((r) => setTimeout(r, 200));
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
  return { stop, bind, mix };
})();
