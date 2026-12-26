"use strict";
const Religions = (() => {
  const esc = (text) =>
    String(text)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const label = (val) => esc(tr(val));
  const groupNames = () => ({
    all: T("All traditions", "Todas as tradições"),
    christianity: T("Christianity", "Cristianismo"),
    israelite: T("Judaism and its roots", "Judaísmo e suas raízes"),
    islam: T("Islam and its branches", "Islã e suas ramificações"),
    buddhism: T("Buddhism", "Budismo"),
    south: T("South Asia", "Sul da Ásia"),
    east: T("East & Southeast Asia", "Leste e Sudeste da Ásia"),
    west: T("Ancient West Asia & Egypt", "Ásia Ocidental antiga e Egito"),
    africa: T("Africa & the diaspora", "África e diáspora"),
    americas: T("Americas", "Américas"),
    europe: T("Europe", "Europa"),
    pacific: T("Oceania", "Oceania"),
    early: T("Early ritual evidence", "Vestígios de rituais antigos"),
  });
  const areas = {
    south: "vedic jainism sikhism",
    east: "shang confucianism daoism shinto caodai",
    west: "mesopotamia egypt zoroastrianism manichaeism",
    africa: "yoruba vodou",
    americas: "chavin maya-calendar pueblo lucumi casa-branca vodou",
    europe: "greek-rites rome-temple norse wicca",
    pacific: "maori budj-bim",
    early: "qafzeh gobekli-tepe",
  };
  const types = () => ({
    witness: T("Evidence", "Registro"),
    movement: T("Movement", "Movimento"),
    branch: T("Branch", "Ramificação"),
    split: T("Separation", "Separação"),
    union: T("Union", "União"),
    root: T("Tradition", "Tradição"),
    influence: T("Influence", "Influência"),
    contact: T("Contact", "Contato"),
    communion: T("Communion", "Comunhão"),
  });
  const link = (id, txt) => `<a href="/bible/religions/${id}">${txt}</a>`;
  let index;
  function model() {
    if (index) return index;
    const rows = db.lineages.slice().sort((a, b) => a.year - b.year);
    const nodes = new Map(rows.map((r) => [r.id, r]));
    const children = new Map(rows.map((r) => [r.id, []]));
    const path = (r) => {
      const p = [];
      for (let x = r; x; x = nodes.get(x.parent)) p.unshift(x);
      return p;
    };
    const groups = new Map();
    for (const r of rows) {
      if (r.parent) children.get(r.parent).push(r);
      const ids = path(r).map((x) => x.id);
      const branch = ids.includes("christianity") ? "christianity" : ids[0];
      const group =
        Object.keys(areas).find((k) => areas[k].split(" ").includes(branch)) ||
        branch;
      groups.set(r.id, group);
    }
    const inGroup = (r, k) =>
      k === "all" ||
      groups.get(r.id) === k ||
      areas[k]?.split(" ").includes(r.id);
    return (index = { nodes, rows, children, path, groups, inGroup });
  }
  function connections(r) {
    // The record that documents the link supplies its date from either end.
    const { rows, nodes } = model();
    const pairs = new Map();
    for (const owner of rows) {
      for (const { id, type } of owner.links || []) {
        if (owner !== r && id !== r.id) continue;
        const other = owner === r ? nodes.get(id) : owner;
        if (!pairs.has(other.id)) pairs.set(other.id, { other, type, owner });
      }
    }
    return [...pairs.values()];
  }
  function connectionLabel(type) {
    return type === "communion"
      ? T("Communion affirmed", "Comunhão reafirmada")
      : types()[type];
  }
  function connectionList(relations) {
    if (!relations.length) return "";
    const rows = relations
      .map(({ other, type, owner }) => {
        const context =
          (type === "influence" || type === "contact") && owner !== other;
        const when = context
          ? `${label(owner.name)} · ${label(owner.date)}`
          : label(owner.date);
        return `<a href="/bible/religions/${other.id}" data-connection="${other.id}">
          <span class="contact-mark" aria-hidden="true"></span>
          <span><b>${label(other.name)}</b><small>${connectionLabel(type)} · ${when}</small></span>
          <span aria-hidden="true">→</span>
        </a>`;
      })
      .join("");
    return `<details class="line-connections">
      <summary><span class="contact-mark" aria-hidden="true"></span>${T("Dotted connections", "Ligações pontilhadas")} (${relations.length})</summary>
      <button type="button" class="show-wheel" data-scope="all" hidden>${T("Show on the world tree", "Ver na árvore mundial")} →</button>
      <div>${rows}</div>
    </details>`;
  }
  // Only named nodes on the highlighted path have a number. The dates on
  // the chart and in the sidebar come from the same historical records.
  function pathIndex(record) {
    return new Map(
      model()
        .path(record)
        .map((node, i) => [node.id, i + 1]),
    );
  }
  function stageAttr(positions, id) {
    return positions.has(id) ? `data-step="${positions.get(id)}"` : "";
  }
  const sourcesFor = (r) =>
    refs(
      r.sources.map(({ url, title }) => ({ url: esc(url), title: esc(title) })),
    );
  function chronology(record, match) {
    const path = model().path(record);
    return `<ol class="line-steps" aria-label="${T("Historical stages", "Etapas históricas")}">${path
      .map((s, i) => {
        const current = s === record;
        const kind = s.setting
          ? T("Shared setting", "Contexto comum")
          : types()[s.kind];
        const action = current
          ? `<p>${label(s.today)}</p>`
          : link(
              s.id,
              T("Follow this history", "Explorar esta história") + " →",
            );
        // A search for a smaller event reveals the matching evidence inside
        // its owning record. It never adds an extra stop to the path.
        const result =
          current && match
            ? `<div class="matched-source"><b>${label(match.date)} · ${label(match.name)}</b><p>${label(match.stage)}</p>${sourcesFor(match)}</div>`
            : "";
        return `<li data-origin="${s.id}" class="${s.setting ? "shared-setting" : ""}${current ? " line-pivot" : ""}" style="--step-ink:${color(s)}">
        <details class="stage-evidence"${result ? " open" : ""}>
          <summary>
            <span class="line-index" aria-hidden="true">${i + 1}</span>
            <b>${label(s.name)}</b>
            <span class="step-date">${label(s.date)}</span>
          </summary>
          <div class="step-text">${result}<p><b>${kind}</b> · ${label(s.stage)}</p>
           ${action}<h4>${T("Sources", "Fontes")}</h4>${sourcesFor(s)}</div>
        </details>
      </li>`;
      })
      .join("")}</ol>`;
  }
  function detail(r, match) {
    const { children } = model(),
      relations = connections(r);
    const rome = {
      full: T("In full communion with Rome", "Em plena comunhão com Roma"),
      separate: T(
        "Outside full communion with Rome",
        "Sem plena comunhão com Roma",
      ),
    }[r.rome];
    const live = {
      maronite: "chart/east-maronite",
      chaldean: "chart/east-chaldean",
      "ukrainian-catholic": "chart/east-ukrainian",
      catholic: "",
      "latin-catholic": "",
    };
    const branches = children.get(r.id);
    const examples =
      r.id === "catholic"
        ? `<div class="line-rel"><h3>${T("Within the Catholic Church", "Na Igreja Católica")}</h3>
   <a href="/bible/church/chart/east">${T("The 23 Eastern Catholic Churches", "As 23 Igrejas Católicas Orientais")} →</a>
   <a href="/bible/church/history/east">${T("East and West through time", "Oriente e Ocidente ao longo do tempo")} →</a></div>`
        : "";
    return `<article id="lineage-record" tabindex="-1" aria-live="polite">
   <h2>${label(r.name)}</h2>
   <div class="line-tools">
    ${groupNames()[model().groups.get(r.id)] ? `<button class="line-family-link" data-scope="${model().groups.get(r.id)}">${groupNames()[model().groups.get(r.id)]} →</button>` : ""}
    <a class="back-tree" href="#line-tree">${T("Back to tree", "Voltar à árvore")} ↑</a>
   </div>
   ${chronology(r, match)}
   ${connectionList(relations)}
   ${rome ? `<p class="rome-status">${rome}${Object.hasOwn(live, r.id) ? ` · <a href="/bible/church${live[r.id] ? "/" + live[r.id] : ""}">${T("Org Chart", "Organograma")} →</a>` : ""}</p>` : ""}
   ${
     branches.length || examples
       ? `<details class="line-extras"><summary>${T("More branches", "Outros ramos")}</summary>
   ${branches.length ? `<div class="line-rel" id="line-branches"><h3>${T("Follow a branch", "Seguir um ramo")}</h3>${branches.map((x) => link(x.id, `${label(x.name)} <span>${label(x.date)} →</span>`)).join("")}</div>` : ""}
   ${examples}</details>`
       : ""
   }</article>`;
  }
  const point = (angle, r) =>
    [Math.cos(angle) * r, Math.sin(angle) * r].map((n) => Number(n.toFixed(2)));
  // The first bend happens within a single depth interval. Longer label
  // stems then point straight outwards and cannot cut across descendants.
  function curve(a, b, step) {
    const d = Math.min(step, b.radius - a.radius),
      points = [point(a.angle, a.radius)];
    for (let i = 1; i <= 16; i++) {
      const t = i / 16;
      points.push(
        point(
          a.angle + (b.angle - a.angle) * t * t * (3 - 2 * t),
          a.radius + d * t,
        ),
      );
    }
    if (a.radius + d < b.radius) points.push(point(b.angle, b.radius));
    return "M" + points.join(" L");
  }
  const color = (r) => {
    const k = model().groups.get(r.id);
    const colors = {
      christianity: 1,
      west: 5,
      south: 2,
      islam: 3,
      buddhism: 4,
      east: 2,
      israelite: 5,
      early: 5,
      africa: 3,
      europe: 4,
      americas: 2,
      pacific: 1,
    };
    return `var(--river-${colors[k] || 1})`;
  };
  // Each record has a labelled tip. Independent starting points never share
  // a central stem. Radius represents depth, not elapsed time or population.
  function radial(rows, selected) {
    const ids = new Set(rows.map((r) => r.id)),
      nodes = new Map();
    const ancestors = pathIndex(selected);
    const roots = [],
      leaves = [];
    for (const r of rows) nodes.set(r.id, { r, children: [] });
    for (const node of nodes.values()) {
      const par = nodes.get(node.r.parent);
      (par ? par.children : roots).push(node);
    }
    function order(node, depth) {
      node.depth = depth;
      const start = leaves.length;
      leaves.push(node);
      node.height = Math.max(
        0,
        ...node.children.map((c) => 1 + order(c, depth + 1)),
      );
      node.end = leaves.length;
      node.size = node.end - start;
      node.first = start;
      return node.height;
    }
    roots.forEach((n) => order(n, 0));
    const many = leaves.length > 50;
    const theta = (i) => (2 * Math.PI * i) / leaves.length - Math.PI / 2 + 0.03;
    const font = 14.1,
      end = 302;
    const step = (end - 80) / (1 + Math.max(...leaves.map((n) => n.depth)));
    for (const n of leaves) {
      n.angle = theta((n.first + n.end - 1) / 2);
      n.radius = 80 + step * n.depth;
      if (!n.children.length && n.depth) n.radius = end - 25;
      if (!n.children.length && !n.depth) n.radius = 128;
    }
    let edges = "",
      points = "",
      labels = "";
    for (const n of leaves) {
      const { r } = n,
        parent = nodes.get(r.parent),
        ink = color(r),
        active = ancestors.has(r.id),
        sel = r === selected;
      const a = theta(n.first),
        deg = (a * 180) / Math.PI,
        flip = Math.cos(a) < 0,
        tip = { angle: a, radius: end };
      if (parent)
        edges += `<path d="${curve(parent, n, step)}" stroke="${ink}" ${r.setting ? 'stroke-dasharray="4 5"' : ""} stroke-width="${active ? 4 : Math.min(7, 1.8 + Math.sqrt(n.size) * 0.65)}" opacity="${active ? 1 : 0.66}"/>`;
      edges += `<path d="${curve(n, tip, step)}" stroke="${ink}" stroke-width="${active ? 3 : 1.55}" opacity="${active ? 1 : 0.58}"/>`;
      const [x, y] = point(n.angle, n.radius);
      const atTip = parent && !n.children.length;
      if (!atTip)
        points += `<circle data-dot="${r.id}" cx="${x}" cy="${y}" r="${active ? 6 : 4.5}" stroke="${ink}" stroke-width="2.4" fill="${active ? ink : "var(--paper)"}"/>`;
      const name = tr(r.name);
      const size = Math.min(
        font,
        (484 - end) /
          Math.max(
            1,
            [...name].reduce(
              (w, c) =>
                w +
                (/[itlij .,'’]/i.test(c)
                  ? 0.29
                  : /[A-ZMW]/.test(c)
                    ? 0.72
                    : 0.56),
              0,
            ),
          ),
      );
      labels += `<a href="/bible/religions/${r.id}" data-line="${r.id}" ${stageAttr(ancestors, r.id)} transform="rotate(${deg}) translate(${end} 0)" class="wheel-name${sel ? " selected" : ""}${active ? " related" : ""}" style="color:${ink}" aria-label="${esc(name + " · " + tr(r.date))}" ${sel ? 'aria-current="page"' : ""}>
     <title>${label(r.name)} · ${label(r.date)}</title>
     <rect x="-6" y="${many ? -8.2 : -14}" width="${498 - end}" height="${many ? 16.4 : 28}" rx="5"/>
     <circle ${atTip ? `data-dot="${r.id}"` : ""} cx="0" cy="0" r="${sel && atTip ? 6 : 3.6}"/>
     <text transform="translate(9 0) rotate(${flip ? 180 : 0})" text-anchor="${flip ? "end" : "start"}" dy=".34em" font-size="${size}">${label(r.name)}</text></a>`;
    }
    // Terminal dots are drawn at their label tips, past the last bend.
    const dot = (n) =>
      point(n.angle, n.depth && !n.children.length ? end : n.radius);
    for (const { other, type, owner } of connections(selected)) {
      if (!ids.has(other.id)) continue;
      const a = nodes.get(selected.id),
        b = nodes.get(other.id);
      edges += `<path class="line-contact" data-connection="${other.id}" d="M${dot(a)} Q0 0 ${dot(b)}"><title>${label(other.name)} · ${connectionLabel(type)} · ${label(owner.date)}</title></path>`;
    }
    return `<svg class="wheel" role="group" aria-label="${T("Branches of religious traditions", "Ramos das tradições religiosas")}" viewBox="-500 -500 1000 1000"><g fill="none" stroke-linecap="round">${edges}</g>${points}${labels}</svg>`;
  }
  function tree(rows, selected) {
    const { children } = model(),
      included = new Set(rows.map((r) => r.id));
    const chain = pathIndex(selected);
    const items = [];
    function visit(r, depth, parentIndex) {
      const i = items.length;
      items.push({ r, depth, parentIndex });
      for (const c of children.get(r.id))
        if (included.has(c.id)) visit(c, depth + 1, i);
    }
    for (const r of rows) if (!included.has(r.parent)) visit(r, 0, null);
    const max = Math.max(1, ...items.map((x) => x.depth));
    const branches = items
      .map(({ r, depth: d, parentIndex: p }, i) => {
        if (p === null) return "";
        const x = 10 + (d - 1) * 25,
          y = 26 + i * 52;
        return `<path d="M${x} ${26 + p * 52} V${y - 15} Q${x} ${y} ${x + 15} ${y} H${x + 25}" stroke="${color(r)}" ${r.setting ? 'stroke-dasharray="4 5"' : ""} opacity="${chain.has(r.id) ? 1 : 0.48}" stroke-width="${chain.has(r.id) ? 2.4 : 1.55}" vector-effect="non-scaling-stroke"/>`;
      })
      .join("");
    return `<div class="branch-list" style="--steps:${max}"><svg aria-hidden="true" viewBox="0 0 ${max * 25 + 20} ${52 * items.length}" preserveAspectRatio="none" fill="none">${branches}</svg>${items
      .map(({ r, depth }, i) => {
        const x = (10 + 25 * depth) / (max * 25 + 20);
        const kind = ["split", "union"].includes(r.kind) ? types()[r.kind] : "";
        return `<a href="/bible/religions/${r.id}" data-line="${r.id}" ${stageAttr(chain, r.id)} style="--line:${color(r)};--indent:${x}" ${r === selected ? 'aria-current="page"' : ""}><b>${label(r.name)}</b><span>${label(r.date)}${kind ? ` <small>${kind}</small>` : ""}</span></a>`;
      })
      .join("")}</div>`;
  }
  function dates(rows, selected) {
    const pos = new Map(rows.map((r, i) => [r.id, i]));
    const path = pathIndex(selected);
    const links = rows
      .filter((r) => pos.has(r.parent))
      .map((r) => [pos.get(r.parent), pos.get(r.id), r]);
    const curves = links
      .sort((a, b) => b[1] - b[0] - (a[1] - a[0]))
      .map(([i, j, r]) => {
        const y = 30 + 60 * i,
          b = 30 + 60 * j,
          dx = Math.min(116, 20 + Math.sqrt(j - i) * 14);
        return `<path d="M119 ${y} C${119 - dx} ${y}, ${119 - dx} ${b}, 119 ${b}" stroke="${color(r)}" ${r.setting ? 'stroke-dasharray="4 5"' : ""} opacity="${path.has(r.id) ? 1 : 0.5}" stroke-width="${path.has(r.id) ? 3 : 2}" vector-effect="non-scaling-stroke"/>`;
      })
      .join("");
    return `<div class="line-list"><svg viewBox="0 0 120 ${rows.length * 60}" preserveAspectRatio="none" aria-hidden="true" fill="none">${curves}</svg>${rows.map((r) => `<a href="/bible/religions/${r.id}" data-line="${r.id}" ${stageAttr(path, r.id)} style="--line:${color(r)}" ${r === selected ? 'aria-current="page"' : ""}><span>${label(r.date)}</span><b>${label(r.name)}</b></a>`).join("")}</div>`;
  }
  function controls() {
    const prompt = T("Search traditions or dates", "Buscar tradições ou datas");
    return `<div class="line-controls">
    <div class="line-find"><input type="search" id="line-search" aria-label="${prompt}" placeholder="${prompt}" autocomplete="off"><div id="line-matches" hidden></div></div>
    <select aria-label="${T("Explore a family or region", "Explorar família ou região")}" id="line-family">${Object.entries(
      groupNames(),
    )
      .map(([k, v]) => `<option value="${k}">${v}</option>`)
      .join("")}</select>
    <div class="line-view"><button data-view="tree">${T("Tree", "Árvore")}</button><button data-view="dates">${T("By date", "Por data")}</button></div>
   </div>`;
  }
  function jumpLabel(r) {
    const n = model().path(r).length;
    return (
      tr(r.name) +
      " · " +
      n +
      (n === 1 ? T(" stage ↓", " etapa ↓") : T(" stages ↓", " etapas ↓"))
    );
  }
  function html() {
    const { nodes, rows } = model(),
      selected = nodes.get(Site.parts()[1]) || nodes.get("catholic");
    return `<section class="lineages"><h1>${T("A family tree of religions", "Árvore das religiões")}</h1>
   <p class="line-intro">${T("Choose a tradition to trace its path. Dates mark evidence or changes, sometimes over centuries.", "Escolha uma tradição para seguir seu percurso. As datas indicam registros ou mudanças que podem levar séculos.")}</p>
   <div class="line-layout"><div class="line-plot" id="line-tree">${controls()}
    <a class="line-jump" href="#lineage-record">${esc(jumpLabel(selected))}</a>
    <div id="line-drawing">${dates(rows, selected)}</div>
    <div class="line-caption"><span>${T("Solid branches trace a shared history. Dashes mark other connections.", "Ramos contínuos indicam uma história compartilhada. Traços indicam outras ligações.")}</span>
    <a href="https://github.com/Tokens4Humanity/babel/blob/main/docs/RELIGIONS.md" target="_blank" rel="noopener">${T("Method", "Método")} ↗</a></div>
   </div><div id="line-detail">${detail(selected)}</div></div></section>`;
  }
  function history() {
    const { nodes } = model();
    const examples = [
      "oriental-orthodox",
      "orthodox",
      "protestant",
      "ukrainian-catholic",
      "restoration",
      "anglican-ordinariates",
    ];
    return `<section class="religion-history"><h2>${T("Splits, unions and new movements", "Cisões, uniões e novos movimentos")}</h2>
    <div>${examples
      .map((id) => {
        const r = nodes.get(id);
        return link(
          id,
          `<b>${label(r.date)}</b>${label(r.name)}<small>${types()[r.kind]}</small>`,
        );
      })
      .join("")}</div>
    ${link("christianity", T("Explore the Christian branches →", "Explorar os ramos do cristianismo →"))}</section>`;
  }
  function bind() {
    const { nodes, rows, groups, inGroup } = model(),
      root = $(".lineages"),
      field = $("#line-search"),
      matches = $("#line-matches"),
      picker = $("#line-family"),
      plot = $("#line-drawing");
    const mobile = () =>
      window.matchMedia?.("(max-width: 760px)")?.matches ?? innerWidth <= 760;
    let selected = nodes.get(Site.parts()[1]) || nodes.get("catholic");
    let view = Site.params().get("view") === "dates" ? "dates" : "tree";
    let family =
      Site.params().get("family") ||
      (Site.parts()[1] ? groups.get(selected.id) : "all");
    if (!Object.hasOwn(groupNames(), family) || !inGroup(selected, family))
      family = "all";
    const list = () => rows.filter((x) => inGroup(x, family));
    function branchRows() {
      const included = new Set(list());
      for (const node of included)
        for (const ancestor of model().path(node)) included.add(ancestor);
      return rows.filter((r) => included.has(r));
    }
    function draw(keep = false) {
      const y = plot.scrollTop,
        x = plot.scrollLeft,
        zoom = plot.classList.contains("magnified");
      picker.value = family;
      $(".line-jump").textContent = jumpLabel(selected);
      const target = $(".line-family-link");
      if (target) target.hidden = target.dataset.scope === family;
      root
        .querySelectorAll("[data-view]")
        .forEach((b) =>
          b.setAttribute("aria-pressed", String(view === b.dataset.view)),
        );
      const wheel = view === "tree" && family === "all";
      const showWheel = $(".show-wheel");
      if (showWheel) showWheel.hidden = wheel;
      plot.className = wheel ? "tree" : "dates";
      $(".line-caption span").textContent = wheel
        ? T(
            "Read from the center out. Open a numbered stage for its sources.",
            "Siga os ramos de dentro para fora. Abra uma etapa numerada para ver as fontes.",
          )
        : view === "tree"
          ? T(
              "Numbers match the stages in this history. Dashes mark a shared setting.",
              "Os números indicam as etapas desta história. Traços indicam um contexto comum.",
            )
          : T(
              "Open a numbered stage for its sources.",
              "Abra uma etapa numerada para ver as fontes.",
            );
      if (wheel) {
        plot.innerHTML = `<div class="wheel-scroll">${radial(list(), selected)}</div><button id="enlarge-tree" aria-label="${T("Zoom tree", "Ampliar árvore")}" aria-pressed="false">+</button>`;
        const area = plot.querySelector(".wheel-scroll"),
          toggle = $("#enlarge-tree");
        toggle.onclick = () => {
          const big = plot.classList.toggle("magnified");
          toggle.textContent = big ? "−" : "+";
          toggle.setAttribute("aria-pressed", String(big));
          if (big) {
            area.scrollTop = (area.scrollHeight - area.clientHeight) / 2;
            area.scrollLeft = (area.scrollWidth - area.clientWidth) / 2;
          }
        };
        if (keep && zoom) toggle.click();
      } else {
        plot.innerHTML =
          view === "tree"
            ? tree(branchRows(), selected)
            : dates(branchRows(), selected);
        const a = plot.querySelector("[aria-current]");
        plot.scrollLeft = x;
        plot.scrollTop = keep
          ? y
          : a.offsetTop + a.offsetHeight <= plot.clientHeight
            ? 0
            : Math.max(
                0,
                a.offsetTop -
                  Math.floor(plot.clientHeight / a.offsetHeight / 3) *
                    a.offsetHeight,
              );
      }
    }
    function address(push = false) {
      const params = new URLSearchParams();
      if (view === "dates") params.set("view", "dates");
      if (family !== groups.get(selected.id)) params.set("family", family);
      const url =
        "/bible/religions/" + selected.id + (params.size ? "?" + params : "");
      Site.write(url, !push);
      updateMetadata();
    }
    const fold = (s) =>
      s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim();
    const search = () => {
      const q = fold(field.value);
      matches.hidden = !q;
      if (!q) return;
      const words = q.split(/\s+/);
      const score = (r) => {
        const title = fold(
          [
            r.name.en,
            r.name.pt,
            r.id,
            r.date.en,
            r.date.pt,
            r.aliases?.join(" "),
          ].join(" "),
        );
        if (words.every((w) => title.includes(w)))
          return fold(tr(r.name)).startsWith(q) ? 0 : 1;
        const body = fold(
          [
            r.stage,
            r.today,
            r.before,
            r.after,
            ...(r.milestones || []).flatMap((m) => [m.name, m.date, m.stage]),
          ]
            .map(tr)
            .join(" "),
        );
        return words.every((w) => body.includes(w)) ? 2 : 3;
      };
      const found = rows
        .map((r) => [score(r), r])
        .filter(([s]) => s < 3)
        .sort(([a], [b]) => a - b)
        .slice(0, 20);
      matches.innerHTML =
        found
          .map(([rank, r]) => {
            const match =
              rank === 2 &&
              r.milestones?.find((m) => {
                const text = fold([m.name, m.date, m.stage].map(tr).join(" "));
                return words.every((w) => text.includes(w));
              });
            if (!match)
              return link(
                r.id,
                `${label(r.name)} <small>${label(r.date)}</small>`,
              );
            const index = r.milestones.indexOf(match);
            return `<a href="/bible/religions/${r.id}" data-position="${index}">${label(r.name)} <small>${label(match.date)} · ${label(match.name)}</small></a>`;
          })
          .join("") || `<p>${T("No results", "Sem resultados")}</p>`;
    };
    field.oninput = field.onfocus = search;
    field.onkeydown = (e) => {
      if (e.key === "Escape") matches.hidden = true;
      if (e.key === "Enter" && !matches.hidden)
        matches.querySelector("a")?.click();
      if (e.key === "ArrowDown" && !matches.hidden) {
        e.preventDefault();
        matches.querySelector("a")?.focus();
      }
    };
    root.querySelector(".line-find").onfocusout = (e) => {
      if (!e.currentTarget.contains(e.relatedTarget)) matches.hidden = true;
    };
    function pick(r, keep, match) {
      const previous = family,
        panel = plot.querySelector(".wheel-scroll");
      const coords = panel && [panel.scrollLeft, panel.scrollTop];
      selected = r;
      if (!inGroup(r, family) || (!keep && view === "tree" && family === "all"))
        family = groups.get(r.id);
      field.value = "";
      matches.hidden = true;
      address(true);
      $("#line-detail").innerHTML = detail(r, match);
      draw(keep && previous === family);
      if (keep && coords && previous === family)
        plot.querySelector(".wheel-scroll")?.scrollTo(...coords);
      const rec = $("#lineage-record");
      if (mobile()) rec.scrollIntoView({ block: "start" });
      else if (rec.getBoundingClientRect().top < 0)
        rec.scrollIntoView({ block: "start" });
      rec.focus({ preventScroll: true });
    }
    // Tie a row to the same named dot in every chart view.
    function trace(target) {
      root
        .querySelectorAll(".tracing")
        .forEach((el) => el.classList.remove("tracing"));
      const item = target?.closest?.(
        "[data-origin],[data-line],[data-dot],[data-connection]",
      );
      if (!item || !root.contains(item)) return;
      const id =
        item.dataset.origin ||
        item.dataset.line ||
        item.dataset.dot ||
        item.dataset.connection;
      if (
        !item.dataset.origin &&
        !item.dataset.step &&
        !root.querySelector(`a[data-connection="${id}"],[data-origin="${id}"]`)
      )
        return;
      root
        .querySelectorAll(
          `[data-line="${id}"],[data-dot="${id}"],[data-origin="${id}"],[data-connection="${id}"]`,
        )
        .forEach((el) => el.classList.add("tracing"));
    }
    for (const type of ["pointerover", "focusin"])
      root.addEventListener(type, (e) => trace(e.target));
    for (const type of ["pointerleave", "focusout"])
      root.addEventListener(type, () => trace(null));
    root.addEventListener("click", (e) => {
      const edge = e.target.closest(".line-contact");
      if (edge) {
        const panel = $(".line-connections");
        panel.open = true;
        const row = panel.querySelector(
          `a[data-connection="${edge.dataset.connection}"]`,
        );
        row.focus({ preventScroll: true });
        row.scrollIntoView({ block: "nearest" });
        return;
      }
      const area = e.target.closest("[data-scope]");
      if (area) {
        family = area.dataset.scope;
        view = "tree";
        address(true);
        draw();
        if (mobile() || area.classList.contains("show-wheel"))
          $(".line-controls").scrollIntoView();
        return;
      }
      const a = e.target.closest('a[href^="/bible/religions/"]');
      if (
        !a ||
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.shiftKey
      )
        return;
      const r = nodes.get(a.getAttribute("href").split("/")[3]);
      if (!r) return;
      e.preventDefault();
      const match = r.milestones?.[a.dataset.position];
      pick(
        r,
        plot.contains(a) ||
          (a.hasAttribute("data-connection") &&
            plot.classList.contains("tree")),
        match,
      );
      if (match) {
        const step = $(".line-pivot");
        step.scrollIntoView({ block: "center" });
        step.querySelector("summary").focus({ preventScroll: true });
      }
    });
    picker.onchange = () => {
      family = picker.value;
      if (!inGroup(selected, family)) selected = list()[0];
      field.value = "";
      matches.hidden = true;
      $("#line-detail").innerHTML = detail(selected);
      address(true);
      draw();
    };
    root.querySelectorAll("[data-view]").forEach(
      (button) =>
        (button.onclick = () => {
          view = button.dataset.view;
          address();
          draw();
        }),
    );
    draw();
  }
  return { html, bind, history };
})();
