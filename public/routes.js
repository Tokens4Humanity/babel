"use strict";
const Site = (() => {
  const local = location.protocol === "file:";
  const origin = "https://babel.tokens4humanity.com";
  const roots =
    /^\/(?:translations|manuscripts|books|authors|evidence|origins|sources|prayers|homily|church|religions|connections|interpret|pages)(?:\/|$)/;
  const seeIds = new Map();
  const see = window.BABEL["church-atlas"].rows.map((row, i) => {
    const key = JSON.stringify(row);
    if (!seeIds.has(key)) seeIds.set(key, i);
    return seeIds.get(key);
  });
  const bible = /^\/bible(?:\/|$)/;
  const path = () =>
    local
      ? history.state?.babel ||
        new URLSearchParams(location.search).get("page") ||
        "/bible"
      : location.pathname;
  const split = (url) =>
    url
      .replace(/^\/bible(?=\/|$)/, "")
      .slice(1)
      .split("/");
  const parts = () => split(path());
  const asset = (name) => (local ? "" : "/") + name;
  const resources = (html) =>
    local ? html : html.replace(/(src|href)="assets\//g, '$1="/assets/');
  const topic = (key) =>
    key === "hell" ? "/bible" : "/bible/translations/" + key;
  const witness = (id) =>
    id === "mark-16-8" ? "/bible/manuscripts" : "/bible/manuscripts/" + id;
  function verse(ref) {
    return window.BABEL.interpretations.cases.some((x) => x.refs.includes(ref))
      ? "/bible/interpret/" + ref.replaceAll(".", "/")
      : "/bible/interpret?verse=" + encodeURIComponent(ref);
  }
  const filters = ["chapter", "verse", "to", "position", "rating", "until"];
  function map(book, ...values) {
    const params = new URLSearchParams();
    filters.forEach((key, i) => {
      if (values[i]) params.set(key, values[i]);
    });
    return (
      "/bible/connections" +
      (book && book !== "all" ? "/" + book : "") +
      (params.size ? "?" + params : "")
    );
  }
  const params = () =>
    new URLSearchParams(
      local ? history.state?.search || location.search : location.search,
    );
  // A fragment never reaches the server. Migrate only known legacy routes on the old homepage.
  function migrate() {
    if (path() !== "/bible" || (local && history.state?.babel)) return false;
    const dest = "/" + location.hash.slice(1).replace(/^\//, "");
    const q = params();
    const legacy =
      roots.test(dest) && /^\/[\w./-]+$/.test(dest) && !dest.includes("..");
    if (!legacy && (location.hash || !q.has("topic"))) return false;
    const [section, id, sub, part, ...rest] = dest.slice(1).split("/");
    let next = legacy ? dest : "/";
    if (next === "/" || next === "/translations") {
      const k = q.get("topic");
      next = Object.hasOwn(window.BABEL.lexicon, k) ? topic(k) : "/bible";
    }
    if (section === "church" && id === "see" && Number.isInteger(see[sub]))
      next = "/church/see/" + see[sub];
    if (section === "connections") next = map(id, sub, part, ...rest);
    if (section === "interpret" && id) next = verse([id, sub, part].join("."));
    if (section === "books" && sub && sub === part)
      next = "/books/" + id + "/" + sub;
    if (section === "church" && id === "history" && part === "new")
      next =
        "/church/history" + (sub === "all" ? "" : "/" + sub) + "?order=new";
    if (next === "/homily/order") next = "/homily";
    if (next === "/homily/texts") next = "/homily/history";
    if (next === "/prayers/pater") next = "/prayers";
    if (next === "/translations/hell") next = "/bible";
    if (next === "/church/chart/world") next = "/church";
    write(bible.test(next) ? next : "/bible" + next, true);
    return true;
  }
  function write(destination, replace = false) {
    const url = new URL(destination, origin);
    if (url.origin !== origin || !bible.test(url.pathname)) return;
    for (const key of [
      "lang",
      "editions",
      ...(params().has("topic") ? ["usage"] : []),
    ]) {
      const current = params().get(key);
      if (current && !url.searchParams.has(key))
        url.searchParams.set(key, current);
    }
    const method = replace ? "replaceState" : "pushState";
    if (local) history[method]({ babel: url.pathname, search: url.search }, "");
    else history[method](null, "", url.pathname + url.search + url.hash);
    Site.remember?.();
  }
  function visit(to) {
    const old = parts();
    write(to);
    onPageChange(old);
  }
  function bind() {
    let last;
    document.addEventListener("click", (e) => {
      const a = e.target.closest('a[href^="/"]');
      if (
        !a ||
        e.defaultPrevented ||
        e.button ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey ||
        a.target ||
        a.hasAttribute("download")
      )
        return;
      const to = a.getAttribute("href");
      if (!bible.test(a.pathname)) return;
      if (a.hash) return;
      e.preventDefault();
      if (
        to !== path() ||
        location.hash ||
        [...params().keys()].some(
          (k) => !["lang", "editions", "page"].includes(k),
        )
      )
        visit(to);
    });
    window.addEventListener("popstate", () => {
      const old = split(last.split("?")[0]);
      if (migrate() || path() + "?" + params() !== last) onPageChange(old);
    });
    const remember = () => {
      last = path() + "?" + params();
    };
    Site.remember = remember;
    remember();
  }
  return {
    see,
    path,
    parts,
    write,
    visit,
    asset,
    resources,
    origin,
    topic,
    witness,
    verse,
    map,
    filters,
    params,
    migrate,
    bind,
    local,
  };
})();
