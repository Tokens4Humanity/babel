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
  const link = (ref) => Site.verse(ref);
  const label = (s, lang = pt ? "pt" : "en") => {
    const [k, c, v] = s.split(".");
    return book(k)[lang] + " " + c + ":" + v;
  };
  function html() {
    const hint = T("Matthew 2:15 or a phrase", "Mateus 2,15 ou uma frase");
    return `<section class="block interpret"><h1>${T("Bible cross-references", "Referências cruzadas")}</h1>
${subviews(false)}
<input type="search" placeholder="${hint}" aria-label="${hint}" id="quote-search" disabled>
<div id="found" aria-live="polite"></div>
<div class="part-links">${db.interpretations.cases.map((x) => `<a href="${link(x.refs[0])}">${label(x.refs[0])}</a>`).join("")}</div>
<div id="reading">${T("Loading…", "Carregando…")}</div></section>`;
  }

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
    const req = Site.parts().slice(1).join(".") || Site.params().get("verse");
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
    reading.innerHTML = article(ref, ed);
    reading.querySelector("blockquote").textContent =
      lines[index] ||
      T("No separate verse here.", "Sem versículo separado aqui.");
  }
  function article(ref, ed, line = "") {
    const item = db.interpretations.cases.find((x) => x.refs.includes(ref));
    const other = item?.refs.find((k) => k !== ref);
    return `<article><h2>${label(ref)}</h2><blockquote>${line}</blockquote>
<p>${out(sourceURL(ed), pt ? "Bíblia Livre" : "King James Version")}</p>
<div class="part-links">${other ? `<a href="${link(other)}">${T("Compare", "Compare com")} ${label(other)}</a>` : ""}<a href="${Site.map(...ref.split("."), other?.split(".")[0]).replaceAll("&", "&amp;")}">${T("Cross-references", "Referências cruzadas")}</a><a href="/bible/authors/${ref.split(".")[0]}">${T("Authorship", "Autoria")}</a></div></article>
<section><h2>${T("Interpretations", "Interpretações")}</h2>
${
  item
    ? `<div id="answers">${item.answers.map((a) => `<article><p>${tr(a)}</p></article>`).join("")}</div>
<details class="citations"><summary>${T("Sources", "Fontes")}</summary><p>${T("Adapted from Biblical Hermeneutics. Net votes on 25 Dec 2026.", "Adaptações de Biblical Hermeneutics. Votos líquidos em 25 dez. 2026.")}</p>
<ol>${item.answers.map((a) => `<li>${out(a.url, a.name)} · +${a.score} · ${out("https://creativecommons.org/licenses/by-sa/" + a.license.slice(-3) + "/", a.license)}</li>`).join("")}</ol>
${out(item.thread, T("Discussion", "Debate"))}</details>`
    : `<p>${T("No answers reviewed here yet.", "Ainda não há respostas revisadas aqui.")}</p>${out("https://hermeneutics.stackexchange.com/search?q=" + encodeURIComponent(label(ref, "en")), T("Search Biblical Hermeneutics", "Pesquisar no Biblical Hermeneutics"))}`
}</section>`;
  }
  return { html, bind, article };
})();
