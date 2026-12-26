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
  const link = (id, txt) => `<a href="/religions/${id}">${txt}</a>`;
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
    const { rows, nodes } = model();
    const pairs = new Map();
    for (const l of r.links || []) pairs.set(l.id, l.type);
    for (const x of rows)
      for (const l of x.links || [])
        if (l.id === r.id && !pairs.has(x.id)) pairs.set(x.id, l.type);
    return [...pairs].map(([id, type]) => [nodes.get(id), type]);
  }
  // Earlier context belongs only up to the point where this path branches.
  // Never append the parent's later history or a different child's present.
  function stages(record) {
    const trail = model().path(record);
    const result = [];
    for (const [i, node] of trail.entries()) {
      result.push(node);
      const boundary = trail[i + 1]?.year ?? Infinity;
      for (const event of node.milestones || [])
        if (event.year < boundary) result.push({ ...event, owner: node });
    }
    result.push({
      present: true,
      stage: record.today,
      sources: record.sources,
    });
    return result;
  }

  function chronology(record) {
    const items = stages(record);
    const today = T("Today", "Hoje");
    return `<ol class="line-steps" aria-label="${T("Historical stages", "Etapas históricas")}">${items
      .map((s, i) => {
        const current = s === record;
        const date = s.present ? today : label(s.date);
        const kind = s.setting
          ? T("Shared setting", "Contexto comum")
          : ["split", "union"].includes(s.kind)
            ? types()[s.kind]
            : "";
        const action =
          s.id && !current
            ? link(
                s.id,
                T("Follow this history", "Explorar esta história") + " →",
              )
            : "";
        const note = s.id ? `<p>${label(s.before)} ${label(s.after)}</p>` : "";
        const sources = refs(
          s.sources.map(({ url, title }) => ({
            url: esc(url),
            title: esc(title),
          })),
        );
        return `<li ${s.id ? `data-origin="${s.id}"` : ""} ${s.present ? 'id="line-today" tabindex="-1"' : ""} class="${s.setting ? "shared-setting" : ""}${current ? " line-pivot" : ""}" style="--step-ink:${color(s.owner || (s.id ? s : record))}">
        <span class="line-index" aria-hidden="true">${i + 1}</span>
        <details class="stage-evidence">
          <summary>
            <span class="step-heading"><span class="step-date">${date}${kind ? " · " + kind : ""}</span>${s.name ? `<b>${label(s.name)}</b>` : ""}</span>
            <span class="step-description">${label(s.stage)}</span>
          </summary>
          <div class="step-text">${note}${action}<h4>${T("Sources", "Fontes")}</h4>${sources}</div>
        </details>
      </li>`;
      })
      .join("")}</ol>`;
  }
  function detail(r) {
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
   <a href="/church/chart/east">${T("The 23 Eastern Catholic Churches", "As 23 Igrejas Católicas Orientais")} →</a>
   <a href="/church/history/east">${T("East and West through time", "Oriente e Ocidente ao longo do tempo")} →</a></div>`
        : "";
    return `<article id="lineage-record" tabindex="-1" aria-live="polite">
   <h2>${label(r.name)}</h2>
   <div class="line-tools">
    <a href="#line-today">${T("Jump to today", "Ir para hoje")} ↓</a>
    ${groupNames()[model().groups.get(r.id)] ? `<button class="line-family-link" data-scope="${model().groups.get(r.id)}">${groupNames()[model().groups.get(r.id)]} →</button>` : ""}
    ${branches.length ? `<a href="#line-branches">${T("Branches", "Ramos")} ↓</a>` : ""}
    <a class="back-tree" href="#line-tree">${T("Back to tree", "Voltar à árvore")} ↑</a>
   </div>
   ${chronology(r)}
   ${rome ? `<p class="rome-status">${rome}${Object.hasOwn(live, r.id) ? ` · <a href="/church${live[r.id] ? "/" + live[r.id] : ""}">${T("Org Chart", "Organograma")} →</a>` : ""}</p>` : ""}
   <div class="line-tools line-return"><a href="#lineage-record">${T("First stage", "Primeira etapa")} ↑</a><a href="#line-tree">${T("Back to tree", "Voltar à árvore")} ↑</a></div>
   ${branches.length ? `<div class="line-rel" id="line-branches"><h3>${T("Follow a branch", "Seguir um ramo")}</h3>${branches.map((x) => link(x.id, `${label(x.name)} <span>${label(x.date)} →</span>`)).join("")}</div>` : ""}
   ${relations.length ? `<div class="line-rel"><h3>${T("Other connections", "Outras ligações")}</h3>${relations.map(([x, type]) => link(x.id, `${label(x.name)} <span>${types()[type]} ↗</span>`)).join("")}</div>` : ""}
   ${examples}</article>`;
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
    const { path } = model(),
      ids = new Set(rows.map((r) => r.id)),
      nodes = new Map();
    const ancestors = new Set(path(selected).map((x) => x.id));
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
      points += `<circle cx="${x}" cy="${y}" r="${parent && !n.children.length ? 0 : active ? 6 : 4.5}" stroke="${ink}" stroke-width="2.4" fill="${active ? ink : "var(--paper)"}"/>`;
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
      labels += `<a href="/religions/${r.id}" data-line="${r.id}" transform="rotate(${deg}) translate(${end} 0)" class="wheel-name${sel ? " selected" : ""}${active ? " related" : ""}" style="color:${ink}" aria-label="${esc(name + " · " + tr(r.date))}" ${sel ? 'aria-current="page"' : ""}>
     <title>${label(r.name)} · ${label(r.date)}</title>
     <rect x="-6" y="${many ? -8.2 : -14}" width="${498 - end}" height="${many ? 16.4 : 28}" rx="5"/>
     <circle cx="0" cy="0" r="${sel ? 6 : 3.6}"/>
     <text transform="translate(9 0) rotate(${flip ? 180 : 0})" text-anchor="${flip ? "end" : "start"}" dy=".34em" font-size="${size}">${label(r.name)}</text></a>`;
    }
    for (const [x] of connections(selected))
      if (ids.has(x.id)) {
        const a = nodes.get(selected.id),
          b = nodes.get(x.id);
        edges += `<path class="line-contact" d="M${point(a.angle, a.radius)} Q0 0 ${point(b.angle, b.radius)}"/>`;
      }
    return `<svg class="wheel" role="group" aria-label="${T("Branches of religious traditions", "Ramos das tradições religiosas")}" viewBox="-500 -500 1000 1000"><g fill="none" stroke-linecap="round">${edges}</g>${points}${labels}</svg>`;
  }
  function tree(rows, selected) {
    const { children, path } = model(),
      included = new Set(rows.map((r) => r.id));
    const chain = new Map(stages(selected).map((s, i) => [s.id, i + 1]));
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
        return `<a href="/religions/${r.id}" data-line="${r.id}" ${chain.has(r.id) ? `data-step="${chain.get(r.id)}"` : ""} style="--line:${color(r)};--indent:${x}" ${r === selected ? 'aria-current="page"' : ""}><b>${label(r.name)}</b><span>${label(r.date)}${kind ? ` <small>${kind}</small>` : ""}</span></a>`;
      })
      .join("")}</div>`;
  }
  function dates(rows, selected) {
    const pos = new Map(rows.map((r, i) => [r.id, i]));
    const path = new Set(
      model()
        .path(selected)
        .map((x) => x.id),
    );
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
    return `<div class="line-list"><svg viewBox="0 0 120 ${rows.length * 60}" preserveAspectRatio="none" aria-hidden="true" fill="none">${curves}</svg>${rows.map((r) => `<a href="/religions/${r.id}" data-line="${r.id}" style="--line:${color(r)}" ${r === selected ? 'aria-current="page"' : ""}><span>${label(r.date)}</span><b>${label(r.name)}</b></a>`).join("")}</div>`;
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
    return tr(r.name) + " · " + stages(r).length + T(" stages ↓", " etapas ↓");
  }
  function html() {
    const { nodes, rows } = model(),
      selected = nodes.get(Site.parts()[1]) || nodes.get("catholic");
    return `<section class="lineages"><h1>${T("A family tree of religions", "Árvore das religiões")}</h1>
   <p class="line-intro">${T("Choose a tradition to trace its earliest evidence through to today. No single origin is known for all religions.", "Escolha uma tradição e siga seus primeiros registros até hoje. Não se conhece uma origem única para todas as religiões.")}</p>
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
            : dates(list(), selected);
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
        "/religions/" + selected.id + (params.size ? "?" + params : "");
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
            const index = stages(r).findIndex(
              (m) => m.owner === r && m.year === match.year,
            );
            return `<a href="/religions/${r.id}" data-position="${index}">${label(r.name)} <small>${label(match.date)} · ${label(match.name)}</small></a>`;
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
    function pick(r, keep) {
      const previous = family,
        panel = plot.querySelector(".wheel-scroll");
      const coords = panel && [panel.scrollLeft, panel.scrollTop];
      selected = r;
      if (!inGroup(r, family) || (!keep && view === "tree" && family === "all"))
        family = groups.get(r.id);
      field.value = "";
      matches.hidden = true;
      address(true);
      $("#line-detail").innerHTML = detail(r);
      draw(keep && previous === family);
      if (keep && coords && previous === family)
        plot.querySelector(".wheel-scroll")?.scrollTo(...coords);
      const rec = $("#lineage-record");
      if (mobile()) rec.scrollIntoView({ block: "start" });
      else if (rec.getBoundingClientRect().top < 0)
        rec.scrollIntoView({ block: "start" });
      rec.focus({ preventScroll: true });
    }
    root.addEventListener("click", (e) => {
      const area = e.target.closest("[data-scope]");
      if (area) {
        family = area.dataset.scope;
        view = "tree";
        address(true);
        draw();
        if (mobile()) $(".line-controls").scrollIntoView();
        return;
      }
      const a = e.target.closest('a[href^="/religions/"]');
      if (
        !a ||
        e.defaultPrevented ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        e.shiftKey
      )
        return;
      const r = nodes.get(a.getAttribute("href").split("/")[2]);
      if (!r) return;
      e.preventDefault();
      pick(r, plot.contains(a));
      if (a.dataset.position) {
        const step = $(".line-steps").children[Number(a.dataset.position)];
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
