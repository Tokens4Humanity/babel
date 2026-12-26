// Build the same page content used by the browser, without loading the interactive controls.
import {
  readFileSync,
  writeFileSync,
  existsSync,
  mkdirSync,
  unlinkSync,
} from "node:fs";
import { dirname } from "node:path";
import { createContext, runInContext } from "node:vm";
import assert from "node:assert/strict";
const check = process.argv.includes("--check");
const read = (file) => readFileSync(file, "utf8");
const template = read("scripts/page.html");
const sharedTemplate = template.replace(
  /<!-- bible -->[\s\S]*?<!-- \/bible -->/,
  `<link rel="stylesheet" href="/portal.css" />
    <script defer src="/portal.js"></script>`,
);
const constitutionTemplate = sharedTemplate.replace(
  '<script defer src="/portal.js">',
  `<script defer src="/chronology.js"></script>
    <script defer src="/constitution.js"></script>
    <script defer src="/portal.js">`,
);
// Offline navigation uses one HTML entry. Online pages only need their own data.
const scoreScripts = [
  "characteristics",
  "scope",
  "correlation",
  "indicators",
  "comparison",
];
const trackerScripts = ["changes", "amendments", "tracker"];
function lawTemplate(path) {
  const part = path.split("/")[2];
  const files = [...scoreScripts];
  if (!part || Object.hasOwn(env.window.Constitutions, part))
    files.push(...trackerScripts);
  if (!part || part === "quiz") files.push("quiz");
  if (!part || part === "scenarios") files.push("trajectories", "scenarios");
  return constitutionTemplate.replace(
    '<script defer src="/portal.js"></script>',
    [...files, "portal"]
      .map((key) => `<script defer src="/${key}.js"></script>`)
      .join("\n    "),
  );
}
const config = JSON.parse(read("wrangler.jsonc"));
assert.equal(config.assets.html_handling, "drop-trailing-slash");
assert.equal(config.assets.not_found_handling, "none");
assert.equal(config.build.command, "node scripts/pages.mjs");
assert.match(read("public/llms.txt"), /sitemap\.xml/);
assert.match(read("public/llms.txt"), /node scripts\/pages\.mjs --check/);
const location = new URL("https://babel.tokens4humanity.com/");
const env = createContext({
  window: { addEventListener() {} },
  location,
  URL,
  URLSearchParams,
  innerWidth: 1280,
  navigator: { language: "en" },
  document: {
    addEventListener() {},
    documentElement: { dataset: {} },
    getElementById: () => null,
  },
});
const run = (code, filename) => runInContext(code, env, { filename });
for (const [, file] of template.matchAll(/<script[^>]+src="\/([^"]+)"/g)) {
  if (file === "start.js") continue;
  run(read("public/" + file), file);
}
for (const file of [
  "portal.js",
  "chronology.js",
  "constitution.js",
  ...[...scoreScripts, ...trackerScripts].map((key) => key + ".js"),
  "trajectories.js",
  "scenarios.js",
  "quiz.js",
  "personnel.js",
  "verse-index.js",
  "reader-KJV.js",
])
  run(read("public/" + file), file);
const {
  db,
  Site,
  sections,
  Organization,
  Interpret,
  headerHTML,
  pageHTML,
  applyRoute,
  metadata,
} = run(
  "({db,Site,sections,Organization,Interpret,headerHTML,pageHTML,applyRoute,metadata})",
);
const { Portal, Constitution, T } = run("({Portal,Constitution,T})");
const refresh = process.argv[2] === "--refresh" && process.argv[3];
if (refresh) {
  env.window.PERSONNEL = JSON.parse(read(refresh + "/records.json"));
}
const model = Organization.build();
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const routes = new Set(Object.keys(sections));
const add = (p) => routes.add(p);
for (const key of Object.keys(env.window.Constitutions))
  add("/constitution/" + key);
for (const key of Object.keys(db.lexicon)) add(Site.topic(key));
for (const w of db.witnesses) add(Site.witness(w.id));
for (const key of Object.keys(db.authors)) add("/bible/authors/" + key);
for (const [code, set] of Object.entries(db.collections.sets)) {
  const base = "/bible/books/" + code;
  add(base);
  for (const id of set.groups.flatMap((g) => g.books)) {
    add(base + "/" + id);
    for (const key of db.collections.joined[id]?.parts || [])
      add(base + "/" + id + "/" + key);
  }
}
for (const p of [...db["prayers-devotion"], ...db["prayers-liturgy"]])
  if (p.id !== "pater") add("/bible/prayers/" + p.id);
for (const c of db.interpretations.cases)
  for (const ref of c.refs) add(Site.verse(ref));
for (const key of env.window.verseIndex.order) add("/bible/connections/" + key);
for (const row of db.lineages) add("/bible/religions/" + row.id);
for (const row of db["church-history"])
  add("/bible/church/history/" + row.topic);
for (const p of db["church-parishes"]) add("/bible/church/parish/" + p.id);
for (const g of model.groups.values())
  if (g !== model.root) add("/bible/church/chart/" + g.id);
for (const p of model.people.values()) add("/bible/church/person/" + p.key);
for (const i of Site.see) add("/bible/church/see/" + i);
const urls = [...routes].sort();
const pages = new Map(),
  titles = new Map(),
  descriptions = new Map();
for (const path of urls) {
  assert(/^\/(?:[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*)?$/.test(path), path);
  location.pathname = path;
  const info = metadata(model);
  assert(
    info?.title && info.description && info.url === Site.origin + path,
    "Missing metadata " + path,
  );
  for (const [index, value] of [
    [titles, info.title],
    [descriptions, info.description],
  ]) {
    assert(
      !value.includes("undefined") && !value.includes("[object Object]"),
      path + " " + value,
    );
    if (index.has(value))
      console.log("Duplicate", path, index.get(value), value);
    index.set(value, path);
  }
  pages.set(path, info);
}
console.log(
  pages.size,
  "pages",
  titles.size,
  "titles",
  descriptions.size,
  "descriptions",
);
assert.equal(titles.size, pages.size);
assert.equal(descriptions.size, pages.size);
function directory() {
  const groups = new Map([
    ["Babel", []],
    ["Constitution", []],
    ["Bible", []],
  ]);
  for (const [path, info] of pages) {
    if (path === "/pages") continue;
    const name = ["/", "/bible", "/constitution"].includes(path)
      ? "Babel"
      : path.startsWith("/constitution/")
        ? "Constitution"
        : path.startsWith("/bible/religions/")
          ? "Religions"
          : path.startsWith("/bible/church/person/")
            ? "People"
            : path.startsWith("/bible/church/chart/")
              ? "Organization chart"
              : path.startsWith("/bible/church/see/")
                ? "Dioceses and jurisdictions"
                : path.startsWith("/bible/church/parish/")
                  ? "Parishes"
                  : path.startsWith("/bible/church/")
                    ? "Church"
                    : path.startsWith("/bible/books/")
                      ? "Books"
                      : path.startsWith("/bible/authors/")
                        ? "Authors"
                        : path.startsWith("/bible/connections/")
                          ? "Cross-references"
                          : "Bible";
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push([info.title.replace(/ \| Babel$/, ""), path]);
  }
  return `<section class="block page-list"><h1><span lang="en">All pages</span><span lang="pt">Todas as páginas</span></h1>
   <input id="find-page" type="search" aria-label="Find a page" placeholder="Find a page" hidden>
   ${Array.from(
     groups,
     ([name, list]) =>
       `<details><summary><span lang="en">${name}</span><span lang="pt">${{ Religions: "Religiões", Bible: "Bíblia", Constitution: "Constituição", Babel: "Babel", People: "Pessoas", "Organization chart": "Organograma", "Dioceses and jurisdictions": "Dioceses e jurisdições", Parishes: "Paróquias", Church: "Igreja", Books: "Livros", Authors: "Autores", "Cross-references": "Referências cruzadas" }[name]}</span></summary><div>${list
         .sort(([a], [b]) => a.localeCompare(b, "en"))
         .map(([label, url]) => `<a href="${url}">${esc(label)}</a>`)
         .join("")}</div></details>`,
   ).join("")}
   <p><a href="/sitemap.xml">sitemap.xml</a></p></section>`;
}
const groupLink = (g) =>
  `<a href="${g === model.root ? "/bible/church" : "/bible/church/chart/" + g.id}">${esc(g.name)}</a>`;
const personLink = (p) =>
  `<a href="/bible/church/person/${p.key}">${esc(p.name)}</a>`;
function organization(view, id) {
  if (view === "person") {
    const p = model.people.get(id);
    return (
      Organization.biography(p) +
      (p.branches || [])
        .map(
          (g) =>
            `<h3>${esc(g.name)}</h3><div class="refs">${g.team.map(personLink).join("")}${g.children.map(groupLink).join("")}</div>`,
        )
        .join("")
    );
  }
  if (view === "changes")
    return env.window.PERSONNEL.changes
      .slice(0, 40)
      .map((e) => `<h2>${esc(e.person)}</h2>` + Organization.movement(e))
      .join("");
  const g = model.groups.get(id) || model.root;
  const note = Organization.context(g);
  const details =
    note && !g.eastern
      ? `<details><summary>About ${esc(g.name)}</summary>${note}</details>`
      : note;
  return `<h2>${esc(g.name)}</h2>${details}
 <p>${g.parent ? groupLink(g.parent) : personLink(model.people.get("bprevost"))}</p>
 <div class="refs">${(g.units || g.children).map(groupLink).join("")}${g.people.map(personLink).join("")}</div>`;
}
function content(path, info) {
  const [section, view, id] = Site.parts();
  if (path === "/") return Portal.home(T);
  if (path === "/pages") return directory();
  if (section === "constitution") return Constitution.view(path, T);
  let body = pageHTML();
  if (path === "/bible/church/coverage") {
    const fallback = JSON.parse(
      read("public/parish-pack.js").slice("window.PARISH_PACK=".length, -2),
    );
    const totals = new Map();
    for (const [k, , , , , staff] of fallback.rows) {
      if (!totals.has(k)) totals.set(k, [0, 0]);
      const n = totals.get(k);
      n[0]++;
      if (staff.length) n[1]++;
    }
    const grid = fallback.units
      .filter((u) => totals.has(u.id))
      .map((u) => {
        const [all, named] = totals.get(u.id);
        const label = esc([u.name, u.country].filter(Boolean).join(" · "));
        const route = "/bible/church/chart/" + u.id;
        return `<li>${pages.has(route) ? `<a href="${route}">${label}</a>` : label} · ${named} of ${all} with named clergy</li>`;
      })
      .join("");
    return body.replace(
      "</section>",
      `<noscript><h3>Offline edition · ${fallback.checkedAt.slice(0, 10)}</h3><ul>${grid}</ul></noscript></section>`,
    );
  }
  if (section === "church") {
    if (body.includes('id="organization"')) {
      // Keep the live total on the overview. Repeating it on every profile
      // would invalidate thousands of unchanged pages on a single appointment.
      body = (
        path === "/bible/church"
          ? body.replace(
              '<b id="num-names">…</b>',
              `<b id="num-names">${model.people.size.toLocaleString("en-US")}</b>`,
            )
          : body.replace(/<span><b id="num-names">…<\/b>[^<]+<\/span>/, "")
      ).replace(
        /<div id="organization"[^>]*>[^<]*<\/div>/,
        () => `<div id="organization">${organization(view, id)}</div>`,
      );
    } else if (view === "history" && id) {
      body = body.replace(
        /<div data-topic="([^"]+)">[\s\S]*?<\/article><\/div>/g,
        (html, key) => (key === id ? html : ""),
      );
    } else if (["curia", "east"].includes(view)) {
      body += db[view]
        .map(
          (x) =>
            `<article><h2>${esc(x.name.en)}</h2><p>${esc(x.text.en)}</p></article>`,
        )
        .join("");
    }
  }
  if (section === "interpret") {
    const { order, starts, bookStart } = env.window.verseIndex;
    const [book, ch, v] = view ? Site.parts().slice(1) : ["matt", "2", "15"];
    const number =
      starts[bookStart[order.indexOf(book)] + Number(ch) - 1] + Number(v) - 1;
    const reading = Interpret.article(
      [book, ch, v].join("."),
      "KJV",
      esc(env.window.readerKJV[number]),
    );
    body = body.replace(
      /<div id="reading">[^<]*<\/div>/,
      () => `<div id="reading">${reading}</div>`,
    );
  }
  if (section === "connections") {
    const { bookStart, order, lengths } = env.window.verseIndex;
    const i = order.indexOf(view);
    const name = (b) => (db["books-ot"][b] || db["books-nt"][b]).en;
    const links = view
      ? lengths
          .slice(bookStart[i], bookStart[i + 1])
          .map(
            (_, j) =>
              `<a href="${Site.map(view, j + 1)}">${name(view)} ${j + 1}</a>`,
          )
      : order.map((k) => `<a href="/bible/connections/${k}">${name(k)}</a>`);
    body = body.replace(
      /<div id="map-body"[^>]*>[^<]*<\/div>/,
      () =>
        `<div id="map-body"><h2>${esc(info.title.split(" | ")[0])}</h2><div class="refs">${links.join("")}</div></div>`,
    );
  }
  return body;
}
const fileFor = (path) =>
  path === "/" ? "public/index.html" : "public" + path + ".html";
const save = (file, data) => {
  if (existsSync(file) && read(file) === data) return;
  if (refresh) {
    if (
      !/^public\/(bible\/church(?:\/[-\w]+)*\.html|pages\.html|sitemap\.xml)$/.test(
        file,
      )
    )
      throw new Error("Unexpected refresh output " + file);
    file = refresh + "/rendered/" + file.slice(7);
  }
  if (check)
    throw new Error(
      "Stale " +
        file +
        ". Run node scripts/pages.mjs and commit the updated file.",
    );
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
};
// Source citations may point to other sites. Page images must work offline.
const imagePaths = new Set();
assert.match(read("public/_headers"), /\bimg-src 'self';/);
function checkImage(src) {
  const local = src.replace(/^\//, "");
  if (imagePaths.has(local)) return;
  assert(
    /^assets\/[a-zA-Z0-9_/-]+\.(?:jpg|jpeg|png|svg|webp|avif|gif)$/.test(
      local,
    ) && existsSync("public/" + local),
    "Missing or external image " + src,
  );
  imagePaths.add(local);
}
for (const [, file] of (template + sharedTemplate).matchAll(
  /<link[^>]+href="\/([^"]+\.css)"/g,
)) {
  for (const [, src] of read("public/" + file).matchAll(
    /url\(\s*["']?([^"')\s]+)["']?\s*\)/gi,
  ))
    if (!/\.(?:woff2?|ttf|otf)$/i.test(src)) checkImage(src);
}
const links = new Set();
for (const [path, info] of pages) {
  location.pathname = path;
  const bible = path === "/bible" || path.startsWith("/bible/");
  const layout = bible
    ? template
    : path === "/constitution" || path.startsWith("/constitution/")
      ? lawTemplate(path)
      : sharedTemplate;
  if (bible) applyRoute();
  const data = {
    ...info,
    header: bible ? headerHTML() : Portal.header(T, path),
    content: content(path, info),
  };
  const html = layout.replace(/\{\{(\w+)\}\}/g, (_, key) =>
    ["header", "content"].includes(key) ? data[key] : esc(data[key]),
  );
  assert(
    !html.includes("{{") &&
      !html.includes('href="/#') &&
      !html.includes('href="#/'),
    path,
  );
  for (const [img] of html.matchAll(/<(?:img|image|source)\b[^>]*>/gi)) {
    for (const [, src] of img.matchAll(
      /\b(?:src|href|srcset)=["']([^"']+)["']/gi,
    ))
      for (const entry of src.split(","))
        checkImage(entry.trim().split(/\s+/)[0]);
  }
  for (const [, anchor] of html.matchAll(/href="#([^"]+)"/g))
    assert(
      html.includes('id="' + anchor + '"'),
      "Missing in-page anchor " + path + "#" + anchor,
    );
  for (const tag of [
    `<title>${esc(info.title)}</title>`,
    `<link rel="canonical" href="${info.url}"`,
    `name="description" data-page="description" content="${esc(info.description)}"`,
    `property="og:url" data-page="url" content="${info.url}"`,
    `property="og:title" data-page="title" content="${esc(info.title)}"`,
    `property="og:description" data-page="description" content="${esc(info.description)}"`,
  ])
    assert(html.includes(tag), "Missing metadata " + path + " " + tag);
  assert.equal(html.match(/rel="canonical"/g)?.length, 1, path);
  assert.equal(html.match(/<title>/g)?.length, 1, path);
  assert.equal(html.match(/name="description"/g)?.length, 1, path);
  assert(!/\b(?:noindex|nofollow)\b/i.test(html), path);
  assert(/<h[12][ >]/.test(data.content), path + " needs a heading");
  for (const [, link] of html.matchAll(/\bhref="(\/[^"]*)"/g)) {
    const target = link.split(/[?#]/)[0];
    if (!target.includes(".")) links.add(target);
  }
  if (["/", "/bible", "/constitution"].includes(path))
    save(
      fileFor(path),
      html.replace(/(src|href)="\/(?=[^"]+\.[\w]+")/g, '$1="'),
    );
  else if (!check) save(fileFor(path), html);
}
for (const link of links) assert(pages.has(link), "Unpublished route " + link);
for (const path of pages.keys())
  assert(path === "/pages" || links.has(path), "Unlinked " + path);
const sitemap =
  '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  [...pages.values()]
    .map(({ url }) => "  <url><loc>" + esc(url) + "</loc></url>\n")
    .join("") +
  "</urlset>\n";
assert(pages.size <= 50000 && Buffer.byteLength(sitemap) < 52428800);
const sitemapPath = "public/sitemap.xml";
if (!check && !refresh && existsSync(sitemapPath)) {
  for (const [, path] of read(sitemapPath).matchAll(
    /<loc>https:\/\/babel\.tokens4humanity\.com(\/[\w/-]+)<\/loc>/g,
  )) {
    if (
      !routes.has(path) &&
      existsSync(fileFor(path)) &&
      read(fileFor(path)).includes("data-page=")
    )
      unlinkSync(fileFor(path));
  }
}
save(sitemapPath, sitemap);
save("public/llm.txt", read("public/llms.txt"));
save(
  "public/robots.txt",
  "User-agent: *\nAllow: /\n\nSitemap: " + Site.origin + "/sitemap.xml\n",
);
console.log("Internal routes and sitemap verified.");
