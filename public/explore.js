"use strict";

function citations(record) {
  return (
    '<details class="citations"><summary>' +
    T("Sources", "Fontes") +
    "</summary>" +
    refs(record.sources) +
    "</details>"
  );
}

function evidence() {
  const d = db.evidence;
  const item = (id, when) => {
    const x = d[id];
    return (
      '<article class="entry"><span>' +
      when +
      "</span><div><h3>" +
      tr(x.title) +
      "</h3><p>" +
      tr(x.text) +
      "</p>" +
      citations(x) +
      "</div></article>"
    );
  };
  return `<div class="block record"><h1>${tr(d.overview.title)}</h1>
    <p class="lead">${tr(d.overview.text)}</p>${citations(d.overview)}</div>
    <section class="papyrus">
      <div class="record"><h2>${tr(d.letter.title)}</h2><p>${tr(d.letter.text)}</p>
      <p class="verse" lang="grc">κυρίῳ Ἰησοῦ Χριστῷ</p>
      <p class="small">${T("1 Thessalonians 1:1 · Lord Jesus Christ", "1 Tessalonicenses 1:1 · Senhor Jesus Cristo")}</p>
      ${citations(d.letter)}</div>
      <figure><div class="papyrus-image">
      <img width="600" height="281" src="assets/galatians-p46.jpg" alt="${T("Papyrus 46, Galatians 1. The abbreviations for Jesus and Christ appear on the second line.", "Papiro 46, Gálatas 1. As abreviações de Jesus e Cristo aparecem na segunda linha.")}"><i></i></div>
      <figcaption>P46 · ${T("Galatians", "Gálatas")} 1:1–5 · ${T("c. 200 CE", "c. 200 d.C.")} · ${out(d.papyrus.sources[0].url, "University of Michigan Library")}</figcaption>
      </figure>
    </section>
    <section class="papyrus reading"><div class="record"><h2>${tr(d.papyrus.title)}</h2>
      <p>${tr(d.papyrus.text)}</p>${citations(d.papyrus)}</div>
      <div class="expansion"><p class="verse" lang="grc">ΔΙΑ <span>ΙΗΥ</span> <span>ΧΡΥ</span></p>
      <details><summary>${T("Expand the abbreviations", "Ver as palavras por extenso")}</summary><p class="verse" lang="grc">διὰ Ἰησοῦ Χριστοῦ</p>
      <p>${T("through Jesus Christ", "por meio de Jesus Cristo")}</p></details></div>
    </section>
    <section class="trail"><h2>${T("Who wrote about him?", "Quem escreveu sobre ele?")}</h2>
    ${item("paul", T("c. 50s CE", "Década de 50 d.C."))}
    ${item("josephus", T("93–94 CE", "93–94 d.C."))}
    ${item("tacitus", T("Early 2nd century", "Início do século II"))}
    </section><section class="trail"><h2>${T("What can a name tell us?", "O que um nome pode revelar?")}</h2>
    ${item("title", T("Isaiah 45 · John 1", "Isaías 45 · João 1"))}
    ${item("joshua", T("Acts 7:45", "Atos 7:45"))}
    ${item("jude", T("Jude 5", "Judas 5"))}
    ${item("fragment", "P52 · Codex Sinaiticus")}
    <a class="explore-link" href="?lang=${pt ? "pt" : "en"}&amp;editions=${seriesId}&amp;topic=christ&amp;usage=el#translations">${T("Compare Messiah and Christ", "Comparar Messias e Cristo")} →</a></section>`;
}

function books() {
  const { sets, joined, notes } = db.collections;
  const records = { ...db["books-ot"], ...db["books-nt"] };
  const [, requested, id, sub] = location.hash.split("/");
  const code = Object.hasOwn(sets, requested) ? requested : "tanakh";
  const set = sets[code];
  const units = (s) => s.groups.flatMap((g) => g.books);
  const names = units(set);
  const active = names.includes(id) ? id : code === "tanakh" ? "sam" : names[0];
  const parts = (key) => joined[key]?.parts || [key];
  const key = parts(active).includes(sub) ? sub : parts(active)[0];
  const record = records[key];
  const title = (k) => tr(joined[k] || records[k]);
  const chip = (path, label, selected) =>
    '<a href="#books/' +
    path +
    '"' +
    (selected ? ' aria-current="true"' : "") +
    ">" +
    label +
    "</a>";
  const links = Object.entries(sets).map(([k, s]) => {
    const unit = units(s).find((b) => parts(b).includes(key));
    return chip(
      k + (unit ? "/" + unit + "/" + key : ""),
      tr(s) + " · " + units(s).length,
      code === k,
    );
  });
  const groupButtons = set.groups
    .map(
      (
        g,
      ) => `<div class="book-group"><h3>${tr(g)} <span>· ${g.books.length}</span></h3>
    <div>${g.books.map((k) => chip(code + "/" + k, title(k), active === k)).join("")}</div></div>`,
    )
    .join("");
  const joins = Object.keys(joined).find((k) => parts(k).includes(key));
  const split = joins
    ? `<p class="relation">${T("One book in the Tanakh", "Um livro no Tanakh")} · ${title(joins)}. ${T("Both Christian lists count ", "As duas listas cristãs contam ")}${parts(joins).length}${T(" books here.", " livros aqui.")}</p>
    <div class="book-parts">${parts(joins)
      .map((k) =>
        chip(
          code + "/" + (code === "tanakh" ? joins : k) + "/" + k,
          title(k),
          key === k,
        ),
      )
      .join("")}</div>`
    : "";
  const positions = Object.entries(sets).flatMap(([k, s]) => {
    const unit = units(s).find((b) => parts(b).includes(key));
    if (!unit) return [];
    const group = s.groups.find((g) => g.books.includes(unit));
    return [
      chip(
        k + "/" + unit + "/" + key,
        tr(s) + (k === "torah" ? "" : " · " + tr(group)),
        k === code,
      ),
    ];
  });
  const choices = Object.fromEntries(
    Object.entries(db.series)
      .filter(([, s]) => s.openings?.length)
      .map(([k, s]) => [k, tr(s.label)]),
  );
  const openingId = Object.hasOwn(choices, seriesId)
    ? seriesId
    : Object.keys(choices)[0];
  const readings = db.series[openingId].openings
    .filter((ed) => db.openings[key][ed])
    .map((ed) => {
      const text = db.openings[key][ed];
      return `<div class="opening"><div>${out(sourceURL(ed), E[ed][0])} · ${E[ed][1]}</div><p dir="auto" lang="${E[ed][2]}">${text}</p></div>`;
    })
    .join("");
  const more = {
    ps: "#manuscripts/psalm-110",
    gal: "#evidence",
    jude: "#evidence",
    acts: "#evidence",
    "1thess": "#evidence",
    mark: "#manuscripts",
  }[key];
  return `<div class="block"><h1>${T("Which books belong together?", "Quais livros formam cada coleção?")}</h1>
    <div class="shelf">${links.join("")}</div><p class="lead">${tr(set.about)}</p></div>
    <section class="library"><div class="index">${groupButtons}
    <p class="small">${T("These are four ways of grouping books. Other traditions and manuscripts differ in order and contents.", "Estas são quatro formas de reunir os livros. A ordem e o conteúdo variam em outras tradições e manuscritos.")}</p>${citations(set)}</div>
    <article id="book-detail"><button class="back-index" data-act="backIndex">↑ ${T("All books", "Todos os livros")}</button><h2>${tr(record)}</h2>
      <p>${tr(record.about)}</p>
      <div class="positions">${positions.join("")}</div>
      ${split}
      ${notes[key] ? '<p class="relation">' + tr(notes[key]) + "</p>" : ""}
      ${more ? '<a class="explore-link" href="' + more + '">' + (key === "mark" ? T("Inspect the ending", "Ver o final") : key === "ps" ? T("Compare Psalm 110", "Comparar o Salmo 110") : T("Explore the evidence", "Examinar as evidências")) + " →</a>" : ""}
      ${citations({ sources: [{ url: record.url, title: "USCCB · " + tr(record) }, ...(notes[key]?.sources || [])] })}
      <h3>${T("Opening verses across editions", "O início em diferentes edições")}</h3>
      <p class="small">${T("Compare what each file numbers 1:1. Verse boundaries vary. A change in translation alone cannot establish a change in the manuscript.", "Compare o que cada arquivo numera como 1:1. Os limites dos versículos variam. Uma mudança na tradução por si só não comprova uma alteração no manuscrito.")}</p>
      <div class="opening-choice">${pick("openingSeries", choices, openingId, T("Opening editions", "Edições do início do livro"))}</div>
      ${readings || "<p>" + T("This series has no opening for this book. Choose another series.", "Esta série não inclui o início deste livro. Escolha outra série.") + "</p>"}
    </article></section>`;
}

let psalmLine = 0;
function psalmComparison() {
  const { pages, lines, limits, sources } = db.psalm;
  const line = lines[psalmLine];
  const tiles = Object.entries(pages)
    .map(([lang, page]) => {
      const term = line[lang];
      const [x, y, w, h] = page.frames[line.verse];
      const [l, t, a, b] = term.box;
      const label = tr(page.name) + " · " + tr(page.label);
      return `<article><h3>${tr(page.name)}</h3>
      <p class="small">${tr(page.label)} · ${lang === "he" ? 110 : 109}:${line.verse}</p>
      <a class="fragment" href="${page.image}" target="_blank" rel="noopener" aria-label="${T("Open complete page", "Abrir página inteira")} · ${label}" style="aspect-ratio:${w}/${h}">
        <img src="${page.image}" alt="${label}" style="width:${(100 * page.size[0]) / w}%;left:${(-100 * x) / w}%;top:${(-100 * y) / h}%">
        <i style="left:${(100 * (l - x)) / w}%;top:${(100 * (t - y)) / h}%;width:${(100 * a) / w}%;height:${(100 * b) / h}%"></i>
      </a>
      <div class="keyline"><span class="serif" lang="${lang}" dir="auto">${term.letters}</span><strong>${term.reading}</strong><span>${tr(term.gloss)}</span></div></article>`;
    })
    .join("");
  return `<div class="psalm"><h1>${T("Which Hebrew word became “Lord”?", "Qual palavra hebraica virou “Senhor”?")}</h1>
    <p class="lead">${T("Follow the speaker and the person addressed in Psalm 110. Select a line to move both manuscripts, or open either image to see the full page.", "Acompanhe quem fala e quem ouve no Salmo 110. Selecione um trecho para mover os dois manuscritos ou abra a imagem para ver a página inteira.")}</p>
    <div class="tabs">${lines.map((r, i) => btn("psalmLine:" + i, tr(r.label), i === psalmLine)).join("")}</div>
    <div aria-live="polite"><div class="leaves">${tiles}</div><p class="finding">${tr(line.note)}</p></div>
    <details><summary>${T("How early is this evidence?", "De quando são essas evidências?")}</summary><p>${tr(limits)}</p>
    <p>${T("The labels show Hebrew consonants and Greek letter forms with added spacing. Adoni and Adonai share the same base consonants. The Hebrew vowel marks distinguish the readings. Readings expand the Greek abbreviations. These are the earliest pages verified for both verses in Babel so far. Earlier or contemporary witnesses still need checking, including the fragmentary Bodmer Psalter.", "As legendas mostram as consoantes hebraicas e as letras gregas com espaços acrescentados. Adoni e Adonai têm as mesmas consoantes de base. Os sinais vocálicos distinguem as leituras. As leituras desenvolvem as abreviações gregas. Estas são as páginas mais antigas que o Babel verificou até agora para os dois versículos. Ainda precisamos examinar outras cópias, entre elas os fragmentos do Saltério Bodmer.")}</p></details>
    ${citations({ sources })}</div>`;
}
