"use strict";
function bindDirectory(T) {
  const input = document.getElementById("find-page");
  input.hidden = false;
  input.placeholder = T("Find a page", "Buscar página");
  input.setAttribute("aria-label", input.placeholder);
  const fold = (s) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  const groups = [...document.querySelectorAll(".page-list details")].map(
    (group) => [
      group,
      [...group.querySelectorAll("a")].map((a) => [a, fold(a.textContent)]),
    ],
  );
  input.oninput = () => {
    const q = fold(input.value.trim());
    for (const [group, entries] of groups) {
      let any = false;
      for (const [a, text] of entries) {
        const show = text.includes(q);
        if (a.hidden === show) a.hidden = !show;
        any ||= show;
      }
      group.hidden = !any;
      group.open = !!q && any;
    }
  };
}

// Both the site builder and the browser use these views. The book selector
// stays independent of the two research libraries.
const Portal = (() => {
  function header(T, path) {
    const tabs = [
      ["/constitution", T("Countries", "Países")],
      ["/constitution/compare", T("Compare", "Comparar")],
      ["/constitution/correlation", T("Correlation", "Correlação")],
      ["/constitution/scenarios", T("Scenarios", "Cenários")],
      ["/constitution/quiz", T("Quiz", "Quiz")],
      ["/constitution/origins", T("Origins", "Origens")],
      ["/constitution/method", T("Method", "Método")],
    ];
    const active = tabs.some(([url]) => url === path) ? path : "/constitution";
    const nav = path.startsWith("/constitution")
      ? `<nav aria-label="${T("Constitution", "Constituição")}">${tabs.map(([url, label]) => `<a href="${url}"${url === active ? ' class="on" aria-current="page"' : ""}>${label}</a>`).join("")}</nav>`
      : "";

    return `<div class="bar"><a href="/" class="brand"><img alt="" src="/assets/babel.svg">Babel</a>${nav}
      <div class="right"><button data-language="en" class="${T("on", "")}" aria-pressed="${T(true, false)}">EN</button>
      <span>/</span><button data-language="pt" class="${T("", "on")}" aria-pressed="${T(false, true)}">PT-BR</button>
      ${Theme.control(T("Dark mode", "Modo escuro"))}</div></div>`;
  }
  function home(T) {
    return `<h1 class="visually-hidden">${T("Babel - analyze how important texts for society have changed over time", "Babel - analise como textos importantes para a sociedade mudaram ao longo do tempo")}</h1>
    <div class="collections">${[
      ["constitution", T("Constitution", "Constituição")],
      ["bible", T("Bible", "Bíblia")],
    ]
      .map(
        ([key, title]) =>
          `<a class="volume" href="/${key}">
        <img src="/assets/${key}.webp" width="1254" height="1254" alt="">
        <span>${title}<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12h16m-7-7 7 7-7 7"/></svg></span>
    </a>`,
      )
      .join("")}</div>`;
  }
  function start() {
    const local = location.protocol === "file:";
    const q = new URLSearchParams(location.search);
    const path = local
      ? location.pathname.endsWith("/constitution.html")
        ? q.get("page") || "/constitution"
        : "/"
      : location.pathname;
    function migrate() {
      const fragment = location.hash.replace(/^#\/?/, "");
      const old =
        /^(translations|manuscripts|books|authors|evidence|origins|sources|prayers|homily|church|religions|connections|interpret)(\/|$)/;
      if (fragment === "pages" && !local) {
        location.replace("/pages" + location.search);
        return true;
      }
      if (
        old.test(fragment) ||
        q.has("editions") ||
        q.has("topic") ||
        (local && old.test(q.get("page")?.slice(1)))
      ) {
        if (local && q.has("page") && old.test(q.get("page").slice(1)))
          q.set("page", "/bible" + q.get("page"));
        location.replace(
          (local ? "bible.html" : "/bible") +
            (q.size ? "?" + q : "") +
            location.hash,
        );
        return true;
      }
    }
    if (path === "/") {
      if (migrate()) return;
      window.addEventListener("hashchange", migrate);
    }
    let lang = /^pt(-|$)/i.test(initialLanguage()) ? "pt" : "en";
    const T = (en, pt) => (lang === "en" ? en : pt);
    const main = document.querySelector("main");
    const directory = document.getElementById("pages-link");
    function links() {
      if (local) {
        for (const img of document.querySelectorAll('img[src^="/assets/"]'))
          img.src = img.getAttribute("src").slice(1);
        for (const a of document.querySelectorAll('a[href^="/"]')) {
          const [to, anchor] = a.getAttribute("href").split("#");
          a.href = to.startsWith("/assets/")
            ? to.slice(1)
            : to === "/"
              ? "index.html"
              : to === "/bible"
                ? "bible.html"
                : "constitution.html?page=" +
                  encodeURIComponent(to.split("?")[0]) +
                  (to.includes("?") ? "&" + to.split("?")[1] : "");
          if (anchor) a.hash = anchor;
        }
      }
      if (q.has("lang") && path !== "/pages")
        for (const a of document.querySelectorAll("a[href]")) {
          const url = new URL(a.href);
          if (url.origin === location.origin && !a.hash) {
            url.searchParams.set("lang", lang);
            a.href = url.href;
          }
        }
    }
    function draw() {
      document.documentElement.lang = T("en", "pt-BR");
      document.querySelector("header").innerHTML = header(T, path);
      if (path === "/pages") bindDirectory(T);
      else if (path === "/") main.innerHTML = home(T);
      else {
        main.innerHTML = Constitution.view(path, T);
        Constitution.bind(T, links);
      }
      directory.hidden = local;
      directory.textContent = T("All pages", "Todas as páginas");
      document.getElementById("created").textContent = T(
        "Created by",
        "Criado por",
      );
      links();
    }
    document.addEventListener("click", (e) => {
      if (e.target.closest("#theme-switch")) return Theme.toggle();
      const choice = e.target.closest("[data-language]")?.dataset.language;
      if (!choice || choice === lang) return;
      lang = choice;
      try {
        localStorage.setItem("babel-language", lang);
      } catch {}
      if (!local && q.has("lang")) {
        const current = new URLSearchParams(location.search);
        current.set("lang", lang);
        history.replaceState(null, "", "?" + current + location.hash);
      }
      const filter = document.querySelector("#country-search, #find-page");
      const value = filter?.value;
      const sort = document.getElementById("event-order")?.value;
      draw();
      if (value) {
        const input = document.getElementById(filter.id);
        input.value = value;
        input.oninput();
      }
      if (sort) {
        const order = document.getElementById("event-order");
        order.value = sort;
        order.onchange();
      }
    });
    draw();
    // Browsers restore form values after pageshow without firing input or change.
    window.addEventListener("pageshow", () => {
      setTimeout(() => {
        document.querySelector("#country-search, #find-page")?.oninput();
        document.getElementById("event-order")?.onchange();
      }, 0);
    });
  }
  return { header, home, start };
})();
if (typeof window.document !== "undefined") Portal.start();
