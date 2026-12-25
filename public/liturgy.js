"use strict";
const Liturgy = (() => {
  function events(rows, show = false) {
    return rows
      .map(
        (e) =>
          `<article class="entry"><span>${tr(e.date)}</span><div><h3>${tr(e.title)}</h3><p>${tr(e.text)}</p>${show ? refs(e.sources) : citations(e)}</div></article>`,
      )
      .join("");
  }
  function order() {
    const parts = [
      T("Introductory rites", "Ritos iniciais"),
      T("Liturgy of the Word", "Liturgia da Palavra"),
      T("Eucharist & Communion", "Eucaristia e Comunhão"),
      T("Concluding rites", "Ritos finais"),
    ];
    return `<div class="mass-tools">
    <div class="part-links">${parts.map((n, i) => `<button data-jump="${i}">${n} ↓</button>`).join("")}</div>
 <label><input id="audio-only" type="checkbox"> ${T("Only steps with audio", "Só etapas com áudio")}</label></div>
 ${parts
   .map(
     (n, i) =>
       `<section class="mass-part" id="part-${i}"><h2>${n}</h2>${db[
         "mass-order"
       ]
         .filter((r) => r.part === i + 1)
         .map(
           (r) => `
 <article class="exchange">
 <div><h3>${tr(r.title)}</h3>${MassAudio.control(r.scene)}${r.scene ? citations({ sources: [...r.sources, ...db["mass-voices"].sources] }) : citations(r)}</div>
 <div><strong>${tr(r.role)}</strong>${r.cue ? `<blockquote>${tr(r.cue)}</blockquote>` : ""}<p>${tr(r.text)}</p></div>
 <div><strong>${T("People", "Assembleia")}</strong>${r.answer ? `<blockquote>${tr(r.answer)}</blockquote>` : ""}<p>${tr(r.reply)}</p></div>
 </article>`,
         )
         .join("")}</section>`,
   )
   .join("")}`;
  }
  function reader() {
    const ordinary = location.hash.endsWith("/ordinary");
    const file = ordinary ? "gahan-ordinary" : "gahan";
    const options = [
      ["clerk", T("Priest and server", "Padre e ajudante")],
      ["ordinary", T("Ordinary of the Mass", "Ordinário da Missa")],
    ];
    const lines = db[file].split("\n---\n")[1].trim().split(/\n\n+/);
    return `<div class="part-links">${options.map(([id, n]) => `<a href="#homily/1844/${id}" ${ordinary === (id === "ordinary") ? 'aria-current="page"' : ""}>${n}</a>`).join("")}<a href="${file}.txt">${T("Text and editorial notes", "Texto e notas editoriais")} ↓</a>${out("https://archive.org/details/CompleteManualOfCatholicPiety/page/n5", T("Scan", "Fac-símile"))}</div>
 <p class="reading-key">${ordinary ? T("P. marks the priest, R. the response. Latin and English often repeat the same speech. [Reader] marks private prayers. This devotional guide shortens some prayers and omits the day’s readings. An optional hymn is omitted here.", "P. indica o padre e R. a resposta. Latim e inglês muitas vezes repetem a mesma fala. [Reader] indica orações privadas. O manual abrevia algumas orações e omite as leituras do dia. Um hino opcional foi omitido aqui.") : T("P. marks the priest and C. the clerk. The priest’s cues can be abbreviated. The reply belonged to the server even when everyone else remained silent.", "P. indica o padre e C. o ajudante. Algumas falas do padre estão abreviadas. Cabia ao ajudante responder, mesmo quando os demais ficavam em silêncio.")}</p>
 <div class="transcript" lang="en">${lines
   .map((line) => {
     const m = line.match(
       /^(P\.|R\.|C\.|\[Reader\]|\[Priest\]|\[Direction\]|\{\d+\})\s*/,
     );
     const label = m?.[1] || "";
     return `<div class="${/^[CR]\./.test(label) ? "response" : ""}"><small>${label}</small><span>${line
       .slice(m?.[0].length || 0)
       .replaceAll("&", "&amp;")
       .replaceAll("<", "&lt;")}</span></div>`;
   })
   .join("")}</div>`;
  }
  function html() {
    const views = [
      [
        "",
        T("Homily", "Homilia"),
        T(
          "Why does someone speak after the Gospel?",
          "Por que alguém fala depois do Evangelho?",
        ),
        T(
          "The Greek ὁμιλία meant conversation or discourse. In today’s Roman Mass, the homily connects the readings or prayers with daily life. The congregation listens, then pauses in silence.",
          "Em grego, ὁμιλία significava conversa ou discurso. Na Missa romana de hoje, a homilia liga as leituras ou orações à vida cotidiana. A assembleia escuta e depois faz uma pausa em silêncio.",
        ),
        () => events(db.homily),
      ],
      [
        "order",
        T("Mass & responses", "Missa e respostas"),
        T("Who says what at Mass?", "Quem fala na Missa?"),
        T(
          "Follow a Roman Rite Mass with a congregation. Rubrics tell each person when to speak, sing, move or be silent. Larger type shows sample cues and replies. The rest describes the actions and options in plain language.",
          "Acompanhe a Missa do rito romano com o povo. As rubricas indicam quando falar, cantar, mover-se ou guardar silêncio. Em destaque, exemplos de falas e respostas. O restante explica as ações e opções em linguagem simples.",
        ),
        order,
      ],
      [
        "history",
        T("How replies changed", "História das respostas"),
        T("Who answered the priest?", "Quem respondia ao padre?"),
        T(
          "Sometimes the whole congregation answered. In other settings, one server spoke for everyone. Compare accounts of worship with the rules that church authorities published.",
          "Às vezes toda a assembleia respondia. Em outras situações, um ajudante falava em nome de todos. Compare os relatos das celebrações com as normas publicadas pelas autoridades da Igreja.",
        ),
        () => events(db["mass-history"]),
      ],
      [
        "1844",
        T("1844 transcript", "Transcrição de 1844"),
        T("At the altar in 1844", "No altar em 1844"),
        T(
          "William Gahan’s Dublin manual gives two ways to follow Mass. Read the server’s Latin dialogue or the longer Ordinary with private devotions. Both are printed guides. The original languages are preserved.",
          "O manual de William Gahan publicado em Dublin traz duas formas de acompanhar a Missa. Leia o diálogo em latim ou o Ordinário com orações pessoais. Ambos são guias impressos. Mantivemos os idiomas originais.",
        ),
        reader,
      ],
      [
        "texts",
        T("Service texts", "Textos das celebrações"),
        T(
          "Follow a service from beginning to end",
          "Acompanhe uma celebração do início ao fim",
        ),
        T(
          "Choose a community and date. A printed order gives the words people were expected to say. Homilies and local choices may survive separately. Some communities call this service Holy Communion or the Divine Liturgy.",
          "Escolha uma comunidade e uma data. Um roteiro impresso indica o que se esperava que as pessoas dissessem. Homilias e escolhas locais podem estar em outros registros. Algumas comunidades chamam a celebração de Santa Ceia ou Divina Liturgia.",
        ),
        () =>
          events(
            [
              ...db["mass-texts"],
              ...db["services-modern"],
              ...db["services-historical"],
            ],
            true,
          ),
      ],
    ];
    const [active, , title, lead, body] =
      views.find((x) => x[0] === location.hash.split("/")[1]) || views[0];
    return `<section class="block liturgy"><h1>${title}</h1>
 <p class="lead">${lead}</p>
 <div class="reading-tabs">${views.map(([key, n]) => `<a href="#homily${key ? "/" + key : ""}" ${active === key ? 'aria-current="page"' : ""}>${n}</a>`).join("")}</div>
 ${body()}</section>`;
  }
  function bind() {
    const filter = $("#audio-only");
    if (filter) {
      filter.closest("label").hidden = !$(".voice-demo");
      filter.checked =
        location.hash === "#homily/order/audio" && !!$(".voice-demo");
      filter.onchange = () => {
        history.replaceState(
          history.state,
          "",
          filter.checked ? "#homily/order/audio" : "#homily/order",
        );
        MassAudio.stop();
        document.querySelectorAll(".mass-part").forEach((section, i) => {
          section
            .querySelectorAll(".exchange")
            .forEach(
              (row) =>
                (row.hidden =
                  filter.checked && !row.querySelector(".voice-demo")),
            );
          section.hidden = !section.querySelector(".exchange:not([hidden])");
          document.querySelector('[data-jump="' + i + '"]').hidden =
            section.hidden;
        });
      };
      if (filter.checked) filter.onchange();
    }
    document
      .querySelectorAll("[data-jump]")
      .forEach(
        (b) =>
          (b.onclick = () => $("#part-" + b.dataset.jump).scrollIntoView()),
      );
  }
  return { html, bind };
})();
