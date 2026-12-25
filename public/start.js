"use strict";
function bindDirectory() {
  const input = $("#find-page");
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
document.addEventListener("input", (e) => {
  if (e.target.id === "find-book") filterBooks(e.target.value);
});
document.addEventListener("click", (e) => {
  const book = e.target.closest(".book-group a");
  if (book && book.getAttribute("href") === Site.path() && innerWidth <= 700)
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
function onPageChange(previous) {
  Site.remember?.();
  render();
  if (page() === "authors" && Site.parts()[1]) {
    if (innerWidth <= 700) $("#author-detail").scrollIntoView();
    else if (previous[0] !== "authors") window.scrollTo(0, 0);
    else $(".author-columns").scrollIntoView({ block: "nearest" });
    return;
  }
  if (page() === "books" && Site.parts()[2]) {
    const switched =
      previous[0] === "books" &&
      (previous[1] || "tanakh") !== $(".book-scroll").dataset.collection;
    if (innerWidth <= 700)
      $(switched ? ".shelf" : "#book-detail").scrollIntoView({
        block: "start",
      });
    else $(".shelf").scrollIntoView({ block: "nearest" });
  } else window.scrollTo(0, 0);
}
window.addEventListener("resize", () => {
  if ($(".diagram")) {
    $(".diagram").outerHTML = diagram();
    draw();
  }
});
// Keep the root favicon stable when moving into a nested directory with pushState.
if (!Site.local)
  document.querySelector('link[rel="icon"]').href = "/assets/babel.svg";
Site.migrate();
Site.bind();
render();
document.fonts.ready.then(() => {
  draw();
  if (location.hash) {
    document.getElementById(location.hash.slice(1))?.scrollIntoView();
    return;
  }
  if (
    page() === "authors" &&
    innerWidth <= 700 &&
    Site.parts()[1] &&
    !window.scrollY
  )
    $("#author-detail").scrollIntoView();
  if (
    innerWidth <= 700 &&
    page() === "books" &&
    Site.parts()[2] &&
    !window.scrollY
  )
    $("#book-detail").scrollIntoView();
});
