"use strict";
const Liturgy = (() => {
  function speaker(k) {
    return T(
      k,
      {
        Priest: "Padre",
        People: "Assembleia",
        Deacon: "Diácono",
        Minister: "Ministro",
        Communicant: "Fiel",
        Reader: "Leitor",
        All: "Todos",
        Server: "Coroinha",
      }[k] || k,
    );
  }
  const sound = () =>
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8M19 5q7 7 0 14"/></svg>';
  function words(id, role, text) {
    return `<button class="rite-line" data-speech="${id}" data-role="${role}"><span>${speaker(role)}</span><span data-words>${text}</span>${sound()}</button>`;
  }
  const playlabel = () => T("Listen", "Ouvir");
  const box = (r, k) =>
    `<div class="script-block ${k === "lines" ? "rite-current" : "rite-earlier"}">${r[k].map(([who, text], i) => words("rite-" + r.step + "-" + k + "-" + i, who, text)).join("")}</div>`;
  function rite(r) {
    const io =
      r.lines.length > 1
        ? `<button data-play-block>▶ ${playlabel()}</button>`
        : "";
    const current = box(r, "lines");
    return `<article class="ritual"><div class="script-block"><div class="rite-title"><h3>${tr(r.title)}</h3>${io}</div>${current}</div>
 <div class="rite-meta">${r.before.length ? `<details><summary>${T("Compare with 1844", "Comparar com 1844")}</summary><div class="prior-script"><div class="rite-title"><b>1844 · ${T("Gahan’s manual", "Manual de Gahan")}</b></div>${box(r, "before")}</div></details>` : ""}${citations(r)}</div></article>`;
  }
  function compare(r) {
    const sources = [r.before, r.after, r.rule]
      .filter(Boolean)
      .map((x) => ({ url: x.url, title: x.locator }));
    return Timeline.pair({
      id: r.id,
      title: tr(r.title),
      extra: "rite-change",
      stages: ["before", "after"].map((side) => {
        const rec = r[side];
        return {
          date: rec.year,
          content: words(r.id + "-" + side, rec.role, rec.words),
        };
      }),
      context: `<p>${tr(r.why)}</p>${refs(sources)}`,
    });
  }
  function comparisons(old) {
    const all = db["mass-comparisons"]
      .filter((r) => !old || r.before.year === "1844")
      .map((r) => ({ ...r, topic: r.before.year }))
      .sort(
        (a, b) => a.after.year - b.after.year || a.before.year - b.before.year,
      );
    return Timeline.sequence(
      all,
      old
        ? null
        : {
            1844: T("1844 server’s manual", "Manual de 1844"),
            1962: T("1962 order of Mass", "Rito de 1962"),
            1973: T("English revision", "Revisão inglesa"),
          },
      compare,
    );
  }
  function html() {
    const id = Site.parts()[1],
      key =
        id === "history" || id === "1844" || id === "texts"
          ? "history"
          : id === "preaching"
            ? "preaching"
            : "order";
    const views = [
      ["order", T("Spoken Mass", "Falas da missa")],
      ["history", T("Before & after", "Antes e depois")],
      ["preaching", T("The homily", "A homilia")],
    ];
    const parts = [
      T("Opening rites", "Ritos iniciais"),
      T("Word", "Palavra"),
      T("Eucharist & Communion", "Eucaristia e Comunhão"),
      T("Blessing & dismissal", "Bênção e despedida"),
    ];
    const tabs = `<div class="reading-tabs">${views.map(([k, n]) => `<a href="/bible/homily${k === "order" ? "" : "/" + k}" ${k === key ? 'aria-current="page"' : ""}>${n}</a>`).join("")}</div>`;
    const title =
      key === "history"
        ? T("How the words changed", "Como as falas mudaram")
        : key === "order"
          ? T("The words of the Mass", "As falas da missa")
          : T("The homily", "A homilia");
    const status = `<div class="speech-bar">${key === "order" ? `<button id="play-rite">▶ ${T("Play in order", "Ouvir em sequência")}</button>` : ""}<span id="speech-status" role="status"></span><button id="speech-stop">■ ${T("Stop", "Parar")}</button><small>${T("Live AI voices", "Vozes de IA ao vivo")}</small></div>`;
    let body;
    if (key === "preaching") body = Timeline.archive("preaching", db.homily);
    else if (key === "history") body = status + comparisons(id === "1844");
    else
      body = `<p class="rite-context">${T("Roman Rite · Recurring prayers and responses in English. Readings and prayers for the day vary.", "Rito romano · Orações e respostas recorrentes em inglês. As leituras e orações do dia variam.")}</p>
 <div class="part-links">${parts.map((n, i) => `<button data-jump="${i + 1}">${n} ↓</button>`).join("")}</div>${status}
 ${parts
   .map(
     (n, i) =>
       `<section class="rite-part" id="part-${i + 1}"><h2>${n}</h2>${db.rites
         .filter((r) => r.part === i + 1)
         .map(rite)
         .join("")}</section>`,
   )
   .join("")}`;
    return `<section class="block liturgy rite-player"><h1>${title}</h1>${tabs}${body}</section>`;
  }
  function bind() {
    MassAudio.bind();
    for (const b of document.querySelectorAll("[data-jump]"))
      b.onclick = () => $("#part-" + b.dataset.jump).scrollIntoView();
  }
  return { html, bind };
})();
