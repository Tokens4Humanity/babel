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
  const comparison = (id, title, left, right, kind = "records") => {
    const records = id.split(" ").map((k) => d[k]);
    return Timeline.pair({
      id: id.replaceAll(" ", "-"),
      title,
      kind,
      stages: [left, right].map(([date, words]) => ({
        date,
        content: `<h3>${words}</h3>`,
      })),
      context: records
        .map(
          (r) =>
            `<div class="history-record"><b>${tr(r.title)}</b><p>${tr(r.text)}</p>${refs(r.sources)}</div>`,
        )
        .join(""),
    });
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
    <section class="trail">
    ${comparison(
      "paul josephus",
      T(
        "How did two writers identify James?",
        "Como dois autores identificaram Tiago?",
      ),
      [
        T("Paul · 50s CE", "Paulo · Década de 50 d.C."),
        T(
          "Paul recalls meeting James, whom he calls the Lord’s brother.",
          "Paulo conta que conheceu Tiago, a quem chama de irmão do Senhor.",
        ),
      ],
      [
        T("Josephus · 93–94 CE", "Josefo · 93–94 d.C."),
        T(
          "Josephus identifies James through Jesus, whom others called Christ.",
          "Josefo identifica Tiago por sua relação com Jesus, a quem chamavam Cristo.",
        ),
      ],
    )}
    ${comparison(
      "josephus tacitus",
      T(
        "What did later historians report?",
        "O que relataram os historiadores posteriores?",
      ),
      [
        T("Josephus · 93–94 CE", "Josefo · 93–94 d.C."),
        T(
          "Josephus reports the title people used for Jesus.",
          "Josefo registra o título que as pessoas usavam para Jesus.",
        ),
      ],
      [
        T("Tacitus · Early 2nd century", "Tácito · Início do século II"),
        T(
          "Tacitus places the execution of Christus under Pontius Pilate. His source is unknown.",
          "Tácito situa a execução de Christus sob Pôncio Pilatos. Sua fonte é desconhecida.",
        ),
      ],
    )}
    ${comparison(
      "title",
      T("Whom does the title refer to?", "A quem o título se refere?"),
      [
        T("Isaiah 45:1", "Isaías 45,1"),
        T(
          "The Greek text calls Cyrus the anointed one.",
          "O texto grego chama Ciro de ungido.",
        ),
      ],
      [
        T("John 1:41–42", "João 1,41–42"),
        T(
          "Andrew identifies Jesus as the Messiah.",
          "André identifica Jesus como o Messias.",
        ),
      ],
      "parallel",
    )}
    ${comparison(
      "joshua",
      T("Who led Israel in Acts 7:45?", "Quem conduziu Israel em Atos 7,45?"),
      [
        "King James",
        T(
          "“With Jesus” · The Greek name can also mean Joshua.",
          "“With Jesus” · O nome grego também pode indicar Josué.",
        ),
      ],
      [
        "American Standard Version",
        T(
          "“With Joshua” · The referent is the same.",
          "“With Joshua” · A referência continua sendo Josué.",
        ),
      ],
      "parallel",
    )}
    ${comparison(
      "jude",
      T(
        "Whose name did editors print in Jude 5?",
        "Que nome os editores publicaram em Judas 5?",
      ),
      ["Nestle–Aland 27", T("Lord", "Senhor")],
      ["Nestle–Aland 28", T("Jesus", "Jesus")],
      "change",
    )}
    ${comparison(
      "fragment",
      T("How much of John survives?", "Quanto de João sobreviveu?"),
      [
        "P52",
        T(
          "A fragment preserves parts of John 18. Missing letters cannot show how the scribe wrote the name.",
          "Um fragmento preserva partes de João 18. As lacunas não revelam como o copista escreveu o nome.",
        ),
      ],
      [
        T("Sinaiticus · 4th century", "Sinaítico · Século IV"),
        T(
          "A complete New Testament survives in this codex.",
          "Este códice preserva um Novo Testamento completo.",
        ),
      ],
    )}
    <a class="explore-link" href="/bible/translations/christ?usage=el">${T("Compare Messiah and Christ", "Comparar Messias e Cristo")} →</a></section>`;
}

let byDate = true;
function years([start, end]) {
  if (start < 0 && end > 0) return years([start]) + "–" + years([end]);
  const era = start < 0 ? T("BCE", "a.C.") : T("CE", "d.C.");
  return Math.abs(start) + (end ? "–" + Math.abs(end) : "") + " " + era;
}

function bookScale(year, nt) {
  // BCE and CE meet without a year zero.
  return nt ? (100 * (year - 40)) / 80 : (year + 800 - (year > 0 ? 1 : 0)) / 10;
}
function barStyle([a, b], nt) {
  const start = bookScale(a, nt);
  return "left:" + start + "%;width:" + (bookScale(b, nt) - start) + "%";
}

function bookChart(set, code, active, title, parts) {
  const dates = db["book-dates"];
  // A grouped row covers the outer limits of its constituent windows.
  function span(k) {
    const ranges = parts(k).map((p) => dates[p].range);
    return [
      Math.min(...ranges.map((r) => r[0])),
      Math.max(...ranges.map((r) => r[1])),
    ];
  }
  const groups =
    code === "tanakh" && byDate
      ? [{ ...set, books: set.groups.flatMap((g) => g.books) }]
      : set.groups;
  const rows = groups
    .map((group) => {
      const nt = Object.hasOwn(db["books-nt"], group.books[0]);
      const ticks = nt ? [40, 60, 80, 100, 120] : [-800, -600, -400, -200, 1];
      const items = [...group.books];
      if (byDate)
        items.sort(
          (a, b) => span(a)[0] - span(b)[0] || span(a)[1] - span(b)[1],
        );
      return `<div class="book-group" style="--step:${nt ? 25 : 20}%">
      <div class="time-row axis"><strong>${tr(group)}</strong>
      <div>${ticks.map((y) => `<span style="left:${bookScale(y, nt)}%">${y === 1 ? T("1 CE", "1 d.C.") : Math.abs(y)}</span>`).join("")}</div>
      <span>${nt ? T("Years CE", "Anos d.C.") : T("Years BCE", "Anos a.C.")}</span></div>
      ${items
        .map((k) => {
          const r = span(k);
          const label = title(k);
          const names = parts(k).map(title);
          return `<a class="time-row" data-range="${r}" href="/bible/books/${code}/${k}" data-names="${[label, ...names].join("|")}" ${k === active ? 'aria-current="true"' : ""}>
          <span>${label}</span>
          <div class="track" aria-hidden="true"><i style="${barStyle(r, nt)}"></i></div>
          <span>${years(r)}</span></a>`;
        })
        .join("")}</div>`;
    })
    .join("");
  return `<div class="chart-tools"><div>${btn("sortBooks:date", T("By date", "Por data"), byDate)}${btn("sortBooks:order", T("Book order", "Na coleção"), !byDate)}</div>
    <input id="find-book" type="search" autocomplete="off" placeholder="${T("Find a book", "Buscar livro")}" aria-label="${T("Find a book", "Buscar livro")}"></div>
    <div class="book-scroll" data-collection="${code}" tabindex="0" role="region" aria-label="${T("Estimated dates of composition", "Datas estimadas de composição")}">${rows}
    <p hidden role="status">${T("No match in this collection.", "Nenhum resultado nesta coleção.")}</p></div>`;
}
function filterBooks(query) {
  const fold = (s) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();
  const q = fold(query);
  let matches = 0;
  document.querySelectorAll(".book-group").forEach((g) => {
    for (const a of g.querySelectorAll("a")) {
      const [unit, ...parts] = a.dataset.names.split("|");
      const i = parts.findIndex((p) => fold(p).includes(q));
      a.hidden = !fold(unit).includes(q) && i < 0;
      if (!a.hidden) matches++;
      const part = parts.length > 1 && i >= 0 && !fold(unit).includes(q);
      const path = a.pathname.split("/").slice(0, 5).join("/");
      const key = db.collections.joined[path.split("/")[4]]?.parts[i];
      a.href = part ? path + "/" + key : path;
      a.firstElementChild.textContent = part ? parts[i] + " · " + unit : unit;
      if (parts.length > 1) {
        const r = part
          ? db["book-dates"][key].range
          : a.dataset.range.split(",").map(Number);
        a.lastElementChild.textContent = years(r);
        a.querySelector("i").style.cssText = barStyle(r, false);
      }
    }
    g.hidden = !g.querySelector("a:not([hidden])");
  });
  $(".book-scroll p").hidden = !!matches;
  $(".book-scroll").scrollTop = 0;
}
function locateBook() {
  const scroller = $(".book-scroll"),
    item = $(".book-group [aria-current]");
  if (!item) return;
  const y =
    item.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
  if (y < 45 || y + item.offsetHeight > scroller.clientHeight)
    scroller.scrollTop += y - scroller.clientHeight / 2;
}

function bookTrail(key) {
  const { volumes, notes, events } = db["book-evidence"];
  const v = Object.values(volumes).find((v) => v.folios[key]);
  const leaf = v.folios[key];
  const codex = {
    range: [401, 500],
    date: { en: "5th century CE", pt: "Século V d.C." },
    kind: "copy",
    en:
      "A Greek copy survives in Codex Alexandrinus. " + (notes[key]?.en || ""),
    pt:
      "O Códice Alexandrino preserva uma cópia em grego. " +
      (notes[key]?.pt || ""),
    sources: [
      {
        url: v.url,
        title:
          "British Library · " +
          v.title +
          ", " +
          (leaf.includes("–") ? "ff. " : "f. ") +
          leaf,
      },
    ],
  };
  const labels = {
    composition: T("Estimated composition", "Composição estimada"),
    copy: T("Surviving copy", "Cópia preservada"),
    carbon: T("Radiocarbon", "Carbono-14"),
    list: T("Book list", "Lista de livros"),
    translation: T("Translation", "Tradução"),
    decree: T("Council decree", "Decreto conciliar"),
  };
  const history = events
    .filter((e) => e.books.includes(key))
    .concat(codex)
    .sort((a, b) => a.range[0] - b.range[0]);
  const rows = [{ ...db["book-dates"][key], kind: "composition" }, ...history];
  const date = (e) => (e.date ? tr(e.date) : years(e.range));
  const title = (e) => (e.label ? tr(e.label) : labels[e.kind]);
  const picker = (selected, label) =>
    `<select aria-label="${label}">${rows
      .map(
        (r, i) =>
          `<option value="${i}" ${i === selected ? "selected" : ""}>${date(r)} · ${title(r)}</option>`,
      )
      .join("")}</select>`;
  return `<div class="book-trail"><h3>${T("Compare historical records", "Comparar registros históricos")}</h3>
    <div class="record-selectors">${picker(0, T("First record", "Primeiro registro"))}${picker(1, T("Second record", "Segundo registro"))}</div>
    <div class="then-now parallel">${rows
      .map(
        (
          e,
          i,
        ) => `<div data-record="${i}" class="stage ${e.kind}" ${i > 1 ? "hidden" : ""}>
      <div class="moment">${date(e)}</div><b>${title(e)}</b><p>${tr(e)}</p>${citations(e)}</div>`,
      )
      .join("")}</div></div>`;
}
function bindBookTrail() {
  const panel = $(".book-trail");
  if (!panel) return;
  const pickers = [...panel.querySelectorAll("select")],
    grid = panel.querySelector(".then-now");
  const stages = [...grid.children];
  function update() {
    const indices = pickers.map((s) => s.selectedIndex);
    pickers.forEach((s, i) =>
      [...s.options].forEach((o, j) => (o.disabled = j === indices[1 - i])),
    );
    stages.forEach((el, i) => (el.hidden = !indices.includes(i)));
    grid.prepend(...indices.map((i) => stages[i]));
  }
  pickers.forEach((s) => (s.onchange = update));
  update();
}

function books() {
  const { sets, joined, notes } = db.collections;
  const records = { ...db["books-ot"], ...db["books-nt"] };
  const [, requested, id, sub] = Site.parts();
  const code = Object.hasOwn(sets, requested) ? requested : "tanakh";
  const set = sets[code];
  const units = (s) => s.groups.flatMap((g) => g.books);
  const names = units(set);
  const active = names.includes(id) ? id : names[0];
  const parts = (key) => joined[key]?.parts || [key];
  const key = parts(active).includes(sub) ? sub : parts(active)[0];
  const record = records[key];
  const title = (k) => tr(joined[k] || records[k]);
  const chip = (path, label, selected) =>
    '<a href="/bible/books/' +
    path.replace(/\/(\w+)\/\1$/, "/$1") +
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
    ps: "/bible/manuscripts/psalm-110",
    gal: "/bible/evidence",
    john: "/bible/evidence",
    jude: "/bible/evidence",
    acts: "/bible/evidence",
    "1thess": "/bible/evidence",
    mark: "/bible/manuscripts",
  }[key];
  return `<div class="block books-top"><div class="book-heading"><h1>${T("Books and authors", "Livros e autores")}</h1><a class="map-preview" href="/bible/connections"><img src="assets/map-preview.png" width="92" height="52" alt=""><span>${T("Cross-references", "Referências cruzadas")} →</span></a></div>
${subviews(true, key)}
<p class="lead">${T("Select a book to compare its traditional author with the evidence for when it was written, copied and accepted as Scripture.", "Escolha um livro para comparar a autoria tradicional com as evidências de quando foi escrito, copiado e aceito como Escritura.")}</p>
<div class="shelf">${links.join("")}</div></div>
<section class="library"><div class="index">${bookChart(set, code, active, title, parts)}
<details class="reading-key"><summary>${T("How to read the dates", "Como interpretar as datas")}</summary><p>${T("Each bar shows one scholarly estimate for a book or a layer of it. Overlapping ranges leave the order open. A short bar can appear as a dot. The New Testament uses a closer scale.", "Cada barra mostra uma estimativa de pesquisadores para um livro ou uma de suas camadas. Intervalos sobrepostos deixam a ordem em aberto. Uma barra curta pode aparecer como um ponto. A escala muda no Novo Testamento.")}</p><p>${T("A grouped book spans the estimates for its parts. Select a part to check its own dates. Copies and lists are selected examples. A list shows what one community recognized at that time. Earlier acceptance is possible.", "Um livro agrupado abrange as estimativas das partes. Selecione uma delas para ver suas datas. As cópias e listas são exemplos. Cada lista mostra o que uma comunidade reconhecia na época. A aceitação pode ser anterior.")}</p></details>
<details class="reading-key"><summary>${T("About this collection", "Sobre esta coleção")}</summary><p>${tr(set.about)}</p>${refs(set.sources)}</details></div>
<article id="book-detail"><button class="back-index" data-act="backIndex">↑ ${T("All books", "Todos os livros")}</button><h2>${tr(record)}</h2>
<p>${tr(record.about)}</p>
<div class="byline"><strong>${T("Traditional attribution", "Atribuição tradicional")}</strong> · ${tr(db.authors[key].name)}
<p>${tr(db.authors[key].assessment)}</p>
<a class="explore-link book-writer" href="/bible/authors/${key}">${T("Authorship evidence", "Evidências de autoria")} →</a>
</div>
${Object.hasOwn(db.openings[key], "KJV") ? `<a class="explore-link" href="/bible/connections/${key}">${T("Map cross-references", "Mapear referências cruzadas")} →</a>` : ""}
${split}
${bookTrail(key)}
<h3>${T("Where this book appears", "Onde o livro aparece")}</h3>
<div class="positions">${positions.join("")}</div>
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
      <a class="fragment" aria-haspopup="dialog" href="${page.image}" target="_blank" rel="noopener" aria-label="${T("Open complete page", "Abrir página inteira")} · ${label}" style="aspect-ratio:${w}/${h}">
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
