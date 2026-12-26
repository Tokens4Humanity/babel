"use strict";

const Authorship = (() => {
  const text = (k) => tr(db["books-ot"][k] || db["books-nt"][k]);
  const fold = (s) =>
    s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  function html() {
    const records = db.authors;
    const requested = Site.parts()[1];
    const key = Object.hasOwn(records, requested) ? requested : "matt";
    const item = records[key];
    const labels = [
      ["tradition", T("Traditional attribution", "Atribuição tradicional")],
      ["text", T("What the text says", "O que o texto diz")],
      [
        "assessment",
        T("What researchers infer", "O que os pesquisadores inferem"),
      ],
    ];
    const search = T("Find a book or author", "Buscar livro ou autor");
    return `<section class="block authors">
      <h1>${T("Books and authors", "Livros e autores")}</h1>
      ${subviews(true, key)}
      <p class="lead">${T("A book can carry the name of a prophet, a teacher or a central character. Compare that tradition with clues left by writers and editors.", "Um livro pode levar o nome de um profeta, de um mestre ou de um personagem central. Compare essa tradição com as pistas deixadas por autores e editores.")}</p>
      <div class="author-columns">
        <div class="author-index">
          <input type="search" id="find-author" aria-label="${search}" placeholder="${search}" autocomplete="off">
          <div class="author-columns-label"><span>${T("Book", "Livro")}</span><span>${T("Attributed to", "Atribuído a")}</span></div>
          <div class="author-list" tabindex="0" role="region" aria-label="${search}">
          ${Object.entries(records)
            .map(
              ([id, row]) =>
                `<a href="/bible/authors/${id}" ${key === id ? 'aria-current="true"' : ""}><span>${text(id)}</span><span>${tr(row.name)}</span></a>`,
            )
            .join("")}
          <p hidden role="status">${T("No matching book or attribution.", "Nenhum livro ou atribuição encontrado.")}</p>
          </div>
        </div>
        <article id="author-detail">
          <button class="back-index" id="author-back">↑ ${T("All books", "Todos os livros")}</button>
          <div class="book-heading"><h2>${text(key)}</h2><a href="/bible/books/catholic/${key}">${T("Book timeline", "Cronologia")} · ${years(db["book-dates"][key].range)} →</a></div>
          ${labels.map(([field, label]) => `<h3>${label}</h3><p>${tr(item[field])}</p>`).join("")}
          <div class="author-sources"><h3>${T("Sources", "Fontes")}</h3>${refs(item.sources)}</div>
          ${Object.hasOwn(db.openings[key], "KJV") ? `<a class="explore-link" href="/bible/connections/${key}">${T("Explore cross-references", "Explorar referências cruzadas")} →</a>` : ""}
        </article>
      </div>
    </section>`;
  }
  function bind(prior) {
    const search = $("#find-author");
    const panel = $(".author-list");
    const selected = panel.querySelector("[aria-current]");
    const links = [...panel.querySelectorAll("a")];
    function filter() {
      const q = fold(search.value);
      for (const row of links)
        row.hidden = ![...row.children].some((el) =>
          fold(el.textContent).includes(q),
        );
      panel.querySelector("p").hidden = links.some((a) => !a.hidden);
      panel.scrollTop = 0;
    }
    search.oninput = filter;
    search.onkeydown = (e) => {
      if (e.key === "Enter") panel.querySelector("a:not([hidden])")?.click();
    };
    if (prior?.query) {
      search.value = prior.query;
      filter();
      if (selected.hidden) {
        search.value = "";
        filter();
      }
    }
    panel.scrollTop = prior?.y || 0;
    const offset =
      selected.getBoundingClientRect().top - panel.getBoundingClientRect().top;
    if (offset < 0 || offset + selected.offsetHeight > panel.clientHeight)
      panel.scrollTop += offset - panel.clientHeight / 2;
    selected.onclick = () => {
      if (innerWidth <= 700) $("#author-detail").scrollIntoView();
    };
    $("#author-back").onclick = () => {
      $(".author-index").scrollIntoView();
    };
  }
  return { html, bind };
})();
