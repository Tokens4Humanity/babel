"use strict";
const Tracker = (() => {
  function value(field, n, T) {
    if (field.includes("_"))
      return n ? T("marked", "marcado") : T("unmarked", "desmarcado");
    const selection = T(
      ["hereditary or royal", "citizens", "elite group", "appointed"],
      ["hereditária ou real", "cidadãos", "grupo de elite", "nomeação"],
    );
    if (field === "supterm")
      return n === 88
        ? T(
            "life with retirement age",
            "vitalício com aposentadoria compulsória",
          )
        : n === 89
          ? T("life", "vitalício")
          : n + T(" yr", " anos");
    const code = {
      hoselect: selection,
      hogelect: selection,
      hoselsys: T(
        [
          "plurality",
          "plurality with distribution",
          "qualified plurality",
          "majority",
          "alternative vote",
          "popular runoff",
          "assembly runoff",
        ],
        [
          "pluralidade",
          "pluralidade com distribuição",
          "pluralidade qualificada",
          "maioria",
          "voto alternativo",
          "segundo turno popular",
          "segundo turno legislativo",
        ],
      ),
      fedunit: T(
        ["federal", "confederal", "unitary"],
        ["federal", "confederal", "unitário"],
      ),
      partprh: T(
        ["all", "specific parties", "types of parties", "none"],
        ["todos", "partidos específicos", "tipos de partidos", "nenhum"],
      ),
      votemin: [18, 20, 21],
      housenum: [0, 1, 2],
      hosterml: T(
        [
          "one term",
          "two terms",
          "no consecutive terms",
          "two consecutive terms",
          "no limit",
        ],
        [
          "um mandato",
          "dois mandatos",
          "sem recondução imediata",
          "dois mandatos consecutivos",
          "sem limite",
        ],
      ),
      cappun: T(
        ["banned", "except in war", "allowed"],
        ["proibida", "exceto em guerra", "permitida"],
      ),
      strike: T(
        ["protected", "limited", "absent"],
        ["protegido", "limitado", "ausente"],
      ),
      safework: T(
        ["right", "absent", "state duty"],
        ["direito", "ausente", "dever estatal"],
      ),
      oversght: T(
        ["commission", "court", "both", "neither"],
        ["comissão", "tribunal", "ambos", "nenhum"],
      ),
    };
    if (n === 98) return T("unspecified", "não especificado");
    if (code[field]) return code[field][n - 1];
    if (field.endsWith("term")) return n;
    return n === 1 ? T("yes", "sim") : T("no", "não");
  }
  function timeline(key, labels, T) {
    const events = [...window.Constitutions[key].events],
      acts = window.Amendments[key] || [];
    const topics = {
      ...Correlation.concepts(T),
      ...Object.fromEntries(
        Object.entries(window.Changes.topics).map(([k, v]) => [k, T(...v)]),
      ),
    };
    const years = new Map();
    for (const [date, id, en, pt, href, category, categoria] of acts) {
      const y = +date.slice(0, 4);
      if (!years.has(y)) years.set(y, []);
      const number =
        key === "united-states" ? T("Amendment ", "Emenda ") + id : id;
      years
        .get(y)
        .push(
          `<div class="enactment"><a href="${href}" title="${date}">${number} ↗</a><span><b>${T(category, categoria)}</b> ${T(en, pt)}</span></div>`,
        );
    }
    for (const y of years.keys())
      if (!events.some((e) => e[0] === y)) events.push([y, "amendment", null]);
    events.sort((a, b) => a[0] - b[0]);
    const shown = new Set();
    function item([year, type, id]) {
      const laws = shown.has(year) ? "" : years.get(year)?.join("") || "";
      shown.add(year);
      const rec = window.Changes.records[id],
        [from, delta] = rec || [null, []];
      const tags = delta.map(([k, a, b, ar, br]) => {
        const bool =
          ![
            "hoselect",
            "hogelect",
            "hoselsys",
            "fedunit",
            "partprh",
            "hosterml",
            "housenum",
            "cappun",
            "votemin",
            "safework",
            "strike",
            "oversght",
          ].includes(k) && !k.endsWith("term");
        const direction = from && bool ? (b === 1 ? "gain" : "loss") : "";
        const effect =
          !from && bool
            ? ""
            : ` · ${from ? value(k, a, T) + " → " : ""}${value(k, b, T)}`;
        const ref = (n, r) =>
          n == null ? "" : n + (r ? " (" + Correlation.esc(r) + ")" : "");
        return `<details class="change ${direction}"><summary>${direction ? (b === 1 ? "+ " : "− ") : ""}${topics[k]}${effect}</summary><small>CCP ${k.toUpperCase()} · ${from ? ref(a, ar) + " → " : ""}${ref(b, br)}</small></details>`;
      });
      let text = "";
      if (tags.length) {
        const label = from
          ? T("Coded differences", "Diferenças codificadas") +
            " · " +
            from +
            " → " +
            year
          : T("First coded text", "Primeiro texto codificado");
        const count = laws ? 2 : 4;
        text = `<div class="delta-label">${label}</div><div class="tagset">${tags.slice(0, count).join("")}</div>${tags.length > count ? `<details class="extra"><summary>${T("Show all", "Ver todos")} (${tags.length})</summary><div class="tagset">${tags.slice(count).join("")}</div></details>` : ""}`;
      } else if (!laws) {
        const missing =
          type === "suspension"
            ? T(
                "Constitution suspended. Scope requires verification.",
                "Constituição suspensa. Alcance a verificar.",
              )
            : type === "reinstated"
              ? T(
                  "Constitution restored. Scope requires verification.",
                  "Constituição restabelecida. Alcance a verificar.",
                )
              : rec
                ? T(
                    "No clear difference in comparable questions. Other provisions may have changed.",
                    "Sem diferença clara nas perguntas comparáveis. Outros dispositivos podem ter mudado.",
                  )
                : T(
                    "No directly coded text linked. Effect unresolved.",
                    "Sem texto codificado diretamente. Efeito a verificar.",
                  );
        text = `<p class="gap">${missing}</p>`;
      }
      const kind = laws
        ? "law"
        : from && tags.length
          ? "diff"
          : tags.length
            ? "base"
            : "gap";
      return `<li ${id ? 'data-event="' + id + '"' : ""} data-kind="${kind}" data-delta="${!!from && !!tags.length}"><time>${year}</time><div><h3>${labels[type]}</h3>${laws}${text}</div></li>`;
    }
    const lines = events.map(item).join("");
    return `<details class="track-notes"><summary>${T("How to read the changes", "Como ler as mudanças")}</summary><p class="method">${T("Select a tag for source codes and article references. Plus and minus mark provisions newly recorded or no longer recorded between two coded texts. The interval can span several amendments. Marked and unmarked show which options coders checked.", "Abra uma etiqueta para ver códigos e artigos. Mais e menos indicam disposições que aparecem ou deixam de aparecer entre dois textos codificados. O intervalo pode abranger várias emendas. Marcado ou desmarcado indica a seleção de uma opção na base.")} <a href="https://comparativeconstitutionsproject.org/download-data/">CCP v5 ↗</a>${acts.length ? " " + T("Linked acts summarize selected changes at enactment or ratification. Later changes can supersede them.", "Os atos resumem mudanças selecionadas na promulgação ou ratificação. Alterações posteriores podem superá-las.") : ""}</p>
  </details><div class="filter-events" hidden><input type="search" id="find-change" placeholder="${T("Find a change, article or year", "Buscar mudança, artigo ou ano")}" aria-label="${T("Find a change", "Buscar mudança")}"><button data-filter="all" aria-pressed="true">${T("All", "Todos")}</button><button data-filter="changes" aria-pressed="false">${T("With changes", "Com mudanças")}</button><button data-filter="gap" aria-pressed="false">${T("Unresolved", "A verificar")}</button></div><p hidden class="method" id="empty-events">${T("No events match these filters.", "Nenhum evento com estes filtros.")}</p><ol>${lines}</ol>`;
  }
  let filter,
    query = "";
  function bind() {
    const controls = document.querySelector(".filter-events");
    if (!controls) return;
    const search = controls.querySelector("input"),
      items = Array.from(document.querySelectorAll(".annual li"), (node) => [
        node,
        Compare.fold(node.textContent),
      ]);
    filter ??= items.some(([node]) =>
      ["law", "diff"].includes(node.dataset.kind),
    )
      ? "changes"
      : "all";
    function apply() {
      query = search.value;
      const q = Compare.fold(query);
      for (const [el, label] of items) {
        const kind = el.dataset.kind;
        el.hidden =
          !(
            filter === "all" ||
            (filter === "changes"
              ? kind === "law" || kind === "diff"
              : kind === "gap")
          ) ||
          (/^\d{4}$/.test(q)
            ? el.querySelector("time").textContent !== q
            : !label.includes(q));
        const more = el.querySelector(".extra");
        if (more) more.open = !!q && Compare.fold(more.textContent).includes(q);
      }
      for (const btn of controls.querySelectorAll("button"))
        btn.setAttribute("aria-pressed", btn.dataset.filter === filter);
      document.querySelector("#empty-events").hidden = items.some(
        ([node]) => !node.hidden,
      );
    }
    controls.hidden = false;
    search.value = query;
    search.oninput = () => {
      if (search.value) filter = "all";
      apply();
    };
    controls.onclick = (e) => {
      if (e.target.dataset.filter) {
        filter = e.target.dataset.filter;
        apply();
      }
    };
    apply();
  }
  return { timeline, bind };
})();
