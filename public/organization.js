"use strict";
const Organization = (() => {
  const esc = (x) =>
    String(x ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const fold = (x) =>
    x
      .normalize("NFD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  const num = (n) => n.toLocaleString(T("en-US", "pt-BR"));
  const source =
    "https://www.vaticannews.va/en/vatican-city/news/2026-03/new-data-from-annuario-pontificio-2026-shows-catholics-growing.html";
  const ch = "https://www.catholic-hierarchy.org/";
  const types = () => ({
    transfer: T("Transfer", "Transferência"),
    promotion: T("Promotion", "Promoção"),
    appointment: T("Appointment", "Nomeação"),
    resignation: T("Resignation", "Renúncia"),
    removal: T("Removal from office", "Destituição do cargo"),
    "rank-loss": T("Loss of rank", "Perda de dignidade"),
    dismissal: T("Dismissal from clergy", "Demissão do estado clerical"),
  });
  const actions = () => ({
    Appointed: "Nomeação",
    "Ordained Bishop": "Ordenação episcopal",
    Installed: "Posse",
    Retired: "Aposentadoria",
    Resigned: "Renúncia",
    Succeeded: "Sucessão",
    "Elevated to Cardinal": "Criação cardinalícia",
    Confirmed: "Confirmação",
    Elected: "Eleição",
  });
  const title = (x) => T(x, actions()[x] || x);
  const figures =
    () => `<details class="org-facts"><summary><span><b>${num(4464622)}</b> ${T("pastoral workers worldwide", "agentes pastorais no mundo")}</span> <span><b>${num(465048)}</b> ${T("clergy", "clérigos")}</span> <span><b id="num-names">…</b> ${T("people indexed", "pessoas no índice")}</span> <span>${T("How counted", "Contagem")} ↓</span></summary>
 <p>${T("At the end of 2024 the Vatican counted 5,525 bishops, 407,421 priests and 52,102 permanent deacons. These clergy are included in the broader pastoral workforce alongside religious and lay workers. This is a ministry count, not a payroll.", "No fim de 2024 o Vaticano registrou 5.525 bispos, 407.421 padres e 52.102 diáconos permanentes. Esses clérigos estão incluídos no total dos agentes pastorais, junto com religiosos e leigos. São funções pastorais, não uma folha de pagamento.")} ${out(source, T("Vatican statistics", "Estatísticas do Vaticano"))}</p>
 <p id="org-date" hidden></p>
 <p>${T("Babel’s index counts each directory ID once, plus local clergy names matched within their jurisdiction. It includes retired people, bishops-elect and other officeholders. A person can appear in several branches. Group totals overlap. Geographic groups organize the chart and confer no authority. The index covers only a fraction of the global workforce.", "O índice do Babel conta cada identificador do diretório uma vez e agrupa os nomes locais por jurisdição. Inclui eméritos, bispos eleitos e outros titulares. A mesma pessoa pode aparecer em vários ramos. Os totais se sobrepõem. A geografia organiza o gráfico e não confere autoridade. O índice cobre apenas parte do total mundial.")} ${out(ch + "bishop/ll.html", "Catholic-Hierarchy")} · ${out("https://github.com/Tokens4Humanity/babel/blob/main/docs/CHURCH.md", T("Sources and coverage", "Fontes e cobertura"))}</p></details>`;
  function html() {
    return `${figures()}<div id="organization" aria-busy="true">${T("Loading personnel records…", "Carregando registros…")}</div>`;
  }
  const territory = (s) =>
    T(
      s,
      {
        USA: "Estados Unidos",
        Brazil: "Brasil",
        Italy: "Itália",
        France: "França",
        India: "Índia",
        Germany: "Alemanha",
        Spain: "Espanha",
        Argentina: "Argentina",
        Poland: "Polônia",
        Nigeria: "Nigéria",
        Philippines: "Filipinas",
        Canada: "Canadá",
        Australia: "Austrália",
        China: "China",
        Colombia: "Colômbia",
        "Great Britain": "Grã-Bretanha",
        "New Zealand": "Nova Zelândia",
        Japan: "Japão",
        "Papua New Guinea": "Papua-Nova Guiné",
        "Pacific (Oceania)": "Pacífico (Oceania)",
        Peru: "Peru",
        Ireland: "Irlanda",
        Indonesia: "Indonésia",
        "South Africa": "África do Sul",
        Kenya: "Quênia",
        Belgium: "Bélgica",
      }[s] || s,
    );
  const parishRole = (g, p) =>
    g.parish.staff.find((row) => row[1] === p.name)?.[0];
  // Follow appointments in this unit only. A pastor can be a vicar elsewhere,
  // even in the parish led by his own vicar.
  function linkTeam(g) {
    if (g.parish) {
      g.leads = g.people.filter((p) =>
        ["Pastor", "Administrator", "Rector"].includes(parishRole(g, p)),
      );
      g.team = g.people.filter((p) => !g.leads.includes(p));
    } else if (g.see) {
      g.leads = g.people.filter(
        (p) =>
          !p.old &&
          !p.missing &&
          (/^(?:Major )?(?:Archbishop|Bishop) of /.test(p.role) ||
            g.appointment === p),
      );
      if (g.leads.length !== 1) g.leads = [];
      g.team = g.people.filter(
        (p) =>
          !p.old &&
          !p.missing &&
          /^(?:Auxiliary Bishop|Coadjutor (?:Archbishop|Bishop)) of /.test(
            p.role,
          ),
      );
    } else return;
    if (g.team.length || g.children.length)
      for (const p of g.leads) (p.branches ??= []).push(g);
  }
  let built;
  function build() {
    const lang = T("en", "pt");
    if (
      built?.lang === lang &&
      built?.pack === window.PARISH_PACK &&
      built?.roster === window.PERSONNEL
    )
      return built.value;
    const people = new Map(),
      groups = new Map(),
      byName = new Map();
    const group = (id, name, parent, color = parent?.color || 0) => {
      if (!groups.has(id)) {
        const g = {
          id,
          name,
          parent,
          color,
          children: [],
          people: [],
          members: new Set(),
        };
        groups.set(id, g);
        if (parent) parent.children.push(g);
      }
      return groups.get(id);
    };
    function add(g, p) {
      if (!p.groups.includes(g)) p.groups.push(g);
      // Keep papal appointments in his biography. The pope already heads
      // the entire chart and must never appear among his own reports.
      if (p.key === "bprevost") {
        g.papal = true;
        root.members.add(p);
        return;
      }
      if (!g.people.includes(p)) g.people.push(p);
      while (g) {
        g.members.add(p);
        g = g.parent;
      }
    }
    const root = group("world", T("Worldwide", "Mundo"));
    const central = group(
      "central",
      T("Holy See & other", "Santa Sé e outros"),
      root,
      3,
    );
    const offices = group("curia", T("Roman Curia", "Cúria Romana"), central);
    const college = group(
      "cardinals",
      T("College of Cardinals", "Colégio Cardinalício"),
      central,
    );
    const advisory = group(
      "counsel",
      T("Advisory bodies", "Órgãos consultivos"),
      central,
    );
    const others = group(
      "other",
      T("Other offices & unplaced", "Outros cargos e sem região"),
      central,
    );
    const regions = [
      T("Europe", "Europa"),
      T("North America", "América do Norte"),
      T("South America", "América do Sul"),
      T("Africa", "África"),
      T("Asia", "Ásia"),
      T("Oceania", "Oceania"),
    ].map((n, i) => group("r" + i, n, root, [1, 4, 5, 0, 2, 6][i]));
    // A church and a territory are separate ways to find a record. Never
    // assign people to an Eastern Church by country of residence.
    const east = group(
      "east",
      T("Eastern Catholic Churches", "Igrejas Católicas Orientais"),
      root,
      7,
    );
    east.tradition = true;
    const churches = new Map();
    for (const r of db.east) {
      const family = group(
        "tradition-" + fold(r.family.en).replaceAll(" ", "-"),
        tr(r.family),
        east,
      );
      family.tradition = true;
      const child = group("east-" + r.id, tr(r.name), family);
      child.tradition = true;
      child.church = r;
      for (const id of r.sees) churches.set(id, child);
      child.alias = [r.name.en, r.name.pt, tr(r.kind), tr(r.text)].join(" ");
    }
    const P = window.PERSONNEL;
    for (const [
      key,
      [name, role, unit, place, country, r, old, page, ci],
    ] of Object.entries(P.people)) {
      const card = P.cardinals[ci];
      const missing = P.missing?.[key];
      const p = {
        key,
        name,
        missing,
        role: missing
          ? T("Last listed role", "Último cargo listado") + " · " + role
          : role,
        place,
        country,
        old,
        page,
        card,
        groups: [],
        changes: [],
        pic:
          {
            bhartma: "atl",
            bbarmar: "sj",
            bprevost: "leo",
            bkonzen: "BJK",
            bshles: "BNS",
            btranj: "BJT",
            bgrechm: "synod",
          }[key] ?? (db["church-photos"][key] ? key : undefined),
      };
      people.set(key, p);
      byName.set(fold(name), p);
      if (r !== 6) {
        const c = group(
          "c" + fold(country).replaceAll(" ", "_"),
          territory(country),
          regions[r],
        );
        c.alias = country;
        const s = group(
          unit || "misc" + c.id,
          place || T("Other offices", "Outros cargos"),
          c,
        );
        if (unit) s.see = true;
        add(s, p);
      } else if (churches.has(unit)) {
        const s = group(unit, place, churches.get(unit));
        s.see = true;
        add(s, p);
      } else add(others, p);
      if (card) {
        byName.set(fold(card.name), p);
        add(
          group(
            "card" + fold(card.country).replaceAll(" ", "_"),
            territory(card.country),
            college,
          ),
          p,
        );
      }
    }
    const heads =
      "bparolin bprevost bfernvm bmarindsm bguge brochea bsemeraro biannone byouh bbrambs bfarrellk bkoch bkoov bmendjtc bsmerilli brandaz balvara bddonatis bmamberti bareced bmarxr bcabled bpiccin bcasrig brajic bfarrellk".split(
        " ",
      );
    for (const o of db.curia) {
      const p = people.get(heads[Number(o.id.slice(6))]);
      const g = group(o.id, tr(o.name), offices);
      g.detail = o;
      g.alias = [o.name.en, o.name.pt, o.leader, tr(o.text), tr(o.role)].join(
        " ",
      );
      if (!p) continue;
      p.pic ??= o.id;
      add(g, p);
    }
    add(advisory, people.get("btaglelag"));
    add(advisory, people.get("bgrechm"));
    for (const r of db.east)
      for (const [id, name, key] of r.appointments || []) {
        const s = group(id, name, churches.get(id));
        s.see = true;
        s.appointment = people.get(key);
        add(s, s.appointment);
      }
    for (const par of db["church-parishes"]) {
      const s = groups.get({ atl: "datla", sj: "dsajb" }[par.see] || par.see);
      const g = group("local-" + par.id, par.name, s);
      g.parish = par;
      for (const [role, name, pic] of par.staff) {
        let p = byName.get(fold(name));
        if (!p) {
          p = {
            key: "local-" + fold(name).replaceAll(" ", "_"),
            name,
            pic,
            role: Church.ministryName(role),
            place: par.city,
            local: true,
            groups: [],
            changes: [],
          };
          people.set(p.key, p);
          byName.set(fold(name), p);
        }
        add(g, p);
      }
    }
    // Imported parish staff have a local identity within one jurisdiction.
    // Avoid joining two people by name across the world or promoting a parish
    // employee to the status of an unrelated bishop with the same name.
    const extra = window.PARISH_PACK;
    if (extra) {
      const units = new Map(extra.units.map((u) => [u.id, u]));
      for (const [
        k,
        id,
        name,
        city,
        uid,
        staff,
        date,
        provider,
        other,
      ] of extra.rows) {
        if (provider === "base") continue;
        const u = units.get(k);
        let s = groups.get(k);
        if (!s) {
          const c =
            groups.get("c" + fold(u.country).replaceAll(" ", "_")) || others;
          s = group(k, u.name, c);
          s.see = true;
          s.extra = u;
        }
        const g = group("par-" + id, name, s);
        g.parish = {
          id,
          name,
          city,
          staff,
          date,
          see: k,
          unit: u,
          provider,
          sources: [
            { url: extra.urls[uid] },
            ...(other == null ? [] : [{ url: extra.urls[other] }]),
          ],
        };
        for (const [role, full] of staff) {
          const key =
            "staff-" +
            k +
            "-" +
            encodeURIComponent(full.normalize("NFC").toLowerCase())
              .replaceAll("%", "_")
              .replace(/[^a-z0-9_-]/g, "-");
          let p = people.get(key);
          if (!p) {
            p = {
              key,
              name: full,
              role: Church.ministryName(role),
              place: city,
              local: true,
              unit: u,
              groups: [],
              changes: [],
            };
            people.set(key, p);
          }
          add(g, p);
        }
      }
    }
    // Link to the same see from two indexes. Never clone the person or
    // attach an entire geographic group to a Church based on its location.
    for (const [id, church] of churches) {
      const g = groups.get(id);
      g.eastern = church;
      (church.units ??= []).push(g);
      for (
        let parent = church;
        parent && parent !== root;
        parent = parent.parent
      )
        for (const p of g.members) parent.members.add(p);
    }
    const diocese = db["church-ordinations"];
    for (const p of people.values()) {
      if (!p.groups.some((g) => g.parish?.see === "sj")) continue;
      p.ordination = diocese.dates[p.name];
      p.offices = diocese.offices.filter((o) => o.names.includes(p.name));
    }
    byName.set(fold("Joseph E. Strickland"), people.get("bstric"));
    byName.set(fold("Ignace Youssif III Younan"), people.get("byounan"));
    for (const e of P.changes) {
      const p = byName.get(fold(e.person));
      if (p) p.changes.push(e);
    }
    const priority = (p) =>
      p.old
        ? 8
        : p.key === "bprevost"
          ? 0
          : p.card
            ? 1
            : p.pic
              ? 2
              : /Auxiliary|Coadjutor/.test(p.role)
                ? 4
                : 3;
    for (const g of [...groups.values()].reverse()) {
      linkTeam(g);
      g.live = [...g.members].filter((p) => !p.old && !p.missing).length;
      if (!g.parish)
        g.people.sort(
          (a, b) => priority(a) - priority(b) || a.name.localeCompare(b.name),
        );
      const score = (c) => (c.people.some((p) => !p.old && p.card) ? 1000 : 0);
      if (g !== central && g !== offices)
        g.children.sort(
          (a, b) =>
            score(b) - score(a) ||
            b.live - a.live ||
            a.name.localeCompare(b.name),
        );
      g.units?.sort(
        (a, b) =>
          b.children.length - a.children.length ||
          b.live - a.live ||
          a.name.localeCompare(b.name),
      );
      g.query = fold(
        [g.name, g.alias, g.parent?.name, g.parish?.city, g.parish?.name].join(
          " ",
        ),
      );
    }
    root.children.sort((a, b) => a.color - b.color);
    for (const p of people.values())
      p.query = fold(
        [
          p.name,
          p.card?.name,
          ...(p.offices || []).map((o) => tr(o.name)),
          p.role,
          p.country,
          p.place,
          p.key === "bprevost" ? "Pope Leo XIV Papa Leão XIV" : "",
          ...p.groups.flatMap((g) => [
            g.name,
            (g.eastern || g.parent?.eastern)?.name,
          ]),
        ].join(" "),
      );
    const atlas = db["church-atlas"];
    const places = atlas.rows.map(([index, name], i) => {
      const [continent, area] = atlas.groups[index];
      return {
        i,
        name,
        area,
        query: fold(
          [name, area, continent, Church.region(continent)].join(" "),
        ),
      };
    });
    const value = { people, groups, byName, root, places };
    built = { value, lang, pack: window.PARISH_PACK, roster: window.PERSONNEL };
    return value;
  }
  function portrait(p) {
    if (!p.card) return Church.photo(p.pic, p.name);
    return `<span class="likeness" aria-hidden="true">${esc(p.name[0])}<img src="${esc(Site.asset(p.card.image))}" alt="" loading="lazy"></span>`;
  }
  const personName = (p) =>
    p.key === "bprevost"
      ? T("Pope Leo XIV", "Papa Leão XIV")
      : p.card?.name || p.name;
  function compactRole(p) {
    if (p.local) return p.role;
    let s = p.role.split(/ of | to |, /)[0];
    return T(
      s,
      {
        Bishop: "Bispo",
        Patriarch: "Patriarca",
        "Major Archbishop": "Arcebispo maior",
        "Apostolic Administrator": "Administrador apostólico",
        "Apostolic Exarch": "Exarca apostólico",
        Archbishop: "Arcebispo",
        "Auxiliary Bishop": "Bispo auxiliar",
        "Archbishop Emeritus": "Arcebispo emérito",
        "Bishop Emeritus": "Bispo emérito",
        "Auxiliary Bishop Emeritus": "Bispo auxiliar emérito",
        "Bishop-Elect": "Bispo eleito",
        "Coadjutor Bishop": "Bispo coadjutor",
        "Vicar Apostolic": "Vigário apostólico",
        Priest: "Padre",
        "Apostolic Nuncio": "Núncio apostólico",
      }[s] || s,
    );
  }
  function movement(e) {
    return `<article class="move-record"><time>${e.date}</time><div><b>${types()[e.type]}</b>
 ${e.from ? `<div>${T("From", "De")} · ${esc(e.from)}</div>` : ""}${e.to ? `<div>${T("To", "Para")} · ${esc(e.to)}</div>` : ""}
 ${e.effective ? `<strong>${T("Effective", "Vigência")} · ${esc(e.effective)}</strong>` : ""}
 <p>${esc(tr(e.note))}</p>${out(e.url, T("Notice", "Comunicado"))} ${e.previousURL ? out(e.previousURL, T("Prior record", "Registro anterior")) : ""}</div></article>`;
  }
  const chartUrl = (g) =>
    g.parish?.unit
      ? Coverage.chart(g.parish.unit, g.parish.id)
      : g.extra
        ? Coverage.chart(g.extra)
        : "/bible/church/chart/" + g.id;
  const parishLink = (p, label) =>
    p.unit
      ? out(esc(p.sources[0].url), label || T("Source", "Fonte"))
      : `<a href="/bible/church/parish/${p.id}">${label}</a>`;
  function biography(p) {
    const history = window.PERSONNEL.events[p.key] || [];
    const direct = p.groups.filter((x) => x.parish);
    const photoSource = db["church-photos"][p.pic]?.source;
    return `<div class="person-detail"><div class="person-intro">${portrait(p)}<div><h2>${esc(p.name)}</h2>${p.card ? `<span>${T("Cardinal", "Cardeal")} · ${p.card.elector ? T("Elector", "Eleitor") : T("Non-elector", "Não eleitor")}</span>` : ""}<p>${esc(p.role)}</p></div></div>
 ${p.missing ? `<p>${T("Absent from the directory since", "Ausente do diretório desde")} ${esc(p.missing)}. ${T("Reason unknown.", "Motivo desconhecido.")}</p>` : ""}
 <div class="role-paths">${p.groups.map((g) => `<a href="${g.parish && !g.parish.unit ? "/bible/church/parish/" + g.parish.id : chartUrl(g)}">${esc(g.name)} →</a>`).join("")}</div>
 <div class="refs">${p.local ? "" : out(ch + "bishop/" + p.key + ".html", "Catholic-Hierarchy") + out(ch + "bishop/" + p.page + ".html", T("Roster", "Diretório"))}
 ${p.card ? out(p.card.url, T("Vatican biography & portrait", "Biografia e foto do Vaticano")) : photoSource ? out(photoSource, T("Photo", "Foto")) : ""}</div>
 ${p.offices?.length ? `<div class="role-paths">${p.offices.map((o) => out(o.url, tr(o.name))).join("")}</div>` : ""}
 ${
   p.local
     ? `<h3>${T("Career records", "Trajetória")}</h3>
 ${direct.map((g) => `<article class="move-record"><time>${esc(g.parish.date || "2026-12-25")}</time><div>${[T("Directory snapshot", "Registro no diretório"), Coverage.assisted(g.parish.provider)].filter(Boolean).join(" · ")} · ${esc(Church.ministryName(g.parish.staff.find((row) => row[1] === p.name)?.[0] || p.role))}<div>${g.parish.sources.map((s, i) => out(esc(s.url), i ? T("Related appointment", "Nomeação relacionada") : direct.length === 1 ? T("Directory source", "Fonte do diretório") : esc(g.parish.name))).join(" · ")}</div></div></article>`).join("")}
 ${p.ordination ? `<article class="move-record"><time>${p.ordination}</time><div>${out(db["church-ordinations"].url, T("Priestly ordination", "Ordenação presbiteral"))}</div></article>` : ""}`
     : ""
 }
 ${p.changes.length ? `<h3>${T("Personnel notices", "Comunicados")}</h3>${p.changes.map(movement).join("")}` : ""}
 ${
   history.length
     ? `<h3>${T("Career records", "Trajetória")}</h3><small>${T("Since 2015 · A notice above can describe the same event.", "Desde 2015 · Um comunicado acima pode descrever o mesmo evento.")}</small>${history
         .slice()
         .reverse()
         .map(
           ([d, a, o, f]) =>
             `<article class="move-record"><time>${d}</time><div>${out(ch + "events/" + f + ".html", title(a))}<div>${esc(o)}</div></div></article>`,
         )
         .join("")}`
     : p.changes.length || p.local
       ? ""
       : `<p>${T("No dated career records linked yet.", "Ainda não há registros datados vinculados.")}</p>`
 }</div>`;
  }

  function changes(el, m) {
    const events = window.PERSONNEL.changes;
    const filter = Site.parts()[2],
      kinds = types();
    const years = [...new Set(events.map((e) => e.date.slice(0, 4)))]
      .sort()
      .reverse();
    el.innerHTML = `<div class="directory-filters"><input type=search aria-label="${T("Search changes", "Pesquisar movimentações")}" placeholder="${T("Name, office or place", "Nome, cargo ou lugar")}" id="notice-q"><select aria-label="${T("Change", "Mudança")}" id="notice-type"><option value="">${T("All changes", "Todas as movimentações")}</option>${Object.entries(
      kinds,
    )
      .map(
        ([k, v]) =>
          `<option value="${k}" ${filter === k ? "selected" : ""}>${v} (${events.filter((e) => e.type === k).length})</option>`,
      )
      .join(
        "",
      )}</select><select id="notice-year" aria-label="${T("Year", "Ano")}"><option value="">${T("All years", "Todos os anos")}</option>${years.map((x) => `<option>${x}</option>`).join("")}</select></div><div class="directory-note" id="notice-count"></div><div id="notices"></div>`;
    function update() {
      const term = fold($("#notice-q").value),
        type = $("#notice-type").value,
        year = $("#notice-year").value;
      const list = events.filter(
        (e) =>
          (!type || e.type === type) &&
          e.date.startsWith(year) &&
          fold([e.person, e.from, e.to].join(" ")).includes(term),
      );
      $("#notice-count").textContent =
        list.length === 1
          ? T("1 notice · Announcement date", "1 comunicado · Data do anúncio")
          : num(list.length) +
            T(
              " notices · Announcement dates",
              " comunicados · Datas dos anúncios",
            );
      const target = $("#notices");
      target.innerHTML = "";
      let start = 0;
      function more() {
        target.insertAdjacentHTML(
          "beforeend",
          list
            .slice(start, start + 40)
            .map((e) => {
              const p = m.byName.get(fold(e.person));
              return `<div class="notice-row">${p ? `<button data-person="${p.key}">${portrait(p)}${esc(e.person)}</button>` : `<b>${esc(e.person)}</b>`}${movement(e)}</div>`;
            })
            .join(""),
        );
        start += 40;
        if (start < list.length) {
          const b = document.createElement("button");
          b.textContent = T("Show more", "Mostrar mais") + " ↓";
          b.onclick = () => {
            b.remove();
            more();
          };
          target.append(b);
        }
      }
      more();
    }
    el.oninput = update;
    update();
  }
  function context(g) {
    if (g.eastern)
      return `<a href="${chartUrl(g.eastern)}">${esc(g.eastern.name)} →</a>`;
    if (g.detail || g.church) {
      const r = g.detail || g.church;
      return `<div class="branch-record"><strong>${g.detail ? tr(r.role) + " · " + esc(r.leader) : tr(r.family) + " · " + tr(r.kind)}</strong>
        <p>${tr(r.text)}</p>${citations(r)}</div>`;
    }
    const list = {
      curia: ["curia"],
      counsel: ["cardinals", "synod", "leo"],
      cardinals: ["cardinals"],
      central: ["leo"],
    }[g.id];
    if (list)
      return `<div class="branch-record">${list
        .map((k) => {
          const r = db["church-roles"][k];
          return `<p><b>${tr(r.role)}</b> · ${tr(r.text)}</p>`;
        })
        .join(
          "",
        )}${citations({ sources: list.flatMap((k) => db["church-roles"][k].sources) })}</div>`;
    if (g.id === "east")
      return `<div class="branch-record">${T("These Churches share the Catholic faith and recognize the Pope. They have their own bishops and ways of worshipping. Names like Byzantine describe traditions, not ranks.", "Estas Igrejas compartilham a fé católica e reconhecem o papa. Têm seus próprios bispos e formas de celebrar. Nomes como “Bizantina” indicam tradições litúrgicas, sem definir hierarquia.")}</div>`;
    return "";
  }
  function branchHeading(g) {
    const name = `<strong>${esc(g.name)}</strong>`;
    // A linked jurisdiction stays directly navigable. Research notes open on request.
    if (g.eastern) return name + context(g);
    if (!context(g)) return name;
    return `<button class="org-about" aria-haspopup="dialog" aria-label="${esc(T("About ", "Sobre ") + g.name)}">${name}
      <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="10" cy="10" r="8"/><path d="M10 9v5M10 6v1"/></svg></button>`;
  }
  function syncLabel() {
    const { checkedAt } = window.PERSONNEL;
    if (!checkedAt) return T("Offline edition", "Edição offline");
    const day = new Date(checkedAt).toLocaleDateString(T("en-GB", "pt-BR"), {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
    return `${T("Last sync", "Última sincronização")} · <time datetime="${esc(checkedAt)}" title="${esc(checkedAt.slice(0, 16).replace("T", " "))} UTC">${esc(day)}</time>`;
  }
  function chart(el, m) {
    const search = T(
      "Find a person, place, church or office",
      "Buscar pessoa, lugar, igreja ou órgão",
    );
    const back = T("Full chart", "Organograma completo");
    el.innerHTML = `<div class="org-tools"><div class="org-search">
 <button id="org-trail" data-branch="world" aria-label="${back}" hidden>←<span> ${back}</span></button>
 <input type=search autocomplete=off placeholder="${T("Name, place or office", "Nome, local ou cargo")}" aria-label="${search}"><div id="org-matches" hidden></div></div>
 <select aria-label="${T("People", "Pessoas")}" id="org-filter"><option value="all">${T("All people", "Todas as pessoas")}</option><option value="current">${T("Exclude emeriti", "Excluir eméritos")}</option><option value="old">${T("Emeriti", "Eméritos")}</option></select>
 <div class="org-controls"><button data-zoom="-1" aria-label="Zoom −">−</button><button data-zoom="0" aria-label="${T("Fit width", "Ajustar largura")}">↔</button><button data-zoom="1" aria-label="Zoom +">+</button><button id="enlarge" title="${T("Full screen", "Tela cheia")}" aria-label="${T("Full screen", "Tela cheia")}">⛶</button></div></div>
 <div id="org-window" tabindex="0"><div id="org-sheet"></div></div>
 <div class="org-foot"><span>${T("Click a name to expand its branch. Click the selected name or anyone without a branch to see career records.", "Clique no nome para expandir o ramo. Clique no nome selecionado ou em alguém sem ramificações para ver a trajetória.")}</span>
 <div class="org-index"><span>${syncLabel()}</span><a href="/bible/church/world">${T("Browse the geographic index", "Explorar o índice geográfico")} →</a></div></div>`;
    const view = $("#org-window"),
      sheet = $("#org-sheet"),
      trail = $("#org-trail"),
      field = el.querySelector("input"),
      matches = $("#org-matches");
    const params = Site.params();
    let current =
        m.groups.get("par-" + params.get("parish")) ||
        m.groups.get(params.get("see")) ||
        m.groups.get(Site.parts()[2]) ||
        m.root,
      selected = Site.path().startsWith("/bible/church/person/")
        ? m.people.get(Site.parts()[2])
        : m.people.get(params.get("clergy")) || null,
      mode = "all",
      scale = 1;
    const show = (p) => mode === "all" || Boolean(p.old) === (mode === "old");
    const count = (g) =>
      mode === "all"
        ? g.members.size
        : mode === "current"
          ? g.live
          : g.members.size - g.live;
    const visibleBranch = (g) =>
      count(g) ||
      (!g.members.size && (mode === "all" || (g.papal && mode === "current")));
    const btn = (g, cl = "") =>
      `<button class="branch-btn ${cl}" data-branch="${g.id}"><span>${esc(g.name)}</span><small>${!g.members.size && (g.tradition || g.parish || g.papal) ? "" : num(count(g))} ›</small></button>`;
    function canExpand(p) {
      if (p === selected) return false;
      if (p.key === "bprevost") return true;
      if (
        !selected &&
        current.leads?.includes(p) &&
        p.groups.length === 1 &&
        !current.children.length &&
        current.team.every(show) &&
        current.people.filter(show).length === current.team.length + 1
      )
        return false;
      return p.branches?.some(
        (g) =>
          g.team.length || g.children.some((c) => c.members.size || c.parish),
      );
    }
    function entry(p, body) {
      const expand = canExpand(p);
      const action = expand
        ? T("Show branch for ", "Ver ramo de ")
        : T("Career records for ", "Trajetória de ");
      return body.replace(
        "<button ",
        `<button ${expand ? "data-expand" : 'aria-haspopup="dialog"'} aria-label="${esc(action + personName(p))}" `,
      );
    }
    function card(p, g, result = false) {
      const context = g.tradition
        ? [
            g.church?.appointments?.some((row) => row[2] === p.key)
              ? T("Bishop", "Bispo")
              : compactRole(p),
            g.church
              ? g.church.appointments?.find((row) => row[2] === p.key)?.[1] ||
                p.place
              : p.groups.find((group) => group.eastern?.parent === g)?.eastern
                  .name,
          ]
            .filter(Boolean)
            .join(" · ")
        : g.appointment === p
          ? T("Bishop of ", "Bispo de ") + g.name
          : g.detail
            ? tr(g.detail.role)
            : g.parish
              ? Church.ministryName(
                  g.parish.staff.find((x) => x[1] === p.name)?.[0] || p.role,
                )
              : g.id === "curia"
                ? tr(p.groups.find((x) => x.detail).detail.role)
                : g.id === "counsel"
                  ? tr(
                      db["church-roles"][
                        p.key === "btaglelag" ? "cardinals" : "synod"
                      ].role,
                    )
                  : g.people.length && g.name === p.place
                    ? compactRole(p)
                    : p.place || compactRole(p);
      const retired = p.old && !/\bemeritus\b|emérito/i.test(context);
      const body = `<button class="org-card" data-person="${p.key}" title="${esc(p.name + " · " + p.role)}">${portrait(p)}<span><b>${esc(personName(p))}</b><small>${esc(p.missing ? compactRole(p) : context)}${retired ? " · " + T("emeritus", "emérito") : ""}</small></span></button>`;
      return result ? body : entry(p, body);
    }
    function sample(g, n) {
      if (g.tradition) {
        const rank = (p) =>
          /^(Patriarch|Major Archbishop) of /.test(p.role)
            ? 0
            : p.card
              ? 1
              : /^(Archbishop|Bishop) of /.test(p.role)
                ? 2
                : 3;
        return [...g.members]
          .filter(show)
          .sort(
            (a, b) =>
              Number(!!a.old) - Number(!!b.old) ||
              rank(a) - rank(b) ||
              a.name.localeCompare(b.name),
          )
          .slice(0, n)
          .map((p) => card(p, g))
          .join("");
      }
      const members = g.people.length
        ? g.people
        : g.children.flatMap((x) =>
            x.people.length ? x.people : x.children.flatMap((y) => y.people),
          );
      if (!g.people.length && g.id !== "curia")
        members.sort(
          (a, b) =>
            Number(!!a.old) - Number(!!b.old) ||
            Number(!!b.card) - Number(!!a.card),
        );
      const seen = new Set();
      return members
        .filter((p) => show(p) && !seen.has(p) && seen.add(p))
        .slice(0, n)
        .map((p) => card(p, g))
        .join("");
    }
    function preview(g) {
      const prefix = g.parish
        ? parishLink(
            g.parish,
            esc(g.parish.city) + (g.parish.unit ? "" : " ↗"),
          )
        : "";
      const display = g.children.length || g.tradition ? 3 : 6;
      return `<div class="twig">${btn(g, "twig-head")}${prefix}${sample(g, display)}${count(g) > display ? `<button class="org-more" data-branch="${g.id}">+ ${num(count(g) - display)} ${T("more", "mais")} →</button>` : ""}</div>`;
    }
    // Render the complete unit, without the sample limit used by the world overview.
    function subtree(g, all = false) {
      const team = g.parish && g.leads.length ? g.team : [];
      const names = (list) =>
        list
          .filter((q) => q !== selected && (all || show(q)))
          .map((q) => card(q, g))
          .join("");
      const staff = names(g.people.filter((q) => !team.includes(q)));
      const children = (g.units || g.children)
        .map((child) => subtree(child, all))
        .join("");
      return `<div class="twig org-unit">${btn(g, "twig-head")}${g.parish ? parishLink(g.parish, esc(g.parish.city) + (g.parish.unit ? "" : " ↗")) : ""}${staff}${team.length ? `<div class="org-ministry">${names(team)}</div>` : ""}${children}</div>`;
    }
    function forest(items, color) {
      if (!items.length) return "";
      const n = Math.min(
        items.length,
        Math.max(1, Math.floor(view.clientWidth / 265)),
        4,
      );
      const cols = Array.from({ length: n }, () => []);
      items.forEach((unit, i) => cols[i % n].push(unit));
      return `<div class="org-columns org-below" style="--cols:${n}">${cols.map((col) => `<div class="org-column" data-color="${color}">${col.join("")}</div>`).join("")}</div>`;
    }
    function below(p) {
      return (p.branches || [])
        .map((g) => {
          const people = g.team.map((q) => card(q, g));
          const context =
            g.parish && p.groups.length > 1 ? btn(g, "twig-head") : "";
          const parishes = g.children.map((unit) => subtree(unit, true));
          // A parish is a sibling of the auxiliary bishops in this view.
          // Do not hang all the parishes from the last auxiliary.
          return `<div class="org-subtree" data-unit="${g.id}">${context}${forest([...people, ...parishes], g.color)}</div>`;
        })
        .join("");
    }
    function isolate(p) {
      // Keep every recorded affiliation. Geography labels locate a see and
      // never imply that the country or continent supervises a bishop.
      const pope = m.people.get("bprevost");
      const person = (who, role) =>
        entry(
          who,
          `<button data-person="${who.key}" class="path-person ${p === who ? "path-target" : ""}">
        ${portrait(who)}<span><b>${esc(personName(who))}</b><small>${esc(role)}</small></span>
        ${p === who ? `<span class="career-link">${T("Career records", "Trajetória")} ›</span>` : ""}</button>`,
        );
      const label = (g, text, small = "") =>
        `<button class="path-unit" data-branch="${g.id}">${esc(text)}${small ? `<small>${esc(small)}</small>` : ""}</button>`;
      const location = (g) =>
        g.eastern
          ? g.eastern.name
          : [g.parent?.parent?.name, g.parent?.name]
              .filter(Boolean)
              .join(" · ");
      const branches = [];
      const dioceses = new Map();
      for (const g of p.groups) {
        if (
          g.id === "other" &&
          p.groups.some((x) => x.detail || x.id === "counsel")
        )
          continue;
        if (g.parish) {
          if (!dioceses.has(g.parent)) dioceses.set(g.parent, []);
          const title = label(
            g,
            g.name,
            g.parish.city + " · " + Church.ministryName(parishRole(g, p)),
          );
          const lead =
            g.leads.length === 1 && g.team.includes(p) ? g.leads[0] : null;
          dioceses
            .get(g.parent)
            .push(
              lead
                ? `<div class="path-see">${title}${person(lead, Church.ministryName(parishRole(g, lead)))}</div>`
                : title,
            );
        } else if (g.detail)
          branches.push(label(g, tr(g.detail.name), tr(g.detail.role)));
        else if (g.parent?.id === "cardinals")
          branches.push(label(g, g.parent.name, g.name));
        else if (g.id === "counsel")
          branches.push(
            label(
              g,
              g.name,
              tr(
                db["church-roles"][p.key === "bgrechm" ? "synod" : "cardinals"]
                  .role,
              ),
            ),
          );
        else if (g.id === "other") branches.push(label(g, p.role));
        else {
          const head = g.team?.includes(p) && g.leads[0];
          const title = label(g, g.name, location(g));
          branches.push(
            head
              ? `<div class="path-see">${title}${person(head, compactRole(head))}</div>`
              : title,
          );
        }
      }
      const paths = (list) =>
        `<div class="path-links ${list.length === 1 ? "single" : ""}">${list.join("")}</div>`;
      for (const [g, units] of dioceses) {
        const head = g.leads[0];
        if (g.id === "dsajb")
          for (const office of p.offices || [])
            units.push(out(office.url, tr(office.name)));
        branches.push(`<div class="path-see">${label(g, g.name, location(g))}
            ${head && head !== p ? person(head, compactRole(head)) : ""}${paths(units)}</div>`);
      }
      sheet.style.width =
        Math.max(275, Math.min(view.clientWidth - 4, p.branches ? 1140 : 740)) +
        "px";
      sheet.innerHTML = `<div class="person-path">${person(pope, T("Bishop of Rome", "Bispo de Roma"))}
        ${paths(branches) + person(p, p.local ? [...new Set(p.groups.map((g) => Church.ministryName(parishRole(g, p))))].join(" · ") : p.role)}
      </div>${below(p)}`;
      scale = 1;
      sheet.style.zoom = scale;
      view.scrollTop = 0;
      view.scrollLeft = 0;
    }
    function draw() {
      if (selected) current = m.root;
      trail.hidden = !selected && current === m.root;
      $("#org-filter").disabled = !!selected || !current.members.size;
      if (selected && selected.key !== "bprevost") return isolate(selected);
      const root = current === m.root,
        parents = [];
      for (let g = current; g; g = g.parent) parents.unshift(g);
      const pope = entry(
        m.people.get("bprevost"),
        `<button class="org-pope${selected ? " path-target" : ""}" data-person="bprevost">${portrait(m.people.get("bprevost"))}<span>${T("Pope Leo XIV", "Papa Leão XIV")}<small>Robert Francis Prevost</small></span></button>`,
      );
      const above = root
        ? pope
        : `<div class="org-ancestors">${pope}${parents
            .slice(1, -1)
            .map(
              (g) =>
                `<button class="org-parent" data-branch="${g.id}">${esc(g.name)}</button>` +
                (g.leads || []).map((p) => card(p, g)).join(""),
            )
            .join("")}</div>`;
      if (
        current.church ||
        ((current.see || current.parish) && !current.children.length)
      ) {
        const people = current.people.filter(show);
        const leads = (current.leads || []).filter(show);
        const others = people.filter((p) => !leads.includes(p));
        const team = leads.length
          ? others.filter((p) => current.team.includes(p))
          : others;
        const rest = others.filter((p) => !team.includes(p));
        const focus = `<div class="org-focus">${branchHeading(current)}
          ${current.parish ? parishLink(current.parish, T("Parish record", "Paróquia") + " →") : ""}
          ${current.parish && !current.people.length ? `<small>${T("No named clergy found", "Nenhum nome encontrado")}</small>` : ""}
          ${leads.map((p) => card(p, current)).join("")}</div>`;
        sheet.style.width = Math.max(275, view.clientWidth - 4) + "px";
        sheet.innerHTML =
          above +
          focus +
          forest(
            current.units
              ? current.units
                  .filter((g) => count(g) || mode === "all")
                  .map((g) => subtree(g))
              : team.map((p) => card(p, current)),
            current.color,
          ) +
          (rest.length
            ? `<div class="org-previous"><div>${T("Other appointments and former roles", "Outras nomeações e cargos anteriores")}</div>${rest.map((p) => card(p, current)).join("")}</div>`
            : "");
        sheet.style.zoom = scale = 1;
        view.scrollTop = view.scrollLeft = 0;
        return;
      }
      const sub = current.children.filter(visibleBranch);
      const direct = current.people.filter(show);
      const items = sub.length ? sub : direct;
      const n = Math.max(1, Math.min(root ? 8 : 7, items.length));
      const cols = Array.from({ length: n }, () => []);
      items.forEach((g, i) => cols[i % n].push(g));
      const top = root
        ? above
        : above +
          `<div class="org-focus">${branchHeading(current)}
 ${current.parish ? parishLink(current.parish, T("Parish record", "Paróquia") + " →") : ""}
          ${current.parish && !current.people.length ? `<small>${T("No named clergy found", "Nenhum nome encontrado")}</small>` : ""}
 ${["datla", "dsajb"].includes(current.id) ? `<a href="/bible/church/diocese/${current.id === "datla" ? "atl" : "sj"}">${T("Diocesan record", "Diocese")} →</a>` : ""}
 ${sub.length && direct.length ? `<div class="org-leads">${direct.map((p) => card(p, current)).join("")}</div>` : ""}</div>`;
      sheet.style.setProperty("--cols", n);
      sheet.style.width =
        Math.max(n * 177, Math.min(view.clientWidth - 4, n * 285), 290) + "px";
      sheet.innerHTML =
        top +
        (items.length
          ? `<div class="org-columns">${cols
              .map((col) => {
                const branch = col[0];
                if (!sub.length)
                  return `<div class="org-column" data-color="${current.color}">${col.map((p) => card(p, current)).join("")}</div>`;
                if (selected)
                  return `<div class="org-column" data-color="${branch.color}">${btn(branch, "org-head")}${branch.children.map((c) => subtree(c, true)).join("")}</div>`;
                const below = (branch.units || branch.children).filter(
                  visibleBranch,
                );
                if (!root && (col.length > 1 || branch.church))
                  return `<div class="org-column" data-color="${branch.color}">${col.map(preview).join("")}</div>`;
                return `<div class="org-column" data-color="${branch.color}">${btn(branch, "org-head")}${branch.people
                  .filter(show)
                  .slice(0, 6)
                  .map((p) => card(p, branch))
                  .join(
                    "",
                  )}${below.map(preview).join("")}${branch.parish ? parishLink(branch.parish, T("Parish record", "Paróquia") + " →") : ""}</div>`;
              })
              .join("")}</div>`
          : current.papal && !current.members.size
            ? ""
            : `<p>${T("No names for this selection.", "Nenhum nome nesta seleção.")}</p>`);
      scale = Math.max(
        0.82,
        Math.min(1, view.clientWidth / parseFloat(sheet.style.width)),
      );
      sheet.style.zoom = scale;
      view.scrollTop = 0;
      view.scrollLeft = (view.scrollWidth - view.clientWidth) / 2;
    }
    function select(g) {
      selected = null;
      current = g;
      field.value = "";
      matches.hidden = true;
      if (g === m.root || !count(g)) {
        $("#org-filter").value = mode = "all";
      }
      Site.write(g === m.root ? "/bible/church" : chartUrl(g), true);
      updateMetadata(m);
      draw();
    }
    const find = () => {
      const q = fold(field.value);
      matches.hidden = !q;
      if (!q) return;
      const contains = (x) => q.split(" ").every((w) => x.query.includes(w));
      const ranked = (it) =>
        [...it]
          .filter(contains)
          .sort(
            (a, b) =>
              Number(fold(b.name).includes(q)) -
              Number(fold(a.name).includes(q)),
          );
      const groups = ranked(m.groups.values()),
        places = ranked(m.places),
        people = ranked(m.people.values());
      matches.innerHTML =
        groups
          .slice(0, 8)
          .map(
            (g) =>
              `<button data-branch="${g.id}"><b>${esc(g.name)}</b><small>${esc(g.parish?.city || g.parent?.name)} ›</small></button>`,
          )
          .join("") +
          places
            .slice(0, 5)
            .map(
              (p) =>
                `<a class="place-match" href="/bible/church/see/${Site.see[p.i]}">${esc(p.name)} <small>${esc(p.area)} ↗</small></a>`,
            )
            .join("") +
          people
            .slice(0, 40)
            .map((p) => card(p, p.groups[0], true))
            .join("") || T("No matches", "Nenhum resultado");
    };
    field.oninput = find;
    field.onfocus = find;
    field.onkeydown = (e) => {
      if (e.key === "Escape") matches.hidden = true;
      if (e.key === "Enter") matches.querySelector("button, a")?.click();
    };
    $("#org-filter").onchange = (e) => {
      mode = e.target.value;
      draw();
    };
    el.addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (e.target !== field && !e.target.closest("a")) matches.hidden = true;
      if (
        b?.dataset.person &&
        (b.hasAttribute("data-expand") || matches.contains(b))
      ) {
        e.stopImmediatePropagation();
        const fromSearch = matches.contains(b);
        selected = m.people.get(b.dataset.person);
        $("#org-filter").value = mode = "all";
        field.value = "";
        field.blur();
        matches.replaceChildren();
        const next = selected.unit
          ? Coverage.chart(selected.unit) +
            (selected.unit.chart ? "?" : "&") +
            "clergy=" +
            selected.key
          : "/bible/church/person/" + selected.key;
        if (Site.path() !== next) Site.write(next);
        updateMetadata(m);
        draw();
        const target = sheet.querySelector(".path-target");
        target.focus({ preventScroll: true });
        if (fromSearch || view.getBoundingClientRect().top < 0)
          view.scrollIntoView({ block: "nearest" });
        return;
      }
      if (b?.classList.contains("org-about"))
        return openRecord(
          el,
          `<h2>${esc(current.name)}</h2>${context(current)}`,
        );
      if (b?.dataset.branch) select(m.groups.get(b.dataset.branch));
      if (b?.dataset.zoom) {
        const z = Number(b.dataset.zoom),
          prev = scale;
        scale = z
          ? Math.min(2, Math.max(0.22, scale + z * 0.15))
          : Math.min(1.3, view.clientWidth / parseFloat(sheet.style.width));
        const x = view.scrollLeft + view.clientWidth / 2,
          y = view.scrollTop + view.clientHeight / 2;
        sheet.style.zoom = scale;
        view.scrollLeft = (x * scale) / prev - view.clientWidth / 2;
        view.scrollTop = (y * scale) / prev - view.clientHeight / 2;
      }
      if (b?.id === "enlarge") {
        el.classList.toggle("org-full");
        draw();
      }
    });
    el.addEventListener("keydown", (e) => {
      if (
        e.key === "Escape" &&
        selected &&
        !el.classList.contains("org-full") &&
        !el.querySelector("dialog") &&
        e.target !== field
      )
        return select(m.root);
      if (
        e.key === "Escape" &&
        el.classList.contains("org-full") &&
        !el.querySelector("dialog")
      ) {
        el.classList.remove("org-full");
        draw();
      }
    });
    // Reflow the branch columns when a phone is rotated or the panel resizes.
    let oldWidth = view.clientWidth;
    const resize = new ResizeObserver(() => {
      if (!el.isConnected) return resize.disconnect();
      if (oldWidth === view.clientWidth) return;
      oldWidth = view.clientWidth;
      if (
        !view.hidden &&
        (selected?.branches || current.units || current.see || current.parish)
      )
        draw();
    });
    resize.observe(view);
    let drag;
    view.onpointerdown = (e) => {
      if (e.pointerType === "mouse" && e.button === 0)
        drag = [e.clientX, e.clientY, view.scrollLeft, view.scrollTop];
    };
    view.onpointermove = (e) => {
      if (!drag || !e.buttons) return;
      const [x, y, a, b] = drag;
      if (Math.hypot(x - e.clientX, y - e.clientY) > 5) {
        view.setPointerCapture(e.pointerId);
        view.scrollLeft = a + x - e.clientX;
        view.scrollTop = b + y - e.clientY;
      }
    };
    view.onpointerup = view.onpointercancel = () => {
      drag = null;
    };
    draw();
  }
  let loading;
  async function loadPersonnel() {
    if (!Site.local) {
      try {
        const response = await fetch("/api/church/records", {
          signal: AbortSignal.timeout(8000),
          cache: "no-cache",
        });
        if (response.status === 200) {
          const data = await response.json();
          if (
            data.people?.bprevost &&
            data.events &&
            Array.isArray(data.changes) &&
            data.cardinals.every((c) => c.image.startsWith("assets/church/"))
          ) {
            window.PERSONNEL = data;
            return;
          }
        }
      } catch {
        // The bundled directory also works offline and during storage outages.
      }
    }
    return new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = Site.asset("personnel.js");
      s.onload = resolve;
      s.onerror = reject;
      document.head.append(s);
    });
  }
  async function bind() {
    const el = $("#organization");
    const parishes = Coverage.load();
    if (!window.PERSONNEL) {
      loading ??= loadPersonnel();
      try {
        await loading;
      } catch {
        loading = null;
        el.textContent = T(
          "Could not load directory. Reload to retry.",
          "Não foi possível carregar o diretório. Recarregue a página.",
        );
        return;
      }
    }
    await parishes;
    if (!el.isConnected) return;
    const m = build();
    updateMetadata(m);
    const date = $("#org-date");
    const { checkedAt, asOf } = window.PERSONNEL;
    date.textContent = checkedAt
      ? T("Directory dated ", "Diretório de ") +
        asOf +
        T(" · Checked ", " · Verificado em ") +
        checkedAt.slice(0, 16).replace("T", " ") +
        " UTC"
      : T(
          "Offline edition · Directory dated 2026-12-23",
          "Edição offline · Diretório de 2026-12-23",
        );
    date.hidden = false;
    $("#num-names").textContent = num(m.people.size);
    if (Site.parts()[1] === "changes") changes(el, m);
    else chart(el, m);
    el.setAttribute("aria-busy", "false");
    el.addEventListener("click", (e) => {
      const key = e.target.closest("[data-person]")?.dataset.person;
      if (!key) return;
      openRecord(el, biography(m.people.get(key)));
    });
  }
  function openRecord(el, body) {
    const d = document.createElement("dialog");
    d.className = "org-modal";
    d.innerHTML =
      `<button class="org-close" aria-label="${T("Close", "Fechar")}">×</button>` +
      body;
    d.querySelector("h2").id = "org-record-title";
    d.setAttribute("aria-labelledby", "org-record-title");
    el.append(d);
    d.showModal();
    d.querySelector(".org-close").onclick = () => d.close();
    d.addEventListener("click", (e) => {
      if (e.target === d || e.target.closest('a[href^="/"]')) d.close();
    });
    d.onclose = () => d.remove();
  }
  return { html, bind, build, biography, context, movement };
})();
