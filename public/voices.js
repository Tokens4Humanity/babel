"use strict";
const MassAudio = (() => {
  const buffer = new Map();
  let ctx, job;
  function stop() {
    if (!job) return;
    for (const node of job.nodes) {
      node.onended = null;
      node.stop();
    }
    job.button.textContent = job.label;
    job.button.setAttribute("aria-pressed", "false");
    job = null;
  }
  async function play(button) {
    const same = job?.button === button;
    stop();
    if (same) return;
    const current = { button, nodes: [], label: button.textContent };
    job = current;
    button.textContent = T("■ Stop", "■ Parar");
    button.setAttribute("aria-pressed", "true");
    const status = button.closest(".voice-demo").querySelector("[role=status]");
    status.textContent = "";
    try {
      ctx ??= new AudioContext();
      await ctx.resume();
      const clips = await Promise.all(
        button.dataset.listen.split(",").map((key) => {
          if (!buffer.has(key)) {
            buffer.set(
              key,
              fetch("voices/" + key + ".wav")
                .then((r) => {
                  if (!r.ok) throw Error();
                  return r.arrayBuffer();
                })
                .then((b) => ctx.decodeAudioData(b))
                .catch((e) => {
                  buffer.delete(key);
                  throw e;
                }),
            );
          }
          return buffer.get(key);
        }),
      );
      if (job !== current) return;
      let when = ctx.currentTime + 0.05;
      for (const audio of clips) {
        const node = ctx.createBufferSource();
        node.buffer = audio;
        node.connect(ctx.destination);
        node.start(when);
        when += Math.max(0.4, audio.duration - 1.1);
        current.nodes.push(node);
      }
      current.nodes.at(-1).onended = () => {
        if (job === current) stop();
      };
    } catch {
      if (job !== current) return;
      stop();
      status.textContent = T(
        "Audio unavailable. Open the hosted page to listen.",
        "Áudio indisponível. Abra o site para ouvir.",
      );
    }
  }
  function control(scene) {
    const info = db["mass-voices"];
    if (!info.ready.includes(scene)) return "";
    const parts = info.scenes[scene],
      whole = parts.length > 1;
    const text = parts.map(
      (part) =>
        info[part[0] === "m" ? "minister" : "response"][Number(part.slice(1))],
    );
    const button = (keys, label) =>
      `<button data-listen="${keys.join(",")}" aria-pressed="false">▶ ${label}</button>`;
    return `<div class="voice-demo">${button(parts, whole ? T("Listen", "Ouvir em inglês") : parts[0].startsWith("m") ? T("Hear cue", "Ouvir fala em inglês") : T("Hear reply", "Ouvir resposta em inglês"))}
  ${
    whole
      ? button(
          parts.filter((x) => !x.startsWith("m")),
          T("Reply only", "Só a resposta"),
        )
      : ""
  }
  <small>${T("AI voices · simulated acoustics", "Vozes de IA · acústica simulada")}</small>
  <span role="status"></span>
  ${pt || !["reading", "greeting", "gospel", "amen"].includes(scene) ? `<details class="spoken-lines"><summary>${T("Spoken words", "Falas em inglês")}</summary>${text.map((line, i) => `<p lang="en" class="${parts[i][0] === "m" ? "" : "response"}">${line}</p>`).join("")}</details>` : ""}</div>`;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-listen]");
    if (b) play(b);
  });
  window.addEventListener("pagehide", stop);
  return { control, stop };
})();
