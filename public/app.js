"use strict";
const db = window.BABEL,
  $ = (s) => document.querySelector(s),
  E = db.editions;
function initialLanguage() {
  const requested = new URLSearchParams(location.search).get("lang");
  if (requested && /^(pt|en)(-|$)/i.test(requested)) return requested;
  try {
    const saved = localStorage.getItem("babel-language");
    if (saved === "pt" || saved === "en") return saved;
  } catch {
    // Browsers can disable storage for private or local files.
  }
  return navigator.language || navigator.languages?.[0] || "en";
}
let pt = /^pt(-|$)/i.test(initialLanguage());
const T = (en, br) => (pt ? br : en),
  tr = (o) => o[pt ? "pt" : "en"];
const arrow =
  '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6"><path d="m4 6 4 4 4-4"/></svg>';
const external =
  '<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45"><path d="M5 3h8v8M13 3 3 13"/></svg>';
const help =
  '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><circle cx="8" cy="8" r="6.5"/><path d="M8 7v5M8 4v1.5"/></svg>';
const query = new URLSearchParams(location.search);
const defaultSeries = Object.keys(db.series)[0];
let seriesId = Object.hasOwn(db.series, query.get("editions"))
  ? query.get("editions")
  : defaultSeries;
const collection = () => db.series[seriesId];
const texts = () => ({
  hell: [
    T("Hell", "Inferno"),
    T(
      "When do three words become “hell”?",
      "Quando três palavras viram “inferno”?",
    ),
    T(
      "Follow Gehenna, Hades and Sheol across translations of the same three passages.",
      "Acompanhe Geena, Hades e Sheol nas traduções das mesmas três passagens.",
    ),
  ],
  metanoia: [
    T("Repentance", "Arrependimento"),
    T("What does it mean to repent?", "O que significa se arrepender?"),
    T(
      "Compare John’s command with the change he expects to see in people’s lives.",
      "Compare a ordem de João com a mudança que ele espera ver na vida das pessoas.",
    ),
  ],
  pistis: [
    T("Faith", "Fé"),
    T(
      "Faith in Christ, or Christ’s faithfulness?",
      "Fé em Cristo ou fidelidade de Cristo?",
    ),
    T(
      "One small preposition changes how we hear Paul’s words.",
      "Uma pequena preposição muda a forma de entender as palavras de Paulo.",
    ),
  ],
  hamartia: [
    T("Sin", "Pecado"),
    T("One sin, or many?", "Um pecado ou muitos?"),
    T(
      "Read how John and Paul describe what is taken away and what pays wages.",
      "Veja como João e Paulo descrevem o que se tira do mundo e o que paga um salário.",
    ),
  ],
  ekklesia: [
    T("Church", "Igreja"),
    T("When is an assembly a church?", "Quando uma assembleia é uma igreja?"),
    T(
      "The same Greek noun names both a community and a crowd in uproar.",
      "O mesmo substantivo grego nomeia uma comunidade e uma multidão em tumulto.",
    ),
  ],
  god: [
    T("God", "Deus"),
    T(
      "When does God’s name become “Lord”?",
      "Quando o nome de Deus vira “Senhor”?",
    ),
    T(
      "Follow YHWH and Adonai in Psalm 110 and compare the quotation in Acts.",
      "Siga YHWH e Adonai no Salmo 110 e compare a citação em Atos.",
    ),
  ],
  christ: [
    T("Christ", "Cristo"),
    T("When does a title become a name?", "Quando um título vira nome?"),
    T(
      "Follow the anointed king of Psalm 2 into Acts, then compare how John and Paul use “Christ”.",
      "Veja como Atos retoma a figura do rei ungido do Salmo 2 e compare o uso de “Cristo” em João e Paulo.",
    ),
  ],
});
let neighbors = false;
const series = () => collection().editions;
const needsVerse = () => !!collection().verseOnly?.length;
const heatSeries = () =>
  neighbors && needsVerse()
    ? series().filter((ed) => !collection().verseOnly.includes(ed))
    : series();
const all = [
  "source",
  "VulgClementine",
  ...Object.values(db.series).flatMap((g) => g.editions),
];
const defaultPair = (topic) => [
  ...(collection().pairs?.[topic] || collection().pair),
];
const short = {
  Geneva1599: "Geneva",
  DRC: "Douay",
  KJV: "KJV",
  RV: "RV",
  WEB: "WEB",
  VulgClementine: "Vulgata",
  PorBLivre: "BLIVRE",
  PorAlmeida: "Almeida",
  PorAlmeida1911: "Alm. 1911",
  PorFigueiredo: "Figueiredo",
  PorNVA: "NVA",
};
const compact = (ed) => short[ed] || ed;
const palette = ["var(--river-1)", "var(--river-2)", "var(--river-3)", "var(--river-4)", "var(--river-5)"];
const startTopic = query.get("topic");
let concept = Object.hasOwn(texts(), startTopic) ? startTopic : "hell",
  row = concept === "hell" || concept === "metanoia" ? 1 : 0,
  cols = [...collection().columns],
  pair = defaultPair(concept),
  metric = "distances",
  wi = 2,
  spaced = false,
  reveal = false;
const rows = () => db.passages.filter((p) => p.concept === concept);
const page = () => location.hash.slice(1).split("/")[0] || "translations";
const refs = (sources) =>
  '<div class="refs">' +
  sources.map(({ url, title }) => out(url, title)).join("") +
  "</div>";
function out(url, label) {
  return (
    '<a target="_blank" rel="noopener noreferrer" href="' +
    url +
    '">' +
    label +
    " " +
    external +
    "</a>"
  );
}
const btn = (a, label, on = false) =>
  '<button data-act="' +
  a +
  '" class="' +
  (on ? "on" : "") +
  '" aria-pressed="' +
  on +
  '">' +
  label +
  "</button>";
const pick = (act, options, id, label, alt) =>
  '<label class="pick">' +
  (alt || options[id]) +
  arrow +
  '<select aria-label="' +
  label +
  '" data-act="' +
  act +
  '">' +
  Object.entries(options)
    .map(
      ([v, n]) =>
        '<option value="' +
        v +
        '" ' +
        (v === String(id) ? "selected" : "") +
        ">" +
        n +
        "</option>",
    )
    .join("") +
  "</select></label>";
const link = (a, n) =>
  '<button class="link" data-act="' + a + '">' + n + "</button>";
const section = (s) => '<section class="section">' + s + "</section>";
const sourceURL = (ed) =>
  E[ed][4] ||
  (ed === "PorAlmeida"
    ? "https://archive.org/details/PORBAP_DBS_HS"
    : ed === "PorFigueiredo"
      ? "https://archive.org/details/santabibliaconte00pere"
      : ed === "PorAlmeida1911"
        ? "https://crosswire.org/sword/modules/ModInfo.jsp?modName=PorAlmeida1911"
        : ed === "SBLGNT"
          ? "https://github.com/morphgnt/sblgnt/tree/aaed91e57c8e4a8dc9a2383e129ca5e75fe6393d"
          : ed === "WEB" || ed === "RV"
            ? "https://ebible.org/Bible/details.php?id=eng-" + ed.toLowerCase()
            : "https://github.com/scrollmapper/bible_databases/blob/59b18c5af5845728c275d5b7178ad0d024172b1f/formats/json/" +
              ed +
              ".json");
function editionLink(ed) {
  if (ed === "PorAlmeida")
    return (
      out(sourceURL(ed), "Almeida · Novo Testamento · 1681") +
      " · " +
      out(
        "https://archive.org/details/biblia_almeida_1819",
        "Almeida · Salmos · 1819",
      )
    );
  return out(sourceURL(ed), E[ed][3] + " · " + E[ed][1]);
}
function subviews(books, key) {
  const author = page() === "authors",
    reading = page() === "interpret";
  const choices = books
    ? [
        [
          author ? "books/catholic/" + key : "books",
          T("Timeline", "Cronologia"),
          !author,
        ],
        [
          author ? "authors" : "authors/" + key,
          T("Authors", "Autores"),
          author,
        ],
      ]
    : [
        ["connections", T("Map", "Mapa"), !reading],
        ["interpret", T("Interpretations", "Interpretações"), reading],
      ];
  return `<div class="section-switch">${choices.map(([path, label, on]) => `<a href="#${path}" ${on ? 'aria-current="page"' : ""}>${label}</a>`).join("")}</div>`;
}
function nav() {
  const pages = {
    translations: T("Translations", "Traduções"),
    books: T("Books", "Livros"),
    manuscripts: T("Manuscripts", "Manuscritos"),
    evidence: T("Evidence", "Evidências"),
    connections: T("Cross-references", "Referências cruzadas"),
    church: T("Church", "Igreja"),
    prayers: T("Prayers", "Orações"),
    homily: T("Homily", "Homilia"),
    sources: T("Sources", "Fontes"),
  };
  const current =
    page() === "authors"
      ? "books"
      : page() === "interpret"
        ? "connections"
        : page();
  $("header").innerHTML =
    '<div class="bar"><a href="#translations" class="brand"><img alt="" src="assets/babel.svg">Babel</a><nav>' +
    Object.entries(pages)
      .map(
        ([k, n]) =>
          '<a href="#' +
          k +
          '" class="' +
          (current === k ? "on" : "") +
          '">' +
          (k === "connections"
            ? `<span class="wide-ref">${n}</span><span class="short-ref">${T("Connections", "Conexões")}</span>`
            : n) +
          "</a>",
      )
      .join("") +
    '</nav><div class="right">' +
    btn("en", "EN", !pt) +
    "<span>/</span>" +
    btn("pt", "PT-BR", pt) +
    Theme.control(T("Dark mode", "Modo escuro")) +
    "</div></div>";
  document.documentElement.lang = T("en", "pt-BR");
  document.title = "Babel · " + (pages[current] || pages.translations);
}
const displayTerm = (p) => (pt && p.roman === "Gehenna" ? "Geena" : p.roman);
function editionSelector() {
  return (
    '<div class="series">' +
    pick(
      "series",
      Object.fromEntries(
        Object.entries(db.series).map(([id, g]) => [id, tr(g.label)]),
      ),
      seriesId,
      T("Editions", "Edições"),
    ) +
    (pt && seriesId === "en"
      ? "<span>Tradução livre acima do termo inglês</span>"
      : "") +
    "</div>"
  );
}
function diagram() {
  const mixed = rows().some((p) => p.source === "WLC");
  const opts = Object.fromEntries(series().map((e) => [e, E[e][0]]));
  return (
    '<div class="diagram' +
    (cols.length === 4 ? " four" : "") +
    '"><div class="grid heads"><div><div class="pick">' +
    T("Source terms", "Termos") +
    '</div><div class="date">' +
    (mixed ? T("Greek & Hebrew", "Grego e hebraico") : T("Greek", "Grego")) +
    "</div></div>" +
    cols
      .map(
        (ed, i) =>
          "<div>" +
          pick(
            "column" + i,
            opts,
            ed,
            T("Translation ", "Tradução ") + (i + 1),
            innerWidth < 701
              ? ed === "PorAlmeida1911"
                ? "Almeida"
                : ed === "PorBLivre"
                  ? "Bíblia Livre"
                  : compact(ed)
              : null,
          ) +
          '<div class="date">' +
          (ed === "PorAlmeida"
            ? mixed
              ? T("NT 1681<br>Ps 1819", "NT 1681<br>Sl 1819")
              : "1681"
            : E[ed][1]) +
          "</div></div>",
      )
      .join("") +
    '</div><div class="chart"></div><div class="row"><span>' +
    T(
      "Each line follows one passage. Select a word to read it in context.",
      "Cada linha acompanha uma passagem. Selecione uma palavra para ler o trecho.",
    ) +
    "</span>" +
    link("graphHelp", help + T("Reading the chart", "Como ler o gráfico")) +
    "</div></div>"
  );
}
function draw() {
  const area = $(".chart");
  if (!area) return;
  const mobile = innerWidth <= 700,
    W = mobile ? area.offsetHeight : area.offsetWidth,
    H = mobile ? area.offsetWidth : area.offsetHeight,
    ps = rows(),
    n = ps.length;
  const last = cols.length,
    positions = last === 4 ? [0, 0.28, 0.5, 0.72, 1] : [0, 0.365, 0.645, 1];
  let nodes = "",
    paths = "";
  const columns = ["source", ...cols].map((ed, c) => {
    const labels = ps.map((p) =>
      c === 0
        ? p.roman
        : concept === "god"
          ? p.terms[ed] || "—"
          : (p.terms[ed] || "—").toLowerCase(),
    );
    const groups = [...new Set(labels)];
    const ends = [];
    for (const [j, label] of groups.entries()) {
      const ids = labels
        .map((v, i) => (v === label ? i : -1))
        .filter((i) => i >= 0);
      const i = ids[0],
        x = mobile ? W * (0.08 + (0.84 * c) / last) : W * positions[c],
        count = groups.length;
      const y =
        H *
        (count === 1 ? 0.5 : count === 2 ? 0.28 + 0.44 * j : (j + 0.5) / count);
      const printed =
        c === 0
          ? displayTerm(ps[i])
          : (ps[i].terms[ed] || "—").replaceAll("|", " / ");
      const color = ids.length === 1 ? palette[i] : "var(--ink)";
      const gloss =
        pt && db.series.en.editions.includes(ed) ? db.glosses[printed] : null;
      const modern = ps[i].prints[ed]?.modern;
      const value = gloss || printed;
      const secondary =
        c === 0
          ? ps[i].lemma
          : gloss
            ? printed
            : modern
              ? T("now ", "hoje ") + modern
              : "";
      const sub = secondary ? "<small>" + secondary + "</small>" : "";
      const pos = mobile
        ? "top:" + x + "px;left:" + y + "px;"
        : (c === last ? "" : "left:" + x + "px;") + "top:" + y + "px;";
      nodes +=
        '<button data-indices="' +
        ids +
        '" data-act="node:' +
        ed +
        ":" +
        ids +
        '" class="node ' +
        (c === 0 ? "left" : c === last ? "end" : "") +
        (count >= 4 ? " narrow" : value.length > 9 ? " long" : "") +
        '" style="' +
        pos +
        "color:" +
        color +
        '">' +
        value +
        sub +
        "</button>";
      ids.forEach(
        (id, k) =>
          (ends[id] = {
            x,
            y: y + (k - (ids.length - 1) / 2) * (innerWidth < 701 ? 9 : 13),
            absent: value === "—",
          }),
      );
    }
    return ends;
  });
  area.innerHTML =
    positions
      .slice(1, -1)
      .map((x) => '<div class="barline" style="left:' + 100 * x + '%"></div>')
      .join("") + nodes;
  const elements = [...area.querySelectorAll(".node")];
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < last; c++) {
      const a = columns[c][i],
        b = columns[c + 1][i];
      if (a.absent || b.absent) continue;
      const hits = elements.filter((el) =>
        el.dataset.indices.split(",").includes(String(i)),
      );
      const x =
        a.x +
        (mobile
          ? hits[c].offsetHeight / 2
          : hits[c].offsetWidth * (c === 0 ? 1 : 0.5)) +
        3;
      const r =
        b.x -
        (mobile
          ? hits[c + 1].offsetHeight / 2
          : hits[c + 1].offsetWidth * (c === last - 1 ? 1 : 0.5)) -
        3;
      const dx = (r - x) * 0.47;
      const stroke = palette[i];
      for (let k = -6; k <= 6; k++) {
        const u = k * (W < 680 ? 0.42 : 0.85),
          f = k * (W < 680 ? 0.95 : 1.75);
        paths +=
          "<path " +
          (mobile ? 'transform="matrix(0 1 1 0 0 0)" ' : "") +
          'data-indices="' +
          i +
          '" d="M' +
          x +
          " " +
          (a.y + u) +
          " C" +
          (x + dx) +
          " " +
          (a.y + f) +
          " " +
          (r - dx) +
          " " +
          (b.y + f) +
          " " +
          r +
          " " +
          (b.y + u) +
          '" stroke="' +
          stroke +
          '" stroke-opacity="' +
          (k === 0 ? 0.95 : 0.48) +
          '" stroke-width="' +
          (W < 680 ? 0.64 : 0.91) +
          '"/>';
      }
    }
  }
  area.insertAdjacentHTML(
    "afterbegin",
    '<svg width="100%" height="100%" fill="none" aria-hidden="true">' +
      paths +
      "</svg>",
  );
}
function highlight(text, term, occurrences) {
  let index = 0;
  if (!term) return "—";
  return text.replace(
    new RegExp("(?<![\\p{L}\\p{M}])(" + term + ")(?![\\p{L}\\p{M}])", "gu"),
    (word) =>
      !occurrences || occurrences.includes(++index)
        ? "<mark>" + word + "</mark>"
        : word,
  );
}
function printedDetail(print, id) {
  if (!print?.detail) return "";
  // Detail coordinates use a reference width of 1940. Link the full unedited leaf.
  const [x, y, w, h] = print.detail;
  const label = T("Open the 1681 page", "Abrir a página de 1681");
  return (
    '<a class="detail" aria-label="' +
    label +
    '" target="_blank" rel="noopener noreferrer" href="' +
    print.url +
    '" style="aspect-ratio:' +
    w +
    "/" +
    h +
    '"><img alt="" src="assets/almeida-1681-' +
    id.toLowerCase().replace(".", "-") +
    '.jpg" style="width:' +
    194000 / w +
    "%;left:" +
    (-100 * x) / w +
    "%;top:" +
    (-100 * y) / h +
    '%"></a>'
  );
}
function locator(p, ed) {
  const alternate = p.references?.[ed];
  if (alternate)
    return (
      " · " +
      (p.source === "WLC" ? T("Ps ", "Sl ") : T("Jn ", "Jo ")) +
      alternate
    );
  return p.id === "Ro6.23" && ed === "Wycliffe" ? " · Rom 6:22b" : "";
}
function compare() {
  const ps = rows(),
    p = ps[row],
    a = db.analysis[p.id];
  const editions = Object.fromEntries(
    all
      .filter((ed) => p.verses[ed])
      .map((ed) => [ed, E[ed === "source" ? p.source : ed][0]]),
  );
  function version(id, i) {
    const ed = id === "source" ? p.source : id;
    const print = p.prints[ed];
    const date = print?.year || E[ed][1],
      special = locator(p, ed);
    return (
      '<article class="version"><div class="row">' +
      pick("version" + i, editions, id, T("Edition ", "Edição ") + (i + 1)) +
      '<span class="date">' +
      date +
      special +
      "</span>" +
      (print
        ? out(print.url, T("Scan", "Fac-símile"))
        : link("edition:" + ed, T("Source", "Fonte") + " " + external)) +
      '</div><p class="verse" lang="' +
      E[ed][2] +
      '" dir="auto">' +
      highlight(p.verses[id], p.terms[id], p.occurrences?.[id]) +
      "</p>" +
      printedDetail(print, p.id) +
      (pt && db.series.en.editions.includes(ed)
        ? '<p class="small">Tradução livre de “' +
          p.terms[id] +
          "” · " +
          db.glosses[p.terms[id]] +
          "</p>"
        : "") +
      (print?.note ? '<p class="small">' + tr(print.note) + "</p>" : "") +
      "</article>"
    );
  }
  const options = Object.fromEntries(ps.map((v, i) => [i, tr(v.ref)]));
  const candidates = pair
    .filter((k) => a.candidates[k])
    .map(
      (ed) =>
        "<p><b>" +
        E[ed][0] +
        "</b> · " +
        a.candidates[ed]
          .map((v) => v.word + " (" + v.cos.toFixed(2) + ")")
          .join(", ") +
        "</p>",
    )
    .join("");
  const links = ["NIV", "NRSVUE"]
    .map((k) =>
      out(
        "https://www.biblegateway.com/passage/?search=" +
          encodeURIComponent(p.ref.en) +
          "&version=" +
          k,
        k,
      ),
    )
    .join(" &nbsp; ");
  return (
    '<div class="row"><h2>' +
    T("Compare passages", "Comparar passagens") +
    '</h2><div class="controls">' +
    pick("row", options, row, T("Passage", "Passagem")) +
    link("swap", "⇄ " + T("Swap", "Inverter")) +
    '</div></div><div class="parallel">' +
    link(
      "parallel",
      (p.source === "WLC" ? T("Hebrew", "Hebraico") : T("Greek", "Grego")) +
        " <bdi>" +
        p.terms.source +
        "</bdi> · " +
        T("Latin", "Latim") +
        " " +
        p.terms.VulgClementine.replaceAll("|", " / ") +
        " " +
        arrow,
    ) +
    "</div>" +
    (concept === "god"
      ? '<p class="small focus-note">' +
        {
          "Ps110.1": T(
            "The first term identifies the speaker. “My lord” is the person addressed.",
            "O primeiro termo identifica quem fala. “Meu senhor” é a pessoa a quem ele se dirige.",
          ),
          "Ps110.5": T(
            "The Hebrew spells out Adonai here. Compare YHWH in verse 1.",
            "O texto hebraico traz Adonai. Compare com YHWH no versículo 1.",
          ),
          "Ac2.34": T(
            "The first “Lord” is the speaker in the quotation from Psalm 110.",
            "O primeiro “Senhor” é quem fala na citação do Salmo 110.",
          ),
          "Ps82.1": T(
            "Follow the first Elohim, the one judging. The same Hebrew word reappears later in the verse.",
            "Siga o primeiro Elohim, aquele que julga. A mesma palavra hebraica reaparece no versículo.",
          ),
          "Jn1.1": T(
            "The highlight follows the first occurrence of theos, in the phrase “with God”.",
            "O destaque acompanha a primeira ocorrência de theos, na expressão “com Deus”.",
          ),
        }[p.id] +
        "</p>"
      : "") +
    '<div class="compare">' +
    pair.map(version).join("") +
    "</div>" +
    "<details><summary>" +
    T("Check the alignment", "Conferir o alinhamento") +
    '</summary><div class="stack"><div>' +
    editionLink(p.source) +
    " · " +
    out(
      "https://biblehub.com/" +
        (p.source === "WLC" ? "hebrew" : "greek") +
        "/" +
        Number(p.strong.slice(1)) +
        ".htm",
      p.strong + " " + p.lemma,
    ) +
    '<p class="verse" dir="auto">' +
    highlight(p.verses.source, p.terms.source, p.occurrences?.source) +
    "</p></div><div>" +
    T("Compare modern editions", "Consultar edições modernas") +
    " &nbsp; " +
    links +
    '</div><div class="callout"><h3>' +
    T("What the model guessed", "Sugestões do modelo") +
    "</h3><p>" +
    T(
      "The highlights follow the editorial alignment. Below are the top three E5 suggestions with cosine similarities. A high score can still pick the wrong word.",
      "Os destaques seguem o alinhamento editorial. Veja as três sugestões do E5 com a similaridade de cosseno. Mesmo um valor alto pode indicar a palavra errada.",
    ) +
    "</p>" +
    candidates +
    "</div></div></details>"
  );
}
function heatmap() {
  const editions = heatSeries();
  const control = metric === "control",
    ps = rows();
  const head = editions
    .slice(1)
    .map(
      (ed, i) =>
        "<th>" + compact(editions[i]) + " →<br>" + compact(ed) + "</th>",
    )
    .join("");
  return (
    '<div class="row"><h2>' +
    T("Contextual drift", "Mudanças de contexto") +
    '</h2><div class="group">' +
    btn("target", T("Selected words", "Termos em contexto"), !control) +
    btn("control", T("Words hidden", "Termos ocultos"), control) +
    '</div></div><p class="lead">' +
    T(
      "Darker cells show a larger change in the model’s representation. Select a cell to compare its verses.",
      "Células mais escuras indicam maior diferença na representação do modelo. Selecione uma célula para comparar os versículos.",
    ) +
    "</p>" +
    (needsVerse() && series().length - collection().verseOnly.length >= 2
      ? '<p class="small">' +
        (neighbors
          ? T(
              "Only editions with adjacent verses. ",
              "Apenas edições com versículos vizinhos. ",
            )
          : T(
              "The same verse in every edition. ",
              "O mesmo versículo em cada edição. ",
            )) +
        link(
          "neighbors",
          neighbors
            ? T("Show all editions", "Voltar à série histórica")
            : T("Include adjacent verses", "Incluir versículos vizinhos"),
        ) +
        "</p>"
      : "") +
    '<div class="scroll"><table><thead><tr><th></th>' +
    head +
    "</tr></thead><tbody>" +
    ps
      .map(
        (p, j) =>
          "<tr><th>" +
          tr(p.ref) +
          "</th>" +
          editions
            .slice(1)
            .map((ed, i) => {
              const a = db.analysis[p.id];
              const d = (needsVerse() && !neighbors ? a.verse : a)[metric][
                editions[i]
              ]?.[ed];
              if (d == null) return "<td>—</td>";
              const amount = Math.min(1, d / 0.25);
              return (
                '<td style="background:color-mix(in srgb,var(--blue) ' +
                (5 + 92 * amount) +
                "%,var(--paper));color:" +
                (amount > 0.765 ? "var(--heat-high)" : amount > 0.59 ? "#000" : "var(--heat-low)") +
                '"><button data-act="heat:' +
                j +
                ":" +
                i +
                '" aria-label="' +
                tr(p.ref) +
                " " +
                editions[i] +
                " → " +
                ed +
                " " +
                d +
                '">' +
                d.toFixed(3).replace(".", T(".", ",")) +
                "</button></td>"
              );
            })
            .join("") +
          "</tr>",
      )
      .join("") +
    '</tbody></table></div><p class="small">' +
    T(
      "Cosine distance · shading saturates at 0.250 · — means unavailable. Spelling and syntax also affect these scores.",
      "Distância de cosseno · a cor satura em 0,250 · — indica ausência de dados. Ortografia e sintaxe também afetam os valores.",
    ) +
    "</p><br>" +
    link("modelHelp", help + T("How the model works", "Como funciona o modelo"))
  );
}
function researchNotes() {
  const lex = db.lexicon[concept],
    audit = db.audit[concept][seriesId],
    positive = audit.positive;
  const counts = series()
    .map((ed) => {
      const ps = rows().filter((p) => p.terms[ed]);
      return (
        "<td>" +
        ps.filter((p) =>
          p.terms[ed].split("|").some((term) => positive.includes(term)),
        ).length +
        "/" +
        ps.length +
        "</td>"
      );
    })
    .join("");
  return (
    "<h2>" +
    T("Reading the evidence", "Leitura das evidências") +
    '</h2><p class="lead">' +
    tr(lex) +
    "</p>" +
    (pt
      ? "<details><summary>Uso da palavra em inglês</summary><p>" +
        tr(lex.usage) +
        "</p></details>"
      : "<p>" + tr(lex.usage) + "</p>") +
    '<div class="callout"><h3>' +
    T("An interpretation to test", "Uma interpretação a testar") +
    "</h3><p>" +
    tr(audit) +
    "</p><details><summary>" +
    audit.axis[pt ? 1 : 0] +
    '</summary><div class="scroll"><table><thead><tr>' +
    series()
      .map((ed) => "<th>" + compact(ed) + "</th>")
      .join("") +
    "</tr></thead><tbody><tr>" +
    counts +
    '</tr></tbody></table></div><p class="small">' +
    T(
      "AI-assisted coding, pending scholarly review. Passages with these expressions / available passages",
      "Classificação com auxílio de IA, pendente de revisão acadêmica. Passagens com estas expressões / passagens disponíveis",
    ) +
    " · " +
    positive.join(", ") +
    "</p></details></div>" +
    refs(lex.sources)
  );
}
function sourceUsage() {
  const item = db.usage[concept];
  if (!item) return "";
  return (
    '<details class="usage"' +
    (query.get("usage") === "el" && concept === startTopic ? " open" : "") +
    "><summary>" +
    tr(item.title) +
    '</summary><div class="examples">' +
    item.examples
      .map(
        (x) =>
          "<article>" +
          out(
            x.url || sourceURL(x.language === "he" ? "WLC" : "SBLGNT"),
            tr(x.ref),
          ) +
          '<p class="verse" dir="auto" lang="' +
          (x.language || "grc") +
          '">' +
          highlight(x.quote, x.term) +
          "</p><p>" +
          tr(x) +
          "</p></article>",
      )
      .join("") +
    "</div><p>" +
    tr(item) +
    "</p>" +
    (item.sources ? refs(item.sources) : "") +
    "</details>"
  );
}
function translations() {
  const d = texts(),
    [, title, lead] = d[concept];
  return (
    '<div class="tabs concepts">' +
    Object.keys(d)
      .map((k) => btn("concept:" + k, d[k][0], k === concept))
      .join("") +
    "</div><h1>" +
    title +
    '</h1><p class="lead">' +
    lead +
    "</p>" +
    sourceUsage() +
    (concept === "god"
      ? '<a href="#manuscripts/psalm-110" class="explore-link">' +
        T(
          "Compare Hebrew and Greek manuscripts",
          "Comparar manuscritos em hebraico e grego",
        ) +
        " →</a>"
      : "") +
    (concept === "christ"
      ? '<a href="#evidence" class="explore-link">' +
        T(
          "What evidence survives for Jesus?",
          "Que evidências temos da existência de Jesus?",
        ) +
        " →</a>"
      : "") +
    editionSelector() +
    diagram() +
    '<div id="compare">' +
    compare() +
    '</div><div id="heat" class="section">' +
    heatmap() +
    "</div>" +
    section(researchNotes())
  );
}

const scanURL =
  "https://commons.wikimedia.org/wiki/File:Shorter_ending_of_Mark_16_from_Codex_Sinaiticus.png";
const cbgm = "https://www.uni-muenster.de/INTF/Genealogical_method.html";
let layer = "gloss";
let position = 52;
let focusVerse = "8";
const readingOptions = () => ({
  gloss: T("English", "Português"),
  grc: T("Greek", "Grego"),
  la: T("Latin", "Latim"),
});
const readingLanguage = () => (layer === "gloss" ? T("en", "pt") : layer);

function pageViewer() {
  const scan = db.folios[db.witnesses[wi].id];
  const { image, width, height, regions, crop, book, chapter } = scan;
  const placement = crop
    ? "position:absolute;left:" +
      (-100 * crop[0]) / width +
      "%;top:" +
      (-100 * crop[1]) / height +
      "%;width:" +
      (100 * crop[4]) / width +
      "%;"
    : "";
  const labels = readingOptions();
  const lang = readingLanguage();
  const focus = regions.find((r) => r.verse === focusVerse);
  const verseNames = Object.fromEntries(
    regions.map(({ verse }) => [verse, tr(book) + " " + chapter + ":" + verse]),
  );
  const overlays = regions
    .map(({ box: [x, y, w, h], verse, ...text }) => {
      const rect =
        "left:" +
        (100 * x) / width +
        "%;top:" +
        (100 * y) / height +
        "%;width:" +
        (100 * w) / width +
        "%;height:" +
        (100 * h) / height +
        "%";
      return (
        '<div class="scan-text" style="' +
        rect +
        '"><span><sup>' +
        verse +
        "</sup>" +
        text[lang] +
        "</span></div>"
      );
    })
    .join("");
  const note = {
    gloss: T(
      "A modern translation by Babel. The wording is an interpretation of the Greek.",
      "Tradução moderna do Babel. O texto apresenta uma interpretação do grego.",
    ),
    grc: T(
      "Greek with editorial word spacing and punctuation. The scribe’s line breaks are not reproduced.",
      "Grego com espaços e pontuação editoriais. As quebras de linha do copista não foram reproduzidas.",
    ),
    la: T(
      "Clementine Vulgate, 1946 edition. A separate Latin tradition, with no established direct link to this copy.",
      "Vulgata Clementina, edição de 1946. Uma tradição latina independente, sem vínculo direto comprovado com esta cópia.",
    ),
  };
  return (
    '<div class="facsimile">' +
    '<div class="folio-column">' +
    '<div class="folio ' +
    (crop ? "detail-folio" : "") +
    '" style="aspect-ratio:' +
    width +
    "/" +
    height +
    ";--split:" +
    position +
    '%">' +
    '<div class="page-base"><img draggable="false" style="' +
    placement +
    '" src="' +
    image +
    '" alt="' +
    T("Codex Sinaiticus", "Códice Sinaítico") +
    ", " +
    verseNames[focusVerse] +
    '"></div>' +
    '<div class="overlay" aria-hidden="true" lang="' +
    lang +
    '">' +
    overlays +
    "</div>" +
    '<input type="range" min="0" max="100" step="1" value="' +
    position +
    '" aria-label="' +
    T(
      "Reveal the reading over the manuscript",
      "Revelar a leitura sobre o manuscrito",
    ) +
    '" aria-describedby="scan-tip">' +
    '<div class="split-rule" aria-hidden="true"><span><svg width="26" height="22" viewBox="0 0 26 22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l-6 6 6 6m8-12 6 6-6 6"/></svg></span></div>' +
    "</div>" +
    '<div class="folio-actions">' +
    link("original", T("Manuscript", "Manuscrito")) +
    link("half", T("Split view", "Comparar")) +
    link("reading", T("Full layer", "Camada inteira")) +
    "</div>" +
    "</div>" +
    '<div class="folio-info">' +
    "<h2>" +
    T("Codex Sinaiticus", "Códice Sinaítico") +
    "</h2>" +
    '<p class="small">' +
    T(
      "4th century · British Library, folio ",
      "Século IV · British Library, fólio ",
    ) +
    scan.folio +
    "</p>" +
    '<p id="scan-tip">' +
    T(
      "Drag the divider left to see the manuscript or right to reveal the reading.",
      "Arraste a linha para a esquerda para ver o manuscrito ou para a direita para revelar a leitura.",
    ) +
    "</p>" +
    '<div class="group">' +
    Object.entries(labels)
      .map(([id, name]) => btn("layer:" + id, name, layer === id))
      .join("") +
    "</div>" +
    '<p class="small">' +
    note[layer] +
    "</p>" +
    '<div class="reading-focus">' +
    (crop
      ? "<strong>" + verseNames[focusVerse] + "</strong>"
      : pick(
          "focusVerse",
          verseNames,
          focusVerse,
          T("Read a passage", "Ler uma passagem"),
        )) +
    '<p class="verse" lang="' +
    lang +
    '">' +
    focus[lang] +
    "</p></div>" +
    '<p class="small">' +
    tr(scan.caption) +
    "</p>" +
    '<div class="folio-links">' +
    out(image, T("Open scan", "Abrir imagem")) +
    out(scan.source, T("Image source", "Fonte da imagem")) +
    "</div>" +
    "</div>" +
    "</div>" +
    '<details class="folio-sources"><summary>' +
    T(
      "Transcription and translation sources",
      "Fontes da transcrição e da tradução",
    ) +
    "</summary>" +
    "<p>" +
    T(
      "The layers follow verse regions, not individual letters. Verse numbers and ellipses are editorial.",
      "As camadas seguem a área de cada versículo. Os números e as reticências são editoriais.",
    ) +
    "</p>" +
    refs(scan.sources) +
    "<br>" +
    editionLink("VulgClementine") +
    "</details>"
  );
}

function setSplit(value) {
  const viewer = $(".folio");
  if (!viewer) return;
  position = Math.max(0, Math.min(100, Math.round(value)));
  const input = viewer.querySelector("input");
  input.value = position;
  input.setAttribute(
    "aria-valuetext",
    position +
      "% " +
      readingOptions()[layer] +
      ", " +
      (100 - position) +
      "% " +
      T("manuscript", "manuscrito"),
  );
  viewer.style.setProperty("--split", position + "%");
}

function bindViewer() {
  const viewer = $(".folio");
  if (!viewer) return;
  const input = viewer.querySelector("input");
  setSplit(position);
  input.oninput = () => setSplit(input.valueAsNumber);
  // A native range gives keyboard and screen-reader access. Map the pointer
  // to the full image width so a drag can reveal either edge completely.
  function move(e) {
    const rect = viewer.getBoundingClientRect();
    setSplit((100 * (e.clientX - rect.left)) / rect.width);
  }
  input.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    e.preventDefault();
    input.focus({ preventScroll: true });
    input.setPointerCapture(e.pointerId);
    move(e);
  };
  input.onpointermove = (e) => {
    if (input.hasPointerCapture(e.pointerId)) move(e);
  };
  input.onpointerup = (e) => {
    if (input.hasPointerCapture(e.pointerId)) {
      move(e);
      input.releasePointerCapture(e.pointerId);
    }
  };
}

function manuscripts() {
  const paired = location.hash === "#manuscripts/psalm-110";
  const tabs =
    '<div class="tabs">' +
    db.witnesses
      .map((x, i) => btn("w:" + i, tr(x.ref), !paired && i === wi))
      .join("") +
    btn("psalm", T("Psalm 110", "Salmo 110"), paired) +
    "</div>";
  if (paired) return tabs + psalmComparison();
  const w = db.witnesses[wi];
  const difference = (s, other) =>
    s
      .split(" ")
      .map((word) =>
        other.split(" ").includes(word) ? word : "<mark>" + word + "</mark>",
      )
      .join(" ");
  const comparison = ["early", "late"]
    .map(
      (k) =>
        '<div class="version"><strong>' +
        tr(w[k + "Name"]) +
        "</strong> · " +
        tr(w[k + "Date"]) +
        '<p class="verse" lang="grc">' +
        difference(w[k], w[k === "early" ? "late" : "early"]) +
        "</p><p>" +
        tr(w[k + "Gloss"]) +
        "</p></div>",
    )
    .join("");
  const hasScan = !!db.folios[w.id];
  return (
    tabs +
    "<h1>" +
    tr(w.ref) +
    "</h1>" +
    (hasScan
      ? pageViewer() + "<h2>" + T("Read the Greek", "Leia o grego") + "</h2>"
      : "") +
    '<p class="lead">' +
    (hasScan
      ? T(
          "Try reading this excerpt without word breaks, then compare it with the 1550 printed text.",
          "Leia o trecho sem espaços entre as palavras e compare com o texto impresso de 1550.",
        )
      : T(
          "Try reading a fourth-century copy before seeing a translation. No autograph of this passage survives.",
          "Experimente ler uma cópia do século IV antes de ver uma tradução. O autógrafo da passagem não sobreviveu.",
        )) +
    '</p><div class="reader"><p class="serif" lang="grc">' +
    (spaced ? w.early.toUpperCase().replaceAll("Σ", "Ϲ") : w.continuous) +
    '</p><div class="group">' +
    btn("continuous", T("Continuous script", "Escrita contínua"), !spaced) +
    btn("spaces", T("Word spacing", "Separar palavras"), spaced) +
    '</div></div><p class="small">' +
    T("Reconstruction · ", "Reconstrução · ") +
    tr(w.normalization) +
    "</p>" +
    '<section><button class="primary" data-act="reveal">' +
    (reveal
      ? T("Hide comparison", "Ocultar comparação")
      : T("Reveal readings and glosses", "Revelar leituras e traduções")) +
    "</button></section>" +
    (reveal
      ? '<section id="reveal"><h2>' +
        tr(w.title) +
        '</h2><div class="compare">' +
        comparison +
        '</div><div class="callout"><p>' +
        tr(w.note) +
        '</p></div><p class="small">' +
        T(
          "Babel’s modern glosses are interpretive. The highlights mark words absent from the other excerpt. Both Greek readings use normalized spelling.",
          "As traduções modernas do Babel são interpretativas. Os destaques marcam palavras ausentes do outro trecho. As duas leituras gregas têm grafia normalizada.",
        ) +
        "</p>" +
        refs(w.sources) +
        "</section>"
      : "")
  );
}
function origins() {
  return (
    '<div class="block"><h1>' +
    T("How the Bible took shape", "Como a Bíblia tomou forma") +
    '</h1><p class="lead">' +
    T(
      "A manuscript can preserve a reading older than the copy itself. The dates below mark different events, from composition to publication.",
      "Um manuscrito pode preservar uma leitura mais antiga que a própria cópia. As datas indicam eventos diversos, da composição à publicação.",
    ) +
    "</p></div><section>" +
    db.history
      .map(
        (x) =>
          '<article class="entry"><span>' +
          tr(x.date) +
          "</span><div><h3>" +
          tr(x.title) +
          "</h3><p>" +
          tr(x.text) +
          "</p><details><summary>" +
          T("Sources", "Fontes") +
          "</summary>" +
          refs(x.sources) +
          "</details></div></article>",
      )
      .join("") +
    "</section>"
  );
}
const methodLinks = [
  { title: "University of Münster · Genealogical method", url: cbgm },
  {
    title: "Multilingual E5 · training and evaluation",
    url: "https://arxiv.org/abs/2402.05672",
  },
  {
    title: "Xenova · multilingual-e5-small ONNX",
    url: "https://huggingface.co/Xenova/multilingual-e5-small/tree/761b726dd34fb83930e26aab4e9ac3899aa1fa78",
  },
  { title: "SBLGNT · CC BY 4.0", url: "https://sblgnt.com/license/" },
  {
    title: "Bíblia Livre · CC BY 3.0 Brasil",
    url: "https://github.com/blivre/BibliaLivre/blob/master/LICENCA.md",
  },
  {
    title: "Bíblia NVA · CC BY-SA 4.0",
    url: "https://crosswire.org/sword/modules/ModInfo.jsp?modName=PorNVA",
  },
  { title: "PorAlmeida1911 · GPL", url: sourceURL("PorAlmeida1911") },
  { title: "Codex Sinaiticus · Mark", url: scanURL },
];
function modelHelp() {
  return (
    "<p>" +
    T(
      "E5 ranks possible translations by comparing word vectors after subtracting the average for each verse. Its first choice matched a word in the editorial phrase in ",
      "O E5 compara vetores de palavras após subtrair a média de cada versículo. No conjunto de todas as traduções, a primeira sugestão fez parte da expressão editorial em ",
    ) +
    db.test.hits +
    T(" of ", " de ") +
    db.test.total +
    T(
      " cases. This small, selected sample has no independent gold standard.",
      " casos. Esta amostra selecionada é pequena e não tem validação independente.",
    ) +
    "</p><p>" +
    T(
      "The heatmap uses the editorial phrases. It measures 1 − cosine similarity between E5 vectors for those phrases in context, with adjacent verses where available in English. Portuguese uses a single verse across five editions, with an option to include adjacent verses in the three recent editions. In the control, each phrase is replaced with X and the first X is measured. A large control value suggests that other wording matters.",
      "A série inglesa inclui os versículos vizinhos disponíveis. A série portuguesa compara o versículo selecionado e permite incluir os vizinhos nas três edições mais recentes. O mapa calcula 1 − similaridade de cosseno entre os vetores E5 das expressões destacadas. No controle, cada expressão é substituída por X e mede-se o primeiro X. Um valor alto sugere influência das demais palavras.",
    ) +
    "</p><p>" +
    T(
      "These numbers cannot date a shift in belief. Modern training data, spelling, and different source texts can all move the score.",
      "Os valores não permitem datar mudanças de crença. Dados modernos de treinamento, grafia e textos de base diferentes podem alterar o resultado.",
    ) +
    "</p>" +
    refs(methodLinks.slice(1, 3))
  );
}
function sources() {
  return (
    '<div class="block"><h1>' +
    T("Sources and methods", "Fontes e métodos") +
    '</h1><p class="lead">' +
    T(
      "A later copy can preserve an older reading. Dating a manuscript gives us evidence about that copy, but does not tell us who copied whom.",
      "Uma cópia posterior pode preservar uma leitura mais antiga. Datar um manuscrito fornece informações sobre aquela cópia, sem dizer quem copiou quem.",
    ) +
    "</p>" +
    '<p><a href="#origins">' + T("Archive · How the Bible took shape","Arquivo · Formação da Bíblia") + '</a></p>' +
    refs(methodLinks.slice(0, 1)) +
    '<p class="lead">' +
    T(
      "Have a different reading or a manuscript to suggest?",
      "Quer propor outra leitura ou sugerir um manuscrito?",
    ) +
    " " +
    out(
      "https://github.com/Tokens4Humanity/babel",
      T("Contribute to Babel", "Contribua com o Babel"),
    ) +
    "</p>" +
    "</div>" +
    section(
      "<h2>" +
        T("Texts and editions", "Textos e edições") +
        '</h2><p class="lead">' +
        T(
          "The King James translation appeared in 1611. The text here follows 1769 spelling. The Portuguese series uses Almeida’s 1681 New Testament, Psalms from 1819, the 1911 reprint and Figueiredo’s 1828 printing from the Latin Vulgate. The dates for Bíblia Livre and NVA identify the digital modules.",
          "O explorador usa transcrições de edições específicas. Os trechos de Almeida vêm do Novo Testamento de 1681, dos Salmos impressos em 1819 e da reimpressão de 1911. A edição de Figueiredo de 1828 segue a Vulgata latina. Para a Bíblia Livre e a NVA, as datas indicam as versões digitais. A Bíblia King James aqui segue a grafia de 1769. A primeira edição saiu em 1611.",
        ) +
        '</p><div class="refs">' +
        Object.keys(E).map(editionLink).join("") +
        "</div>" +
        refs(methodLinks.slice(3)),
    ) +
    section(
      "<h2>" +
        T("Model checks", "Verificação do modelo") +
        "</h2><br>" +
        modelHelp(),
    ) +
    section(
      "<h2>" +
        T("Evidence by topic", "Evidências por tema") +
        "</h2>" +
        [
          ...Object.entries(db.lexicon).map(([k, v]) => [texts()[k][0], v]),
          ...db.witnesses.map((v) => [tr(v.ref), v]),
          ...Object.values(db.evidence).map((v) => [tr(v.title), v]),
          ...db.history.map((v) => [tr(v.title), v]),
        ]
          .map(
            ([n, v]) =>
              "<details><summary>" +
              n +
              "</summary>" +
              refs(v.sources) +
              "</details>",
          )
          .join("") +
        out(
          "https://github.com/Tokens4Humanity/babel/blob/main/manuscripts.md",
          T(
            "Manuscripts and research files",
            "Manuscritos e arquivos de pesquisa",
          ),
        ),
    )
  );
}
function modal(title, content) {
  const d = $("dialog");
  d.innerHTML =
    '<div class="row"><h3>' +
    title +
    '</h3><button data-act="close" aria-label="' +
    T("Close", "Fechar") +
    '">×</button></div>' +
    content;
  d.showModal();
}
function render() {
  MassAudio.stop();
  const authorState = $(".author-list")
    ? { query: $("#find-author").value, y: $(".author-list").scrollTop }
    : null;
  const prior = $(".book-scroll");
  const scroll = prior?.scrollTop;
  nav();
  $("#created").textContent = T("Created by", "Criado por");
  $("main").innerHTML = (
    {
      translations,
      manuscripts,
      books,
      connections: ConnectionMap.pageHTML,
      authors: Authorship.html,
      interpret: Interpret.html,
      prayers: Church.prayers,
      church: Church.html,
      homily: Liturgy.html,
      evidence,
      origins,
      sources,
    }[page()] || translations
  )();
  draw();
  bindViewer();
  ConnectionMap.init();
  if (page() === "interpret") Interpret.bind();
  if (page() === "church") Church.bind();
  if (page() === "homily") Liturgy.bind();
  if (page() === "authors") Authorship.bind(authorState);
  if (page() === "books") {
    const next = $(".book-scroll");
    if (
      prior?.dataset.collection === next.dataset.collection &&
      !prior.querySelector("a[hidden]")
    )
      next.scrollTop = scroll;
    locateBook();
  }
}
function refreshPair(scroll = false) {
  const el = $("#compare");
  const fallback = defaultPair(concept);
  pair = pair.map((ed) => (rows()[row].verses[ed] ? ed : fallback[0]));
  if (pair[0] === pair[1]) pair[1] = fallback.find((ed) => ed !== pair[0]);
  el.innerHTML = compare();
  if (scroll) el.scrollIntoView({ block: "center" });
}
function change(a, value) {
  if (a === "theme") return Theme.toggle();
  const [key, b, c] = a.split(":");
  if (key === "sortBooks") {
    const query = $("#find-book").value;
    byDate = b === "date";
    render();
    if (query) {
      $("#find-book").value = query;
      filterBooks(query);
    }
    document
      .querySelector('[data-act="' + a + '"]')
      .focus({ preventScroll: true });
    return;
  }
  if (key === "backIndex")
    return $(".shelf").scrollIntoView({ block: "start" });
  if (key === "openingSeries") {
    change("series", value);
    $(".opening-choice select").focus({ preventScroll: true });
    return;
  }
  if (key === "close") return $("dialog").close();
  if (key === "graphHelp")
    return modal(
      T("Following a passage", "Acompanhar uma passagem"),
      "<p>" +
        T(
          "Each color follows one verse. Lines meet when the editions use the same expression. The God chart preserves case to distinguish LORD from Lord. Other charts ignore case. Lines represent comparisons, not descent. Use the menus to change the columns.",
          "Cada cor acompanha um versículo. Linhas se encontram quando as edições usam a mesma expressão. O gráfico de Deus distingue SENHOR de Senhor. Os demais ignoram a diferença entre maiúsculas e minúsculas. As linhas mostram comparações, sem indicar descendência. Use os menus para mudar as colunas.",
        ) +
        "</p><p>" +
        T(
          "Source labels are transliterations of Greek and Hebrew lemmas. In the Portuguese series, Almeida uses the 1681 New Testament and the 1819 Psalms. Figueiredo follows the Latin Vulgate. The manuscript dates and the modern source editions belong to different histories. A dash means the file lacks a usable verse.",
          "Os rótulos iniciais identificam os lemas gregos e hebraicos. Nas edições inglesas, a tradução livre em português ajuda na leitura. As linhas seguem o texto inglês, que aparece logo abaixo. Na série portuguesa, a primeira coluna de Almeida usa o Novo Testamento de 1681. Os salmos vêm da edição de 1819. Figueiredo traduziu a Vulgata latina. A edição de 1828 é uma impressão de Londres. As datas da Bíblia Livre e da NVA identificam suas versões digitais. As datas dos manuscritos e as edições modernas pertencem a histórias diferentes. O traço indica que o arquivo não traz um versículo utilizável.",
        ) +
        "</p>",
    );
  if (key === "modelHelp")
    return modal(T("Reading model scores", "Como ler os valores"), modelHelp());
  if (key === "edition")
    return modal(
      E[b][0],
      editionLink(b) +
        "<br><br><p>" +
        T(
          "See the edition notes, extraction rules and known gaps in the source register.",
          "Consulte as notas de edição, as regras de extração e as lacunas no registro de fontes.",
        ) +
        "</p><br>" +
        out(
          "https://github.com/Tokens4Humanity/babel/blob/main/manuscripts.md",
          T("Source register", "Registro de fontes"),
        ),
    );
  if (key === "en" || key === "pt") {
    pt = key === "pt";
    try {
      localStorage.setItem("babel-language", key);
    } catch {
      // The switch still applies for this visit.
    }
    const url = new URL(location.href);
    if (url.searchParams.has("lang") && url.protocol !== "file:") {
      url.searchParams.set("lang", key);
      history.replaceState(history.state, "", url);
    }
  }
  if (key === "parallel") {
    const p = rows()[row];
    return modal(
      tr(p.ref),
      ["source", "VulgClementine"]
        .map((k) => {
          const ed = k === "source" ? p.source : k;
          return (
            '<div class="reference">' +
            editionLink(ed) +
            locator(p, ed) +
            '<p class="verse" dir="auto" lang="' +
            E[ed][2] +
            '">' +
            highlight(p.verses[k], p.terms[k], p.occurrences?.[k]) +
            "</p></div>"
          );
        })
        .join("") +
        "<p>" +
        T(
          "These are comparison texts. The Latin is the Clementine Vulgate. The sequence of translations does not establish which text each translator used.",
          "São textos de referência. O latim é o da Vulgata Clementina. A ordem das traduções não indica qual texto cada tradutor consultou.",
        ) +
        "</p>",
    );
  }
  if (key === "series") {
    if (!Object.hasOwn(db.series, value)) return;
    seriesId = value;
    neighbors = false;
    cols = [...collection().columns];
    pair = defaultPair(concept);
  }
  if (key === "concept" || key === "series") {
    if (location.protocol !== "file:") {
      const url = new URL(location.href);
      if (seriesId !== defaultSeries)
        url.searchParams.set("editions", seriesId);
      else url.searchParams.delete("editions");
      if (page() === "translations")
        url.searchParams.set("topic", key === "concept" ? b : concept);
      history.replaceState(history.state, "", url);
    }
  }
  if (key === "concept") {
    concept = b;
    row = b === "hell" || b === "metanoia" ? 1 : 0;
    pair = defaultPair(b);
  }
  if (key.startsWith("column")) {
    const i = +key.slice(-1),
      other = cols.indexOf(value);
    if (other >= 0) cols[other] = cols[i];
    cols[i] = value;
    $(".diagram").outerHTML = diagram();
    draw();
    return;
  }
  if (key === "swap") {
    pair.reverse();
    return refreshPair();
  }
  if (key === "row") {
    row = +value;
    return refreshPair();
  }
  if (key.startsWith("version")) {
    const i = +key.slice(-1);
    if (value === pair[1 - i]) pair.reverse();
    else pair[i] = value;
    return refreshPair();
  }
  if (key === "node") {
    const ids = c.split(",").map(Number);
    if (ids.length > 1)
      return modal(
        T("Choose a passage", "Escolha uma passagem"),
        '<div class="stack">' +
          ids
            .map((i) =>
              link(
                "node:" + b + ":" + i,
                tr(rows()[i].ref) + " · " + displayTerm(rows()[i]),
              ),
            )
            .join("") +
          "</div>",
      );
    $("dialog").close();
    row = ids[0];
    if (!rows()[row].terms[b])
      return modal(
        E[b][0],
        T(
          "This file has no usable text here. The gap says nothing about the original wording.",
          "Não há texto utilizável nesta passagem do arquivo. A lacuna não permite inferir o texto original.",
        ),
      );
    pair = [b, collection().pair.find((id) => id !== b)];
    return refreshPair(true);
  }
  if (key === "heat") {
    row = +b;
    pair = heatSeries().slice(+c, +c + 2);
    return refreshPair(true);
  }
  if (key === "neighbors") {
    neighbors = !neighbors;
    $("#heat").innerHTML = heatmap();
    return;
  }
  if (key === "target" || key === "control") {
    metric = key === "target" ? "distances" : "control";
    $("#heat").innerHTML = heatmap();
    return;
  }
  if (key === "original") return setSplit(0);
  if (key === "half") return setSplit(52);
  if (key === "reading") return setSplit(100);
  if (key === "layer") {
    layer = b;
    if (position === 0) position = 52;
  }
  if (key === "focusVerse") focusVerse = value;
  if (key === "psalm") {
    location.hash = "manuscripts/psalm-110";
    return;
  }
  if (key === "psalmLine") {
    psalmLine = Number(b);
    $(".psalm").outerHTML = psalmComparison();
    document
      .querySelector('[data-act="' + a + '"]')
      .focus({ preventScroll: true });
    return;
  }
  if (key === "w") {
    if (location.hash !== "#manuscripts") location.hash = "manuscripts";
    wi = +b;
    focusVerse = db.folios[db.witnesses[wi].id]?.focus;
    position = 52;
    reveal = spaced = false;
  }
  if (key === "spaces" || key === "continuous") spaced = key === "spaces";
  if (key === "reveal") reveal = !reveal;
  render();
  if (key === "layer" || key === "focusVerse")
    document
      .querySelector('[data-act="' + a + '"]')
      .focus({ preventScroll: true });
  if (key === "reveal" && reveal)
    $("#reveal").scrollIntoView({ block: "center" });
}
document.addEventListener("input", (e) => {
  if (e.target.id === "find-book") filterBooks(e.target.value);
});
document.addEventListener("click", (e) => {
  const book = e.target.closest(".book-group a");
  if (book && book.hash === location.hash && innerWidth <= 700)
    $("#book-detail").scrollIntoView();
  const el = e.target.closest("button[data-act]");
  if (el) change(el.dataset.act);
});
document.addEventListener("change", (e) => {
  if (e.target.matches("select[data-act]"))
    change(e.target.dataset.act, e.target.value);
});
document.addEventListener("pointerover", (e) => {
  const n = e.target.closest(".node");
  if (!$(".chart")) return;
  const ids = n?.dataset.indices.split(",");
  document
    .querySelectorAll("[data-indices]")
    .forEach((x) =>
      x.classList.toggle(
        "dim",
        !!ids && !ids.some((i) => x.dataset.indices.split(",").includes(i)),
      ),
    );
});
window.addEventListener("hashchange", (event) => {
  const previous = new URL(event.oldURL).hash.split("/");
  render();
  if (page() === "authors" && location.hash.split("/")[1]) {
    if (innerWidth <= 700) $("#author-detail").scrollIntoView();
    else if (previous[0] !== "#authors") window.scrollTo(0, 0);
    else $(".author-columns").scrollIntoView({ block: "nearest" });
    return;
  }
  if (page() === "books" && location.hash.split("/")[2]) {
    const switched =
      previous[0] === "#books" &&
      (previous[1] || "tanakh") !== $(".book-scroll").dataset.collection;
    if (innerWidth <= 700)
      $(switched ? ".shelf" : "#book-detail").scrollIntoView({
        block: "start",
      });
    else $(".shelf").scrollIntoView({ block: "nearest" });
  } else window.scrollTo(0, 0);
});
window.addEventListener("resize", () => {
  if ($(".diagram")) {
    $(".diagram").outerHTML = diagram();
    draw();
  }
});
render();
document.fonts.ready.then(() => {
  draw();
  if (
    page() === "authors" &&
    innerWidth <= 700 &&
    location.hash.split("/")[1] &&
    !window.scrollY
  )
    $("#author-detail").scrollIntoView();
  if (
    innerWidth <= 700 &&
    page() === "books" &&
    location.hash.split("/")[2] &&
    !window.scrollY
  )
    $("#book-detail").scrollIntoView();
});
