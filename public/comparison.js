"use strict";
const Compare = (() => {
  const all = window.Indicators;
  const name = (k, T) =>
    T(window.Constitutions[k].en, window.Constitutions[k].pt);
  const flag = (k, lazy = false) =>
    all[k]?.flag
      ? `<img class="flag" alt="" ${lazy ? 'loading="lazy"' : ""} src="${location.protocol === "file:" ? "" : "/"}assets/flags/${all[k].flag}.svg">`
      : "";
  const aliases = {
    "united-states": "USA|EUA|US|America",
    "united-kingdom": "UK|Britain|Grã Bretanha",
    "cote-divoire": "Ivory Coast",
    "south-korea": "Korea",
    "vatican-city": "Vatican Holy See Santa Sé",
    "st-lucia": "Saint Lucia",
    "st-kitts-nevis": "Saint Kitts and Nevis",
    "st-vincent-grenadines": "Saint Vincent and the Grenadines",
  };
  const fold = (s) =>
    s
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  function names(k) {
    const c = window.Constitutions[k];
    return [c.en, c.pt, c.source, k, all[k]?.iso, all[k]?.flag, aliases[k]]
      .filter(Boolean)
      .join("|")
      .replaceAll("&", "&amp;");
  }
  function picker(id, label, k, T, choices = null) {
    return `<div class="type-picker"><label for="${id}">${label}</label><div class="type-field">${choices ? "" : flag(k)}<input autocomplete="off" spellcheck="false" id="${id}" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="${id}-options" data-picked="${k}" value="${choices ? choices[k] : name(k, T)}"><i></i></div><div class="suggestions" id="${id}-options" role="listbox" hidden></div></div>`;
  }
  function bindPicker(id, T, choose, choices = null, exclude = () => false) {
    const input = document.getElementById(id),
      list = document.getElementById(id + "-options");
    const current = input.dataset.picked;
    const keys = choices
      ? Object.keys(choices)
      : Object.keys(all).sort((a, b) =>
          name(a, T).localeCompare(name(b, T), T("en", "pt")),
        );
    const options = keys.map((k) => ({
      k,
      text: choices ? choices[k] : name(k, T),
      search: (choices ? choices[k] : names(k)).split("|").map(fold),
    }));
    const reset = () => {
      input.value = choices ? choices[current] : name(current, T);
      list.hidden = true;
      input.setAttribute("aria-expanded", false);
      input.removeAttribute("aria-activedescendant");
    };
    let active = 0,
      shown = [];
    function highlight(j) {
      if (!shown.length) return;
      list.children[active]?.setAttribute("aria-selected", "false");
      active = (j + shown.length) % shown.length;
      const node = list.children[active];
      node.setAttribute("aria-selected", "true");
      input.setAttribute("aria-activedescendant", node.id);
      if (node.offsetTop < list.scrollTop) list.scrollTop = node.offsetTop;
      if (
        node.offsetTop + node.offsetHeight >
        list.scrollTop + list.clientHeight
      )
        list.scrollTop = node.offsetTop + node.offsetHeight - list.clientHeight;
    }
    function show(query) {
      const q = fold(query),
        rank = (o) =>
          o.search.includes(q)
            ? 0
            : o.search.some((s) => s.startsWith(q))
              ? 1
              : 2;
      shown = options
        .filter((o) => !exclude(o.k) && o.search.some((s) => s.includes(q)))
        .sort((a, b) => rank(a) - rank(b));
      list.innerHTML =
        shown
          .map(
            ({ k, text }, i) =>
              `<div role="option" id="${id}-${i}" data-index="${i}">${choices ? "" : flag(k, true)}${text}</div>`,
          )
          .join("") || `<div>${T("No results", "Sem resultados")}</div>`;
      list.hidden = false;
      input.setAttribute("aria-expanded", true);
      input.removeAttribute("aria-activedescendant");
      list.classList.toggle(
        "upward",
        input.getBoundingClientRect().bottom > innerHeight - 230 &&
          input.getBoundingClientRect().top > 260,
      );
      list.scrollTop = 0;
      highlight(
        q
          ? 0
          : Math.max(
              0,
              shown.findIndex((o) => o.k === current),
            ),
      );
    }
    function commit(i) {
      if (!shown[i]) return;
      const k = shown[i].k;
      reset();
      input.blur();
      choose(k);
    }
    input.onfocus = () => {
      input.select();
      show("");
    };
    input.onclick = () => {
      if (list.hidden) {
        input.select();
        show("");
      }
    };
    input.oninput = () => show(input.value);
    input.onblur = reset;
    input.onkeydown = (e) => {
      if (e.key === "Escape") {
        reset();
        input.blur();
        return;
      }
      if (e.key === "Enter" && !list.hidden) {
        e.preventDefault();
        commit(active);
      }
      if (["ArrowDown", "ArrowUp"].includes(e.key)) {
        e.preventDefault();
        if (list.hidden) show("");
        else highlight(active + (e.key === "ArrowDown" ? 1 : -1));
      }
    };
    list.onmousedown = (e) => e.preventDefault();
    list.onclick = (e) => {
      const el = e.target.closest("[data-index]");
      if (el) commit(+el.dataset.index);
    };
  }
  const value = (n, T, digits = 0) =>
    n == null
      ? "—"
      : n.toLocaleString(T("en", "pt-BR"), {
          minimumFractionDigits: digits,
          maximumFractionDigits: digits,
        });
  const label = (k, T) =>
    k === "tax" ? T("Tax / GDP", "Tributos / PIB") : T("HDI", "IDH");
  const metric = (k, n, T) =>
    value(n, T, k === "tax" ? 1 : 3) + (k === "tax" && n != null ? "%" : "");
  const sources = (T) =>
    `<a href="https://hdr.undp.org/data-center/documentation-and-downloads">${T("UNDP", "PNUD")}</a> · <a href="https://www.oecd.org/en/data/datasets/global-revenue-statistics-database.html">${T("OECD", "OCDE")}</a> · <a href="https://ourworldindata.org/grapher/tax-revenues-as-a-share-of-gdp-unu-wider">UNU-WIDER / OWID</a>`;
  const url = (a, b) => `/constitution/compare?a=${a}&b=${b}`;
  let memory;
  function state() {
    if (memory) return { ...memory };
    const q = new URLSearchParams(location.search),
      valid = (k) => Object.hasOwn(all, q.get(k)) && q.get(k);
    const a = valid("a") || "brazil",
      b = valid("b");
    return {
      a,
      scope: Scope.read(q),
      b: b && b !== a ? b : a === "united-states" ? "france" : "united-states",
      year: Object.hasOwn(window.Characteristics.years, q.get("year"))
        ? q.get("year")
        : "2023",
      step: 0,
      back: false,
    };
  }
  function face(k, T, year) {
    const d = all[k][year],
      r = window.Characteristics.years[year][k];
    return `<div class="face">${flag(k)}<a href="/constitution/${k}">${name(k, T)}</a><small>${!r ? T("No coding", "Sem dados") : r.borrowed ? T("Imputed", "Imputado") + " · " + r.year : T("Coded", "Codificado") + " · " + r.year}</small>
  <div>${label("hdi", T)} <b>${metric("hdi", d.hdi, T)}</b> · ${label("tax", T)} <b>${metric("tax", d.tax, T)}</b> ${d.source || ""}</div></div>`;
  }
  function controls(s, T, full) {
    return `<div class="versus-pick">${picker("side-a", T("First country", "Primeiro país"), s.a, T)}<b>vs</b>${picker("side-b", T("Second country", "Segundo país"), s.b, T)}
   ${full ? picker("pair-year", T("Year", "Ano"), s.year, T, years()) : `<a class="action" href="${url(s.a, s.b)}">${T("Compare", "Comparar")} →</a>`}</div>`;
  }
  function hero(T, s = state()) {
    return `<div class="match-hero"><h2>${T("Compare constitutions", "Comparar constituições")}</h2><div class="duo">${flag(s.a)}<em>vs</em>${flag(s.b)}</div>${controls(s, T, false)}</div>`;
  }
  const years = () =>
    Object.fromEntries(
      Object.keys(window.Characteristics.years).map((k) => [k, k]),
    );
  function match(s) {
    const rows = Object.fromEntries(
        [s.a, s.b].map((k) => [k, Scope.record(k, s.year, s.scope)]),
      ),
      labels = Object.keys(window.Characteristics.axes);
    const pairs = labels.map((id) =>
      [s.a, s.b].map((k) =>
        rows[k] ? Correlation.calculate(rows[k], id) : null,
      ),
    );
    let n = 0,
      same = 0;
    const counts = pairs.map(([a, b]) => {
      const tally = [0, 0, 0];
      if (a && b)
        a.items.forEach((v, i) => {
          const w = b.items[i];
          if (v.val == null || w.val == null) return;
          tally[0] += v.val;
          tally[1] += w.val;
          tally[2]++;
          same += Number(v.val === w.val);
          n++;
        });
      return tally;
    });
    const total = counts.reduce(
      (sum, c) => sum.map((x, i) => x + c[i]),
      [0, 0, 0],
    );
    return {
      labels,
      pairs,
      n,
      same,
      counts,
      total,
      pct: n >= 30 ? (100 * same) / n : null,
    };
  }
  function view(T, s = state()) {
    const { labels, pairs, n, same, pct, counts, total } = match(s),
      titles = Correlation.titles(T),
      concepts = Correlation.concepts(T);
    const [left, right, common] = s.step ? counts[s.step - 1] : total;
    const original =
      s.scope !== "original" ? match({ ...s, scope: "original" }) : null;
    const title = s.step
      ? titles[labels[s.step - 1]]
      : T("Overview", "Visão geral");
    function row(a, b, subject, i) {
      const side = (x, right) =>
        `<div class="wing ${right ? "r" : ""}"><strong>${value(x, T)}</strong><span><i style="width:${x ?? 0}%"></i></span></div>`;
      return `<button class="match-row" data-step="${i}">${side(a, false)}<span>${subject}</span>${side(b, true)}</button>`;
    }
    const questions = (s.step ? [pairs[s.step - 1]] : pairs)
      .map(
        ([a, b]) =>
          (a || b)?.items
            .map((item, i) => {
              const cells = [a?.items[i], b?.items[i]];
              const side = (x) =>
                `<span>${x?.val == null ? "—" : x.val ? T("Yes", "Sim") : T("No", "Não")}${s.back ? `<small>${x ? "CCP " + x.n + (x.ref ? " · " + Correlation.esc(x.ref) : "") + (x.edit ? "<br>" + Scope.evidence(x, T) : "") : ""}</small>` : ""}</span>`;
              return `<div class="match-row question ${cells.every((c) => c?.val != null) && cells[0].val !== cells[1].val ? "diff" : ""}">${side(cells[0])}<div>${concepts[item.field]}${s.back ? `<small>${item.field.toUpperCase()}</small>` : ""}</div>${side(cells[1])}</div>`;
            })
            .join("") || "",
      )
      .join("");
    return `<div class="law match-view"><h1>${T("Compare constitutions", "Comparar constituições")}</h1>${controls(s, T, true)}${Scope.control(s, T)}
  <div class="battle"><div class="duel">${face(s.a, T, s.year)}<div class="agreement"><strong>${pct == null ? "—" : value(pct, T) + "%"}</strong>${T("match", "afinidade")}</div>${face(s.b, T, s.year)}</div>
  <p>${pct == null ? T("At least 30 shared answers required.", "São necessárias 30 respostas em comum.") : T(`${same} of ${n} comparable answers agree, including shared absences.`, `${same} de ${n} respostas coincidem, incluindo ausências em comum.`)}</p>
  ${original && original.pct != null ? `<p class="method">${T("Original CCP", "CCP original")} · ${value(original.pct, T)}% (${original.same}/${original.n}) · ${[s.a, s.b].map((k) => name(k, T) + " " + Scope.link(k)).join(" · ")}</p>` : ""}
  ${[s.a, s.b].includes("france") ? `<p class="method">${T("The 1958 Preamble refers to the 1789 Declaration and the 1946 Preamble.", "O preâmbulo de 1958 remete à Declaração de 1789 e ao Preâmbulo de 1946.")} <a href="https://qpc360.conseil-constitutionnel.fr/bloc-constitutionnalite">Conseil constitutionnel ↗</a></p>` : ""}
  <div class="deal"><button data-move="-1" aria-label="${T("Previous card", "Carta anterior")}">←</button><h2>${title}</h2><button data-move="1" aria-label="${T("Next card", "Próxima carta")}">→</button></div>
  ${common ? `<p class="shared-count">${T("Affirmative answers", "Respostas positivas")} · ${name(s.a, T)} <b>${left}/${common}</b> · ${name(s.b, T)} <b>${right}/${common}</b></p>` : ""}
  ${!s.step && !s.back ? pairs.map(([a, b], i) => row(a?.score, b?.score, titles[labels[i]], i + 1)).join("") : questions || T("Neither text is coded.", "Nenhum dos textos foi codificado.")}
  <div class="flipbar"><button data-flip>${s.back ? T("Flip back", "Voltar") : T("Flip for evidence", "Virar para ver fontes")}</button>${s.step ? `<button data-step="0">${T("Overview", "Visão geral")}</button>` : ""}</div></div>
  <p class="method">${T("Select a dimension to compare its provisions. Highlighted answers differ. On the reverse, each answer shows its source code and any article references. A dash means insufficient evidence.", "Escolha uma dimensão para comparar dispositivos. Os destaques indicam divergências. O verso exibe o código e os artigos disponíveis. Traços indicam dados insuficientes.")} <a href="/constitution/method">${T("Scoring method", "Método")}</a></p>
  <p class="method"><a href="https://comparativeconstitutionsproject.org/download-data/">CCP v5</a> · ${sources(T)}</p></div>`;
  }
  function bind(T, links, full) {
    const s = state(),
      root = document.querySelector("main");
    function paint(focus) {
      memory = { ...s };
      if (full && location.protocol !== "file:") {
        const url = new URL(location.href);
        for (const key of ["a", "b", "year", "scope"])
          url.searchParams.set(key, s[key]);
        history.replaceState(null, "", url);
      }
      if (full) root.innerHTML = view(T, s);
      else root.querySelector(".match-hero").outerHTML = hero(T, s);
      links();
      attach();
      if (focus) {
        const target = root.querySelector(focus);
        target?.focus({ preventScroll: true });
        if (root.querySelector(".deal").getBoundingClientRect().top < 80)
          root.querySelector(".battle").scrollIntoView({ block: "start" });
      }
    }
    function attach() {
      for (const k of ["a", "b"])
        bindPicker("side-" + k, T, (v) => {
          const other = k === "a" ? "b" : "a";
          if (s[other] === v) s[other] = s[k];
          s[k] = v;
          paint();
        });
      if (!full) return;
      Scope.attach(s, T, () => paint());
      bindPicker(
        "pair-year",
        T,
        (v) => {
          s.year = v;
          paint();
        },
        years(),
      );
      root.querySelector(".battle").onclick = (e) => {
        const button = e.target.closest("button");
        if (!button) return;
        const d = button.dataset;
        if ("flip" in d) {
          s.back = !s.back;
          paint("[data-flip]");
          return;
        }
        s.back = false;
        s.step = "step" in d ? +d.step : (s.step + Number(d.move) + 8) % 8;
        paint(d.move === "-1" ? '[data-move="-1"]' : '[data-move="1"]');
      };
    }
    attach();
  }
  return {
    picker,
    bindPicker,
    flag,
    fold,
    names,
    name,
    hero,
    view,
    bind,
    url,
    match,
    value,
    metric,
    label,
    sources,
  };
})();
