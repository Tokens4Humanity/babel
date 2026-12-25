"use strict";

const MassAudio = (() => {
  function stop() {
    document.querySelectorAll(".spoken audio").forEach((a) => a.pause());
  }
  function dialogue() {
    const data = db["mass-voices"];
    let position = 0;
    const lines = db["mass-order"]
      .filter((row) => data.ready.includes(row.scene))
      .map((row) => {
        const minister =
          row.scene === "reading"
            ? T("Reader", "Leitor")
            : row.scene === "communion"
              ? T("Minister", "Ministro")
              : row.scene === "dismissal" || row.scene === "gospel"
                ? T("Deacon", "Diácono")
                : T("Priest", "Padre");
        const parts = data.scenes[row.scene];
        const words = parts
          .map((part) => {
            const lead = part.startsWith("m"),
              person = lead
                ? minister
                : part.startsWith("s")
                  ? T("Communicant", "Comungante")
                  : T("People", "Assembleia");
            const text =
              data[lead ? "minister" : "response"][Number(part.slice(1))];
            return `<button class="utterance ${lead ? "celebrant" : "answer"}" data-line="${part}" data-num="${position++}" aria-pressed="false"><span>${person}</span><span lang="en">${text}</span><span aria-hidden="true">▶</span></button>`;
          })
          .join("");
        return `<section class="spoken-scene"><div class="cue-title"><h3>${tr(row.title)}</h3>${parts.length > 1 ? `<button data-scene="${row.scene}" aria-pressed="false">▶ ${T("Exchange", "Diálogo")}</button>` : ""}</div><div>${words}</div></section>`;
      })
      .join("");
    return `<div class="spoken"><div class="player"><div><button id="whole" aria-pressed="false">▶ ${T("Play all", "Ouvir tudo")}</button><small>${T("English excerpts · AI voices", "Trechos em inglês · Vozes de IA")}</small></div>
  <audio controls playsinline preload="metadata" src="voices/dialogue.mp3"></audio>
  <a id="open-track" href="voices/dialogue.mp3" target="_blank" rel="noopener">${T("Open audio", "Abrir áudio")} ↗</a>
  <span role="status"></span></div>
  ${lines}${citations(data)}</div>`;
  }
  function bind() {
    const player = $(".spoken audio");
    if (!player) return;
    const all = $("#whole"),
      open = $("#open-track"),
      status = $(".spoken [role=status]");
    const lines = [...document.querySelectorAll("[data-line]")];
    const starts = db["dialogue-times"];
    let button = all,
      group = lines,
      offset = 0;
    function paint() {
      const playing = !player.paused && !player.ended;
      button.setAttribute("aria-pressed", playing);
      all.textContent =
        button === all && playing
          ? T("Ⅱ Pause", "Ⅱ Pausar")
          : T("▶ Play all", "▶ Ouvir tudo");
      let active = 0;
      while (
        active + 1 < group.length &&
        player.currentTime >= starts[offset + active + 1] - starts[offset]
      )
        active++;
      for (const line of lines)
        line.classList.toggle("speaking", playing && line === group[active]);
    }
    function error() {
      status.textContent = T(
        "Couldn’t play here. Try Open audio.",
        "Não foi possível reproduzir. Tente Abrir áudio.",
      );
      paint();
    }
    function play(next) {
      if (next === button && !player.paused) {
        player.pause();
        return;
      }
      if (next !== button) {
        player.pause();
        button.setAttribute("aria-pressed", "false");
        button = next;
        const { scene, line } = button.dataset;
        const url = line
          ? "voices/" + line + ".wav"
          : "voices/" + (scene || "dialogue") + ".mp3";
        group = line
          ? [button]
          : scene
            ? [...button.closest("section").querySelectorAll("[data-line]")]
            : lines;
        offset = Number(group[0].dataset.num);
        open.href = url;
        player.src = url;
      }
      status.textContent = "";
      player.play().catch((e) => {
        if (e.name !== "AbortError") error();
      });
    }
    for (const key of ["playing", "pause", "timeupdate", "ended", "seeked"])
      player.addEventListener(key, paint);
    player.onerror = error;
    for (const b of document.querySelectorAll(".spoken button"))
      b.onclick = () => play(b);
  }
  return { dialogue, stop, bind };
})();
