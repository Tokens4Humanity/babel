"use strict";
const Interpret = (() => {
  const fold = (s) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  const book = (k) => db["books-ot"][k] || db["books-nt"][k];
  const link = (ref) => "#interpret/" + ref.replaceAll(".", "/");
  const label = (s, lang = pt ? "pt" : "en") => {
    const [k, c, v] = s.split(".");
    return book(k)[lang] + " " + c + ":" + v;
  };
  function html() {
    const hint = T(
      "Matthew 2:15 or a phrase",
      "Mateus 2,15 ou uma frase",
    );
    return `<section class="block interpret"><h1>${T("Bible cross-references", "Referências cruzadas")}</h1>
${subviews(false)}
<p class="lead">${T("Search the 66 books of the King James Bible by verse or phrase. Five discussions have selected answers from Biblical Hermeneutics Stack Exchange.", "Busque versículos ou frases nos 66 livros da Bíblia Livre. Cinco debates têm respostas selecionadas do Biblical Hermeneutics Stack Exchange.")}</p>
<input type="search" placeholder="${hint}" aria-label="${hint}" id="quote-search" disabled>
<div id="found" aria-live="polite"></div>
<div class="part-links">${db.interpretations.cases.map((x) => `<a href="${link(x.refs[0])}">${label(x.refs[0])}</a>`).join("")}</div>
<div id="reading">${T("Loading…", "Carregando…")}</div></section>`;
  }
  let min = 3;
  async function bind() {
    const field = $("#quote-search"),
      reading = $("#reading"),
      found = $("#found"),
      ed = pt ? "PorBLivre" : "KJV";
    try {
      await Promise.all([
        ConnectionMap.load("verse-index"),
        ConnectionMap.load("reader-" + ed),
      ]);
    } catch {
      reading.textContent = T(
        "Could not load this edition.",
        "Não foi possível carregar esta edição.",
      );
      return;
    }
    if (!field.isConnected) return;
    const { order, starts, bookStart, chapters } = window.verseIndex;
    const lines = window["reader" + ed];
    const refAt = (ch, n) =>
      [
        order[chapters[ch]],
        ch - bookStart[chapters[ch]] + 1,
        n - starts[ch] + 1,
      ].join(".");
    function coord(s) {
      const [k, c, v] = s.split("."),
        b = order.indexOf(k),
        ch = bookStart[b] + Number(c) - 1,
        n = starts[ch] + Number(v) - 1;
      return b >= 0 &&
        chapters[ch] === b &&
        n >= starts[ch] &&
        n < (starts[ch + 1] ?? lines.length) &&
        refAt(ch, n) === s
        ? n
        : -1;
    }
    const req = location.hash.split("/").slice(1).join(".");
    const ref = req || "matt.2.15";
    const index = coord(ref);
    field.disabled = false;
    const names = order.map((k) => [k, fold(book(k).en), fold(book(k).pt)]);
    let corpus;
    field.oninput = () => {
      const typed = field.value,
        q = fold(typed);
      found.replaceChildren();
      if (!q) return;
      const result = (s, n) => {
        const a = document.createElement("a");
        a.href = link(s);
        a.textContent = label(s) + " · " + lines[n].slice(0, 125);
        a.onclick = () => {
          field.value = "";
          found.replaceChildren();
        };
        found.append(a);
      };
      const m = typed.match(/^\s*(.+?)\s*(\d+)\s*[:,.]\s*(\d+)\s*$/);
      if (m) {
        const b = names.findIndex((ns) => ns.includes(fold(m[1])));
        const s = [order[b], +m[2], +m[3]].join(".");
        if (coord(s) >= 0) result(s, coord(s));
      } else {
        corpus ??= lines.map(fold);
        let ch = 0;
        for (let n = 0; n < lines.length; n++) {
          if (!corpus[n].includes(q)) continue;
          while (starts[ch + 1] <= n) ch++;
          if (found.children.length === 12) {
            found.append(
              T(
                "More matches. Add words to narrow the results.",
                "Mais resultados. Digite mais palavras para refinar.",
              ),
            );
            break;
          }
          result(refAt(ch, n), n);
        }
      }
      if (!found.children.length)
        found.textContent = T(
          "No match in this edition.",
          "Nenhum resultado nesta edição.",
        );
    };
    field.onkeydown = (e) => {
      if (e.key === "Enter") found.querySelector("a")?.click();
      if (e.key === "Escape") found.replaceChildren();
    };
    if (index < 0) {
      reading.textContent = T(
        "Unknown verse. Try a reference above.",
        "Versículo desconhecido. Tente uma referência acima.",
      );
      return;
    }
    const item = db.interpretations.cases.find((x) => x.refs.includes(ref));
    const other = item?.refs.find((k) => k !== ref);
    reading.innerHTML = `<article><h2>${label(ref)}</h2><blockquote></blockquote>
<p>${out(sourceURL(ed), pt ? "Bíblia Livre" : "King James Version")}</p>
<div class="part-links">${other ? `<a href="${link(other)}">${T("Compare", "Compare com")} ${label(other)}</a>` : ""}<a href="#connections/${ref.replaceAll(".", "/")}${other ? "/" + other.split(".")[0] : ""}">${T("Cross-references", "Referências cruzadas")}</a><a href="#authors/${ref.split(".")[0]}">${T("Authorship", "Autoria")}</a></div></article>
<section><h2>${T("Community readings", "Leituras da comunidade")}</h2>
${
  item
    ? `<p>${T("Scores are net votes on individual answers on 25 Dec 2026. They measure support on that site. Historical claims still need evidence.", "A pontuação é o saldo de votos por resposta em 25 dez. 2026. Ela mede o apoio no site. Afirmações históricas ainda exigem evidências.")}</p>
<label>${T("Minimum score", "Pontuação mínima")} <select id="minimum">${[0, 3, 5, 10].map((n) => `<option value="${n}" ${n === min ? "selected" : ""}>${n ? n + "+" : T("All selected", "Todas as selecionadas")}</option>`).join("")}</select></label>
<div id="answers"></div>
${out(item.thread, T("Full discussion and voting", "Debate completo e votação"))}`
    : `<p>${T("No answers reviewed here yet.", "Ainda não há respostas revisadas aqui.")}</p>${out("https://hermeneutics.stackexchange.com/search?q=" + encodeURIComponent(label(ref, "en")), T("Search Biblical Hermeneutics", "Pesquisar no Biblical Hermeneutics"))}`
}</section>`;
    reading.querySelector("blockquote").textContent =
      lines[index] ||
      T("No separate verse here.", "Sem versículo separado aqui.");
    if (!item) return;
    const display = () => {
      $("#answers").innerHTML =
        item.answers
          .filter((a) => a.score >= min)
          .map(
            (a) =>
              `<article><p>${tr(a)}</p><p>+${a.score} · ${out(a.url, T("Adapted from", "Adaptação de"))} ${a.profile ? out(a.profile, a.name) : a.name} · ${out("https://creativecommons.org/licenses/by-sa/" + a.license.slice(-3) + "/", a.license)}</p></article>`,
          )
          .join("") ||
        `<p>${T("No selected answer reaches this score.", "Nenhuma resposta selecionada atinge essa pontuação.")}</p>`;
    };
    $("#minimum").onchange = (e) => {
      min = +e.target.value;
      display();
    };
    display();
  }
  return { html, bind };
})();
