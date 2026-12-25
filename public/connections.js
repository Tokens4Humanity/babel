"use strict";

const ConnectionMap = (() => {
  const files = new Map();
  let data, full, edition, view;
  function load(name) {
    if (!files.has(name))
      files.set(
        name,
        new Promise((resolve, reject) => {
          const tag = document.createElement("script");
          tag.src = name + ".js";
          tag.onload = resolve;
          tag.onerror = () => {
            files.delete(name);
            reject(new Error(name));
          };
          document.head.append(tag);
        }),
      );
    return files.get(name);
  }
  function pageHTML() {
    return `<section class="block connections">
      <div class="book-heading"><h1>${T("Bible cross-references", "Referências cruzadas")}</h1>
      <a href="#books">← ${T("Book timeline", "Cronologia dos livros")}</a></div>
      ${subviews(false)}
      <p class="lead">${T("Select an arc to read the linked passages. Longer arcs connect chapters farther apart in the Bible.", "Selecione um arco para ler as passagens. Arcos maiores ligam capítulos mais distantes na Bíblia.")}</p>
      <div id="map-body" aria-busy="true">${T("Loading references…", "Carregando referências…")}</div>
      <details class="map-notes"><summary>${T("How to read this map and check the sources", "Como ler o mapa e conferir as fontes")}</summary>
      <p>${T("Each bar is one of 1,189 chapters in King James order. Its depth gives the verse count. Select a bar to explore that chapter. The deepest bar is Psalm 119. Shading alternates by book, with Genesis and Matthew in white.", "Cada barra representa um dos 1.189 capítulos na ordem da King James. A altura indica o número de versículos. Selecione uma barra para explorar o capítulo. O Salmo 119 tem a barra mais longa. Os tons alternam por livro, com Gênesis e Mateus em branco.")}</p>
      <p>${T("Color follows distance in chapters. Links to a range land on its first chapter. Arcs with the same endpoints overlap and brighten. Links within one chapter appear as tiny loops. Use the arrows to step through the results, in verse order, then by votes.", "A cor indica a distância em capítulos. Para intervalos, o arco chega ao primeiro capítulo. Arcos sobrepostos ficam mais claros. Referências dentro do mesmo capítulo formam pequenos laços. Use as setas para percorrer os resultados por versículo e depois por votos.")}</p>
      <p>${T("Babel counts the same two verses once, even when both point to each other. You can find these pairs from either verse. An arrow marks a documented citation and points to the text being cited. All other links show editorial associations. A reference to a longer passage remains distinct.", "O Babel conta cada par de versículos uma só vez, mesmo quando há referências nos dois sentidos. É possível encontrar esses pares a partir de qualquer um dos dois versículos. Uma seta indica uma citação documentada e aponta para o texto citado. Os demais vínculos são associações editoriais. Uma referência a uma passagem mais longa continua separada.")}</p>
      <p>${T("Editors and readers connect verses for many reasons, including quotations, shared wording and themes. Votes reflect reader judgments. A later writer can retell an event using an earlier text. A cross-reference alone cannot establish that the earlier writer predicted the event.", "Editores e leitores relacionam versículos por citações, palavras em comum e temas. Os votos refletem opiniões de leitores. Um autor pode narrar um acontecimento com palavras de um texto anterior. A referência por si só não comprova que o autor mais antigo previu o acontecimento.")}</p>
      <p>${T("Babel maps OpenBible.info’s 21 December 2026 data, largely drawn from the Treasury of Scripture Knowledge. The original chart by Christoph Römhild and Chris Harrison used a different list of 63,779 references.", "O mapa usa os dados de 21 de dezembro de 2026 do OpenBible.info, em grande parte do Treasury of Scripture Knowledge. O gráfico original de Christoph Römhild e Chris Harrison usou outra lista de 63.779 referências.")}</p>
      <p>${T("Changing the reading edition keeps the same references. Verse boundaries can differ. The reader flags missing verse numbers.", "A troca de edição mantém as referências. A divisão dos versículos pode variar. O leitor indica quando falta um número.")}</p>
      ${refs([
        {
          url: "https://www.chrisharrison.net/index.php/Visualizations/BibleViz",
          title: "Chris Harrison & Christoph Römhild · Bible Cross-References",
        },
        {
          url: "https://creativecommons.org/licenses/by/4.0/",
          title: "OpenBible.info · CC BY 4.0",
        },
        {
          url: sourceURL("KJV"),
          title: "King James Version · CrossWire Bible Society / Scrollmapper",
        },
        {
          url: "https://creativecommons.org/licenses/by/3.0/br/",
          title:
            "Bíblia Livre · Diego Santos, Mario Sérgio & Marco Teles · CC BY 3.0 BR",
        },
        {
          url: "https://github.com/Tokens4Humanity/babel/blob/main/docs/CONNECTIONS.md",
          title: T(
            "Data, credits and reproduction steps",
            "Dados, créditos e instruções para reproduzir o mapa",
          ),
        },
      ])}</details>
    </section>`;
  }
  const number = (n) => n.toLocaleString(T("en-US", "pt-BR"));
  function name(index) {
    const key = data.order[index];
    return tr(db["books-ot"][key] || db["books-nt"][key]);
  }
  const bookOf = (v) => data.chapters[data.verseChapter[v]];
  function ref(a, b = a) {
    const ch = data.verseChapter[a],
      book = bookOf(a);
    const label =
      name(book) +
      " " +
      (ch - data.bookStart[book] + 1) +
      ":" +
      (a - data.starts[ch] + 1);
    if (b === a) return label;
    if (data.verseChapter[b] === ch)
      return label + "–" + (b - data.starts[ch] + 1);
    return label + " – " + ref(b);
  }
  const from = (i) => data.rows[i * 4],
    to = (i) => data.rows[i * 4 + 1],
    end = (i) => data.rows[i * 4 + 2];
  const votes = (i) => (data.rows[i * 4 + 3] << 16) >> 16;
  const pair = (i) =>
    ref(from(i)) + (data.citations[i] ? " → " : " · ") + ref(to(i), end(i));
  function linkNote(i) {
    if (data.citations[i])
      return `<strong>${ref(from(i))} ${T("cites", "cita")} ${ref(to(i))}</strong> · ${out(data.citations[i].url, T("Check citation", "Conferir citação"))}`;
    return data.reverse[i] !== undefined
      ? T(
          "Listed both ways by editors. Counted once. Citation direction unconfirmed.",
          "Os editores indicam os dois sentidos. O par conta uma vez. O sentido da citação não foi confirmado.",
        )
      : T("Editorial link from ", "Referência editorial de ") +
          ref(from(i)) +
          T(
            ". Citation direction unconfirmed.",
            ". O sentido da citação não foi confirmado.",
          );
  }
  function options(values, selected, all) {
    return (
      (all ? `<option value="-1">${all}</option>` : "") +
      values
        .map(
          ([id, title]) =>
            `<option value="${id}" ${selected === id ? "selected" : ""}>${title}</option>`,
        )
        .join("")
    );
  }
  function control(label, id, values, selected, all) {
    return `<label>${label}<select id="xref-${id}" ${!values.length ? "disabled" : ""}>${options(values, selected, all)}</select></label>`;
  }
  function verseCount(ch) {
    return ch === data.bookStart[data.order.indexOf("3john")]
      ? 15
      : data.lengths[ch];
  }
  function parseFilters() {
    const [, key, chapter, verse, other, index] = location.hash.split("/");
    const [, , , , , , rating, year] = location.hash.split("/");
    const level = /^[1-6]$/.test(rating) ? +rating : -1;
    const until = cutoffs.includes(+year) ? +year : -1;
    const book = data.order.indexOf(key),
      dest = data.order.indexOf(other);
    let ch = -1,
      v = -1;
    if (book >= 0 && /^\d+$/.test(chapter)) {
      const candidate = data.bookStart[book] + Number(chapter) - 1;
      if (data.chapters[candidate] === book) ch = candidate;
    }
    if (
      ch >= 0 &&
      /^\d+$/.test(verse) &&
      +verse > 0 &&
      +verse <= verseCount(ch)
    )
      v = data.starts[ch] + Number(verse) - 1;
    return {
      level,
      until,
      book,
      ch,
      v,
      dest,
      pos: /^\d+$/.test(index) ? Number(index) : 0,
    };
  }
  function saveFilters() {
    const { book, ch, v, dest, pos } = view;
    const tokens = [
      "#connections",
      data.order[book] || "",
      ch < 0 ? "" : ch - data.bookStart[book] + 1,
      v < 0 ? "" : v - data.starts[ch] + 1,
      data.order[dest] || "",
      pos || "",
      view.level < 0 ? "" : view.level,
      view.until === -1 ? "" : view.until,
    ];
    const hash = tokens.join("/").replace(/\/+$/, "");
    history.replaceState(
      history.state,
      "",
      hash === "#connections" ? "#connections/all" : hash,
    );
  }
  const cutoffs = [-500, -300, -100, 50, 70, 100, 120, 150, 200];
  const levels = () => [
    T("A · Explicit quotation", "A · Citação explícita"),
    T("B · Strong parallel", "B · Paralelo forte"),
    T("C · Possible allusion", "C · Possível alusão"),
    T("D · Person or event", "D · Pessoa ou evento"),
    T("E · Shared theme", "E · Tema em comum"),
    T("Unclassified", "Sem classificação"),
  ];
  function filterPanel() {
    const books = data.order.map((key, i) => [i, name(i)]);
    const { book, ch, v, dest } = view;
    const all = T("All", "Todos");
    const chapters = data.chapters.flatMap((b, i) =>
      b === book ? [[i, i - data.bookStart[b] + 1]] : [],
    );
    const verses =
      ch < 0
        ? []
        : Array.from({ length: verseCount(ch) }, (_, i) => [
            data.starts[ch] + i,
            i + 1,
          ]);
    return `<div class="scope-filter">
      ${control(
        T("Evidence", "Evidência"),
        "level",
        levels().map((n, i) => [
          i + 1,
          n +
            " · " +
            number(
              i === 5
                ? data.count - Object.keys(data.ratings).length
                : Object.values(data.ratings).filter(
                    (r) => r.level === "ABCDE"[i],
                  ).length,
            ),
        ]),
        view.level,
        T("All links", "Todos os vínculos") + " · " + number(data.count),
      )}
      ${control(
        T("Books dated by", "Livros datados até"),
        "until",
        cutoffs.map((n) => [
          n,
          Math.abs(n) + (n < 0 ? T(" BCE", " a.C.") : T(" CE", " d.C.")),
        ]),
        view.until,
        T("Any date", "Qualquer data"),
      )}
      </div>
      <p class="scope-explain">${T("OpenBible supplies links and votes. Babel’s provisional AI-assisted labels cover", "O OpenBible fornece vínculos e votos. O Babel classificou provisoriamente, com auxílio de IA,")} ${number(Object.keys(data.ratings).length)} ${T("of", "de")} ${number(data.count)}. ${out("https://github.com/Tokens4Humanity/babel/blob/main/docs/REVIEW.md", T("Review a pair", "Revisar um par"))} ${view.until !== -1 ? T("Both books’ estimated composition ranges must end by this year. The link itself may be later.", "A data final estimada de composição de ambos os livros deve ser anterior ou igual ao ano escolhido. A ligação pode ser posterior.") : ""}</p>
      <div class="map-filter">
      ${control(T("Book", "Livro"), "book", books, book, T("All books", "Todos os livros"))}
      ${control(T("Chapter", "Capítulo"), "ch", chapters, ch, all)}
      ${control(T("Verse", "Versículo"), "v", verses, v, all)}
      ${control(T("Linked book", "Livro relacionado"), "dest", books, dest, T("All books", "Todos os livros"))}
      <button id="xref-reset" ${book < 0 && dest < 0 && view.level === -1 && view.until === -1 ? "disabled" : ""}>${T("Reset", "Limpar")}</button></div>`;
  }
  function redraw() {
    const { book, ch, v, dest } = view;
    const ids = [];
    const dates = data.order.map((k) => db["book-dates"][k].range[1]);
    const backwards = new Uint8Array(data.count);
    const matches = (a, b) =>
      (book < 0 || bookOf(a) === book) &&
      (ch < 0 || data.verseChapter[a] === ch) &&
      (v < 0 || a === v) &&
      (dest < 0 || bookOf(b) === dest);
    for (let i = 0; i < data.count; i++) {
      if (view.level >= 0) {
        const level = data.ratings[i]?.level;
        const code = level ? "ABCDE".indexOf(level) + 1 : 6;
        if (code !== view.level) continue;
      }
      if (
        view.until !== -1 &&
        [from(i), to(i), end(i)].some((x) => dates[bookOf(x)] > view.until)
      )
        continue;
      if (!matches(from(i), to(i))) {
        if (data.reverse[i] === undefined || !matches(to(i), from(i))) continue;
        backwards[i] = 1;
      }
      ids.push(i);
    }
    // Search from either archived direction without reversing the citation in the reader.
    const anchor = (i) => (backwards[i] ? to(i) : from(i));
    const rank = (i) => (backwards[i] ? data.reverse[i] : votes(i));
    ids.sort((a, b) => anchor(a) - anchor(b) || rank(b) - rank(a));
    view.ids = ids;
    if (view.pos >= ids.length) view.pos = 0;
    const all = ids.length === data.count;

    const message = T(
      "No references match. Change a book or clear the filters.",
      "Nenhuma referência encontrada. Troque o livro ou limpe os filtros.",
    );
    const body = $("#map-body");
    if (!body.querySelector("#map-results")) {
      body.innerHTML = filterPanel() + '<div id="map-results"></div>';
    } else {
      // Keep native controls mounted while their picker is closing.
      const panel = document.createElement("template");
      panel.innerHTML = filterPanel();
      for (const next of panel.content.querySelectorAll("select")) {
        const live = $("#" + next.id);
        if (next.id === "xref-ch" || next.id === "xref-v") {
          if (
            live.options.length !== next.options.length ||
            live.options[1]?.value !== next.options[1]?.value
          )
            live.replaceChildren(...next.children);
        }
        live.disabled = next.disabled;
        live.value = String(view[next.id.slice(5)]);
      }
      $("#xref-reset").disabled =
        panel.content.querySelector("button").disabled;
      $(".scope-explain").innerHTML =
        panel.content.querySelector(".scope-explain").innerHTML;
    }
    $("#map-results").innerHTML = !ids.length
      ? `<p class="no-map" role="status">${message}</p>`
      : `
      <figure class="arc-figure">
      <div class="arc-area">
        <div class="arc-count" aria-live="polite">${number(ids.length)} <span>${ids.length === 1 ? T("reference", "referência") : T("references", "referências")}</span></div>
        <div class="arc-inner">
          <canvas id="arc-canvas" role="img" aria-label="${T("Cross-references from Genesis to Revelation", "Referências cruzadas de Gênesis a Apocalipse")}"></canvas>
          <svg id="arc-highlight" viewBox="0 0 1000 560" aria-hidden="true"></svg>
          <span class="arc-tip" hidden></span>
          <div class="arc-axis"><span>${name(0)}</span><span>${name(39)}</span><span>${name(data.order.length - 1)}</span></div>
        </div>
      </div>
      <figcaption><span>${T("Data", "Dados")} · ${out("https://www.openbible.info/labs/cross-references/", "OpenBible.info")} · CC BY 4.0</span>
      <a href="assets/connections.png" download="Babel.png">${T("Download full chart", "Baixar mapa completo")} ↓</a></figcaption></figure>
      <div id="map-reader"></div>`;
    body.setAttribute("aria-busy", "false");
    body.querySelectorAll(".map-filter select,.scope-filter select").forEach(
      (s) =>
        (s.onchange = () => {
          const k = s.id.slice(5);
          view[k] = Number(s.value);
          if (k === "book") view.ch = -1;
          if (k === "book" || k === "ch") view.v = -1;
          view.pos = 0;
          saveFilters();
          redraw();
        }),
    );
    $("#xref-reset").onclick = () => {
      view.until = view.level = view.book = view.ch = view.v = view.dest = -1;
      view.pos = 0;
      saveFilters();
      redraw();
    };
    if (!ids.length) return;
    const canvas = $("#arc-canvas");
    // Give isolated strokes a full display pixel on small screens.
    canvas.width =
      ids.length < 1500
        ? Math.max(560, Math.round(canvas.clientWidth * 1.35))
        : 1800;
    canvas.height = BabelArcs.height(canvas.width);
    const img =
      all && full
        ? full
        : new ImageData(
            BabelArcs.paint(data, ids, canvas.width),
            canvas.width,
            canvas.height,
          );
    if (all) full = img;
    canvas.getContext("2d").putImageData(img, 0, 0);
    bindChart(canvas);
    readPair();
    if (!all || view.pos) highlight(view.pos);
  }
  function point(verse) {
    return BabelArcs.x(data.verseChapter[verse], data.lengths.length) * 1000;
  }
  function highlight(pos, showTip = false) {
    const overlay = $("#arc-highlight"),
      tip = $(".arc-tip");
    const id = view.ids[pos];
    tip.hidden = !showTip || id === undefined;
    if (id === undefined) {
      overlay.innerHTML = "";
      return;
    }
    const a = point(from(id)),
      b = point(to(id)),
      r = Math.max(1, Math.abs(a - b) / 2);
    const y = 1000 * BabelArcs.baseline;
    overlay.innerHTML = `<path d="M${Math.min(a, b)} ${y}a${r} ${r} 0 0 1 ${2 * r} 0" fill="none" stroke="#fff" stroke-width="1.5" vector-effect="non-scaling-stroke"/><circle cx="${a}" cy="${y}" r="5" fill="#fff"/><circle cx="${b}" cy="${y}" r="5" fill="#fff"/>`;
    if (showTip) tip.textContent = pair(id);
  }
  function bindChart(canvas) {
    let locked = view.ids.length !== data.count || view.pos !== 0;
    const pairs = new Map();
    const n = data.lengths.length;
    view.ids.forEach((id, pos) => {
      const a = data.verseChapter[from(id)],
        b = data.verseChapter[to(id)];
      const key = Math.min(a, b) * n + Math.max(a, b);
      if (!pairs.has(key)) pairs.set(key, pos);
    });
    const candidates = [...pairs.values()].map((pos) => {
      const i = view.ids[pos],
        a = point(from(i)),
        b = point(to(i));
      return [pos, (a + b) / 2, Math.max(1, Math.abs(a - b) / 2)];
    });
    function closest(e) {
      const rect = canvas.getBoundingClientRect(),
        scale = 1000 / rect.width;
      const x = (e.clientX - rect.left) * scale,
        y = BabelArcs.baseline * 1000 - (e.clientY - rect.top) * scale;
      let best = Math.max(5, scale * 7),
        match = -1;
      if (y < -best) return -1;
      for (let j = 0; j < candidates.length; j++) {
        const [pos, mid, r] = candidates[j],
          dx = x - mid;
        if (Math.abs(dx) > r + best || y > r + best) continue;
        const distance = Math.abs(Math.sqrt(dx * dx + y * y) - r);
        if (distance < best) {
          best = distance;
          match = pos;
        }
      }
      return match;
    }
    function bar(e) {
      const rect = canvas.getBoundingClientRect();
      const depth = (e.clientY - rect.top) / rect.width - BabelArcs.baseline;
      const ch = Math.floor(
        (((e.clientX - rect.left) / rect.width - 0.045) / 0.91) * n,
      );
      return depth >= 0 &&
        depth <= Math.max(0.019, (0.06 * data.lengths[ch]) / 176) &&
        ch >= 0 &&
        ch < n
        ? ch
        : -1;
    }
    canvas.onpointermove = (e) => {
      if (e.pointerType !== "mouse") return;
      const ch = bar(e);
      if (ch < 0) {
        highlight(closest(e), true);
        return;
      }
      highlight(-1);
      const book = data.chapters[ch],
        tip = $(".arc-tip");
      tip.textContent =
        name(book) +
        " " +
        (ch - data.bookStart[book] + 1) +
        " · " +
        data.lengths[ch] +
        T(" verses", " versículos");
      tip.hidden = false;
    };
    canvas.onpointerleave = () => highlight(locked ? view.pos : -1);
    canvas.onclick = (e) => {
      const ch = bar(e);
      if (ch >= 0) {
        view.book = data.chapters[ch];
        view.ch = ch;
        view.dest = view.v = -1;
        view.pos = 0;
        saveFilters();
        redraw();
        return;
      }
      const pos = closest(e);
      if (pos < 0) return;
      view.pos = pos;
      saveFilters();
      locked = true;
      highlight(pos, true);
      readPair();
      const y = $("#map-reader").getBoundingClientRect().top;
      if (y > innerHeight - 200) window.scrollBy(0, y - innerHeight + 200);
    };
    view.step = (offset) => {
      locked = true;
      view.pos = (view.pos + offset + view.ids.length) % view.ids.length;
      saveFilters();
      highlight(view.pos);
      readPair();
    };
  }
  function readPair() {
    const id = view.ids[view.pos],
      root = $("#map-reader");
    root.innerHTML = `<div class="passage-tools"><div>
      <button id="prev-arc" aria-label="${T("Previous connection", "Referência anterior")}" ${view.ids.length === 1 ? "disabled" : ""}>←</button>
      <span>${number(view.pos + 1)} / ${number(view.ids.length)}</span>
      <button id="next-arc" aria-label="${T("Next connection", "Próxima referência")}" ${view.ids.length === 1 ? "disabled" : ""}>→</button></div>
      <select aria-label="${T("Reading edition", "Edição de leitura")}" id="read-edition">${options(
        [
          ["KJV", "King James"],
          ["PorBLivre", "Bíblia Livre"],
        ],
        edition,
      )}</select></div>
      <p class="link-note">${linkNote(id)}</p>
      ${data.ratings[id] ? `<p class="link-note"><strong>${levels()["ABCDE".indexOf(data.ratings[id].level)]}</strong> · ${tr(data.ratings[id])} ${out(data.ratings[id].url, data.ratings[id].title)}</p>` : ""}
      <div class="passage-pair" aria-live="polite"></div>
      ${data.citations[id]?.context ? `<p class="link-note">${tr(data.citations[id].context)} ${out(data.citations[id].research, T("Source", "Fonte"))}</p>` : ""}`;
    for (const [k, d] of [
      ["prev-arc", -1],
      ["next-arc", 1],
    ])
      $("#" + k).onclick = () => {
        view.step(d);
        $("#" + k).focus({ preventScroll: true });
      };
    $("#read-edition").onchange = (e) => {
      edition = e.target.value;
      showText(id);
    };
    showText(id);
  }
  async function showText(id) {
    const root = $(".passage-pair"),
      ed = edition;
    root.textContent = T("Loading passages…", "Carregando passagens…");
    try {
      await load("reader-" + ed);
    } catch {
      root.textContent = T(
        "Could not load the edition.",
        "Não foi possível carregar a edição.",
      );
      return;
    }
    if (!root.isConnected || edition !== ed) return;
    root.textContent = "";
    for (const [a, b] of [
      [from(id), from(id)],
      [to(id), end(id)],
    ]) {
      const item = document.createElement("article");
      item.innerHTML = `<h3>${ref(a, b)}</h3>`;
      const p = document.createElement("p");
      p.lang = E[ed][2];
      p.textContent = window["reader" + ed]
        .slice(a, b + 1)
        .map(
          (text, j) =>
            text ||
            "[" +
              ref(a + j) +
              " · " +
              T(
                "no separate verse in this edition",
                "sem versículo separado nesta edição",
              ) +
              "]",
        )
        .join(" ");
      const ch = data.verseChapter[a],
        book = bookOf(a);
      const read = document.createElement("a");
      read.className = "explore-link";
      read.href = `#interpret/${data.order[book]}/${ch - data.bookStart[book] + 1}/${a - data.starts[ch] + 1}`;
      read.textContent =
        T("Interpretations", "Interpretações") +
        (a === b ? "" : " · " + ref(a)) +
        " →";
      item.append(p, read);
      root.append(item);
    }
  }
  async function init() {
    const root = $("#map-body");
    if (!root) return;
    try {
      await load("reference-data");
      if (!root.isConnected) return;
      if (!data) {
        data = BabelArcs.unpack(window.referenceData);
        delete window.referenceData;
      }
      edition ??= pt ? "PorBLivre" : "KJV";
      view = parseFilters();
      redraw();
    } catch (error) {
      root.textContent = T(
        "Unable to load references. Reload the page to try again.",
        "Não foi possível carregar as referências. Recarregue a página.",
      );
      console.error(error);
    }
  }
  return { pageHTML, init, load };
})();
