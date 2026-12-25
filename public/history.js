"use strict";
// Use dates as evidence. Parallel readings and distinct witnesses are not
// automatically stages in a single historical development.
const Timeline = (() => {
  function pair({ id, title, kind = "change", stages, context, extra = "" }) {
    const labels =
      kind === "records"
        ? [
            T("Earlier account", "Registro anterior"),
            T("Later account", "Registro posterior"),
          ]
        : kind === "change"
          ? [T("Before", "Antes"), T("After", "Depois")]
          : ["", ""];
    return `<article class="history-pair ${extra}" id="change-${id}">
      <h2>${title}</h2>
      <div class="then-now ${kind === "parallel" ? "parallel" : ""}">${stages
        .map(
          ({ date, content }, i) =>
            `<div class="stage"><div class="moment">${labels[i] ? labels[i] + " · " : ""}${date}</div>${content}</div>`,
        )
        .join("")}</div>
      <details><summary>${T("Evidence and sources", "Evidências e fontes")}</summary>${context}</details>
    </article>`;
  }
  function article(e) {
    const branch = {
      curia: T("Roman Curia", "Cúria Romana"),
      counsel: T("Advisory bodies", "Órgãos consultivos"),
      cardinals: T("College of Cardinals", "Colégio Cardinalício"),
      east: T("Eastern Churches", "Igrejas orientais"),
    }[e.chart];
    return pair({
      id: e.id,
      title: tr(e.title),
      kind: e.contrast ? "records" : e.kind,
      stages: ["before", "after"].map((side) => ({
        date: tr(e[side + "Date"]),
        content: `<h3>${tr(e[side + "Lead"])}</h3>${e[side] ? `<p>${tr(e[side])}</p>` : ""}`,
      })),
      context:
        e.context ||
        `<p>${tr(e.text)}</p>${refs(e.sources)}
        ${branch ? `<a class="today" href="#church/chart/${e.chart}">${T("In today’s chart", "No organograma atual")} · ${branch} →</a>` : ""}`,
    });
  }
  function archive(id, rows, topics) {
    const lookup = new Map(rows.map((r) => [r.id, r]));
    const items = db["history-pairs"][id].map((e, i) => {
      const sources = e.references.map((ref) => lookup.get(ref));
      return {
        ...e,
        id: id + "-" + i,
        beforeDate: e.beforeDate || sources[0].date,
        afterDate: e.afterDate || sources.at(-1).date,
        context: sources
          .map(
            (r) =>
              `<div class="history-record"><b>${tr(r.date)} · ${tr(r.title)}</b><p>${tr(r.text)}</p>${refs(r.sources)}</div>`,
          )
          .join(""),
      };
    });
    return sequence(items, topics);
  }
  // Bind once after the page is in the DOM. Sorting keeps source disclosures
  // open, and never requires a second click on a native select control.
  function sequence(items, topics, draw = article, base = "") {
    const path = location.hash.split("/");
    const topic = base ? path[2] : "";
    return `<div class="timeline" data-base="${base}">
       <div class="history-tools">
       ${
         topics
           ? `<select id="history-topic" aria-label="${T("Topic", "Tema")}">
       <option value="all">${T("All topics", "Todos os temas")}</option>
       ${Object.entries(topics)
         .map(
           ([k, t]) =>
             `<option value="${k}" ${k === topic ? "selected" : ""}>${t}</option>`,
         )
         .join("")}</select>`
           : ""
       }
       <select id="history-order" aria-label="${T("Chronological order", "Ordem cronológica")}"><option value="old">${T("Oldest first", "Mais antigos")}</option><option value="new" ${base && path[3] === "new" ? "selected" : ""}>${T("Newest first", "Mais recentes")}</option></select>
       </div>
       <div class="timeline-items">${items.map((e) => `<div data-topic="${e.topic || ""}">${draw(e)}</div>`).join("")}</div>
     </div>`;
  }
  function bind() {
    const root = $(".timeline");
    if (!root) return;
    const topic = $("#history-topic"),
      order = $("#history-order"),
      container = root.querySelector(".timeline-items");
    const items = [...container.children];
    function update(event) {
      if (event) MassAudio.stop();
      const value = topic?.value || "all",
        reverse = order.value === "new";
      const all = reverse ? items.slice().reverse() : items;
      container.replaceChildren(
        ...all.filter((x) => value === "all" || x.dataset.topic === value),
      );
      if (event && root.dataset.base) {
        const suffix = reverse
          ? "/" + value + "/new"
          : value === "all"
            ? ""
            : "/" + value;
        history.replaceState(history.state, "", root.dataset.base + suffix);
      }
    }
    if (topic) topic.onchange = update;
    order.onchange = update;
    update();
  }
  return { archive, sequence, pair, article, bind };
})();
