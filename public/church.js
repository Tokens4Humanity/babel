"use strict";
const Church = (() => {
  const records = (k) => db["church-" + k],
    roles = () => records("roles"),
    photos = () => records("photos"),
    parishes = () => records("parishes"),
    atlas = () => records("atlas");
  const route = () => location.hash.split("/").slice(1);
  const safe = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  const tabs = (base, list, selected) =>
    `<div class="reading-tabs">${list.map(([id, name]) => `<a href="#${base}${id ? "/" + id : ""}" ${id === selected ? 'aria-current="page"' : ""}>${name}</a>`).join("")}</div>`;
  function prayers() {
    const all = [...db["prayers-liturgy"], ...db["prayers-devotion"]],
      r = all.find((p) => p.id === route()[0]) || all[0];
    return `<section class="block liturgy faith"><h1>${tr(r.name)}</h1>${tabs(
      "prayers",
      all.map((p) => [p.id, tr(p.name)]),
      r.id,
    )}
 <div class="prayer-origin"><div><h3>${T("Earliest evidence", "Primeiros registros")}</h3><p>${tr(r.origin)}</p></div><div><h3>${T("Authorship", "Autoria")}</h3><p>${tr(r.author)}</p></div><div><h3>${T("Why it was used", "Por que se rezava")}</h3><p>${tr(r.purpose)}</p></div></div>
 ${citations(r)}
 <h2>${T("How it changed", "Como mudou")}</h2>${Liturgy.events(r.events)}
 ${profile("language")}<a href="#church/curia">${T("Explore the Roman Curia", "Explorar a Cúria Romana")} →</a></section>`;
  }
  function photo(key, name, wide = false) {
    const url = photos()[key]?.image;
    return `<span class="likeness${wide ? " facade" : ""}" aria-hidden="true">${safe(
      name
        .split(" ")
        .map((s) => s[0])
        .filter(Boolean)
        .slice(0, 2)
        .join(""),
    )}${url ? `<img loading="lazy" alt="" referrerpolicy="no-referrer" src="${url}">` : ""}</span>`;
  }
  const credits = (r, keys) =>
    citations({
      sources: [
        ...r.sources,
        ...keys
          .filter((k) => photos()[k])
          .map((k) => ({
            url: photos()[k].source,
            title:
              T("Photo", "Foto") + " · " + new URL(photos()[k].source).hostname,
          })),
      ],
    });
  function profile(key) {
    const r = roles()[key],
      pic = key === "curia" ? "office0" : key;
    return `<article class="church-profile">${r.leader ? photo(pic, r.leader) : ""}<div><h3>${tr(r.role)}</h3>${r.leader ? `<b>${r.leader}</b>` : ""}<p>${tr(r.text)}</p>${credits(r, [pic])}</div></article>`;
  }
  const stamp = () =>
    T(
      "Directory snapshot · 25 December 2026",
      "Diretório em 25 de dezembro de 2026",
    );
  const overview = () => Organization.html();
  function ministryName(s) {
    return T(
      s,
      {
        Pastor: "Pároco",
        Deacon: "Diácono",
        Administrator: "Administrador",
        Rector: "Reitor",
        "Parochial Vicar": "Vigário paroquial",
      }[s] || s,
    );
  }
  function staffLine([title, name, key]) {
    return `<div class="clergy-line">${photo(key, name)}<div><b>${safe(name)}</b><span>${ministryName(title)}</span></div></div>`;
  }
  function parish(p) {
    const r = roles()[p.see];
    return `<a class="to-see" href="#church/diocese/${p.see}">← ${tr(r.role)} · ${r.leader}</a>
 <div class="parish-place">${photos()[p.id] ? photo(p.id, p.name, true) : ""}<div><h2>${safe(p.name)}</h2>${safe(p.city)} · ${stamp()}</div></div>
 <div class="staff-grid">${p.staff.map(staffLine).join("") || T("No names listed in this record.", "Sem nomes neste registro.")}</div>
 ${p.id === "ihm" ? `<p>${T("Atlanta’s directory already lists David DesPres in Smyrna. The appointment takes effect on 1 January 2027, when Jorge I. Camas, CJM, is due to take up the vicar’s post here.", "O diretório de Atlanta já indica David DesPres em Smyrna. A transferência entra em vigor em 1º de janeiro de 2027, quando Jorge I. Camas, CJM, deve assumir como vigário aqui.")}</p>` : ""}
 ${p.id === "mogi" ? `<p>${T("The diocese dates the parish to 1740. Its pastor, Msgr. João Paulo Ferreira Ielo, is also a vicar general of the diocese.", "A diocese data a paróquia de 1740. O pároco, Mons. João Paulo Ferreira Ielo, também é vigário-geral da diocese.")}</p>` : ""}
 ${credits(p, [p.id, ...p.staff.map((s) => s[2])])}${profile("local")}`;
  }
  function search(prompt, extra = "") {
    return `<div class="directory-filters"><input type="search" id="directory" aria-label="${prompt}" placeholder="${prompt}">${extra}</div><div id="church-results"></div>`;
  }
  const directoryNote = () =>
    `<p class="directory-note">${stamp()}. ${T("Selected ministry listings. Appointments may change before a directory is updated.", "Seleção de registros locais. As nomeações podem mudar antes da atualização do diretório.")}</p>`;
  function diocese(id) {
    const aux = T("Auxiliary bishop", "Bispo auxiliar");
    return (
      profile(id) +
      (id === "atl"
        ? `<div class="staff-grid">${[
            ["Joel M. Konzen", "BJK"],
            ["Bernard E. Shlesinger III", "BNS"],
            ["John Nhàn Trần", "BJT"],
          ]
            .map(([n, k]) => staffLine([aux, n, k]))
            .join("")}</div>`
        : "") +
      `<h2>${T("Parishes and missions", "Paróquias e missões")}</h2>${directoryNote()}${search(T("Parish, city or name", "Paróquia, cidade ou nome"))}`
    );
  }
  const region = (s) =>
    T(
      s,
      {
        Africa: "África",
        Asia: "Ásia",
        Europe: "Europa",
        "North America": "América do Norte",
        "South America": "América do Sul",
        Oceania: "Oceania",
      }[s],
    );
  const attributions = () =>
    `<p class="directory-note">${T("Index adapted from", "Índice adaptado de")} ${out(atlas().source, "Wikipedia · List of Catholic dioceses")} · 2026-12-09 · ${out("https://creativecommons.org/licenses/by-sa/4.0/", "CC BY-SA 4.0")}</p>`;
  function world() {
    const regions = [...new Set(atlas().groups.map((g) => g[0]))];
    const all = T("All regions", "Todas as regiões");
    return `<p>${T("Browse the geographic index by its English titles. Some jurisdictions appear in several lists. Groupings help navigation and do not establish authority or current appointments.", "Pesquise no índice geográfico pelos títulos em inglês. Algumas jurisdições aparecem em várias listas. Os grupos ajudam na navegação e não comprovam autoridade nem nomeações atuais.")}</p>
 <p><a href="#church/diocese/atl">Atlanta</a> · <a href="#church/diocese/sj">São João da Boa Vista</a></p>
 ${attributions()}${search(T("See or country", "Sede ou país"), `<select aria-label="${all}" id="region"><option value="">${all}</option>${regions.map((s) => `<option value="${s}">${region(s)}</option>`).join("")}</select><select id="district" aria-label="${T("Group", "Grupo")}"></select>`)}`;
  }
  const worldLink = (i) =>
    `<a href="#church/see/${i}">${safe(atlas().rows[i][1])} →</a>`;
  const localId = (r) =>
    ({
      Roman_Catholic_Archdiocese_of_Atlanta: "atl",
      Roman_Catholic_Diocese_of_São_João_da_Boa_Vista: "sj",
    })[r[2]];
  function see(i) {
    const a = atlas(),
      r = a.rows[i],
      [g, title, slug, parent] = r,
      [area, group] = a.groups[g],
      local = localId(r);
    const sub = a.rows.flatMap((x, j) => (x[3] === i ? [worldLink(j)] : []));
    return `<a href="#church/world">← ${region(area)} · ${safe(group)}</a>
 <h2>${safe(title)}</h2>
 ${local ? `<p><a href="#church/diocese/${local}">${T("Bishop and local parishes", "Bispo e paróquias locais")} →</a></p>` : ""}
 ${out("https://en.wikipedia.org/wiki/" + encodeURIComponent(slug), T("Open article", "Abrir artigo"))}
 ${parent === null ? "" : `<h3>${T("Listed under", "Listado em")}</h3>${worldLink(parent)}`}
 ${sub.length ? `<h3>${T("Filed here in the index", "Neste grupo do índice")}</h3><div class="see-list">${sub.join("")}</div>` : ""}
 <p>${T("List order alone cannot establish jurisdiction. A metropolitan has limited functions in other Latin dioceses of the province.", "A ordem da lista não determina jurisdição. As atribuições do metropolita são limitadas nas demais dioceses latinas da província.")}</p>
 ${refs(roles().atl.sources.slice(1, 2))}${attributions()}`;
  }

  function historyView() {
    const topics = {
      all: T("All topics", "Todos os temas"),
      bishops: T("Local bishops", "Bispos locais"),
      pope: T("Papal authority", "Autoridade papal"),
      east: T("East & West", "Oriente e Ocidente"),
      missions: T("Missions & empire", "Missões e império"),
      participation: T("Participation", "Participação"),
    };
    const topic = route()[1];
    return `<div class="history-tools">
      <select id="history-topic" aria-label="${T("Topic", "Tema")}">${Object.entries(
        topics,
      )
        .map(
          ([id, label]) =>
            `<option value="${id}" ${topic === id ? "selected" : ""}>${label}</option>`,
        )
        .join("")}</select>
      <select id="history-order" aria-label="${T("Sort by later date", "Ordem pela data mais recente de cada par")}"><option value="old">${T("Oldest first", "Mais antigos")}</option><option value="new" ${route()[2] === "new" ? "selected" : ""}>${T("Newest first", "Mais recentes")}</option></select>
    </div><div id="church-timeline"></div>`;
  }
  function comparison(e) {
    const labels = e.contrast
      ? [
          T("Earlier account", "Registro anterior"),
          T("Later account", "Registro posterior"),
        ]
      : [T("Before", "Antes"), T("After", "Depois")];
    const branch = {
      curia: T("Roman Curia", "Cúria Romana"),
      counsel: T("Advisory bodies", "Órgãos consultivos"),
      cardinals: T("College of Cardinals", "Colégio Cardinalício"),
      east: T("Eastern Churches", "Igrejas orientais"),
    }[e.chart];
    return `<article class="church-change" id="change-${e.id}">
      <h2>${tr(e.title)}</h2>
      <div class="then-now">${["before", "after"]
        .map(
          (side, i) => `<div class="stage">
        <div class="moment">${labels[i]} · ${tr(e[side + "Date"])}</div>
        <h3>${tr(e[side + "Lead"])}</h3>
        <p>${tr(e[side])}</p>
      </div>`,
        )
        .join("")}</div>
      <details><summary>${T("Evidence and sources", "Evidências e fontes")}</summary><p>${tr(e.text)}</p>${refs(e.sources)}
        ${branch ? `<a class="today" href="#church/chart/${e.chart}">${T("In today’s chart", "No organograma atual")} · ${branch} →</a>` : ""}
      </details>
    </article>`;
  }
  function bindHistory() {
    const topic = $("#history-topic"),
      order = $("#history-order");
    function show() {
      const pairs = records("history").filter(
        (e) => topic.value === "all" || e.topic === topic.value,
      );
      if (order.value === "new") pairs.reverse();
      $("#church-timeline").innerHTML = pairs.map(comparison).join("");
    }
    topic.onchange = order.onchange = () => {
      const suffix =
        order.value === "new"
          ? "/" + topic.value + "/new"
          : topic.value === "all"
            ? ""
            : "/" + topic.value;
      history.replaceState(history.state, "", "#church/history" + suffix);
      show();
    };
    show();
  }

  function html() {
    const [view, id] = route(),
      p = parishes().find((x) => x.id === id);
    const tabsList = [
      ["", T("Organization", "Organização")],
      ["changes", T("Personnel changes", "Movimentações")],
      ["history", T("History", "História")],
    ];
    const content = new Map([
      ["changes", overview],
      ["chart", overview],
      ["person", overview],
      [
        "pope",
        () =>
          profile("leo") +
          profile("curia") +
          profile("cardinals") +
          profile("synod"),
      ],
      [
        "counsel",
        () => profile("cardinals") + profile("synod") + profile("leo"),
      ],
      [
        "curia",
        () =>
          profile("curia") +
          directoryNote() +
          search(T("Office or name", "Órgão ou nome")),
      ],
      ["history", historyView],
      [
        "east",
        () =>
          `<p>${T("These Catholic Churches have their own traditions and forms of governance in communion with Rome. They are distinct from the Latin Church.", "Estas Igrejas Católicas têm tradições e formas de governo próprias em comunhão com Roma. São distintas da Igreja Latina.")}</p>` +
          search(T("Church or tradition", "Igreja ou tradição")),
      ],
      [
        "diocese",
        () => (["sj", "atl"].includes(id) ? diocese(id) : overview()),
      ],
      ["parish", () => (p ? parish(p) : overview())],
      ["world", world],
      [
        "see",
        () =>
          /^\d+$/.test(id) && atlas().rows[Number(id)]
            ? see(Number(id))
            : world(),
      ],
    ]);
    const active = tabsList.find(([k]) => k === view)?.[0] || "";
    return `<section class="block liturgy faith church-page ${["", "chart", "changes", "person", undefined].includes(view) ? "org-page" : ""}"><h1>${T("The Catholic Church", "A Igreja Católica")}</h1>${tabs("church", tabsList, active)}
 ${!["chart", "person"].includes(view) && active === "" && content.has(view) ? `<p><a href="#church">← ${tabsList[0][1]}</a></p>` : ""}
 ${(content.get(view) || overview)()}</section>`;
  }
  function bind() {
    if ($("#organization")) return Organization.bind();
    if ($("#church-timeline")) return bindHistory();
    const input = $("#directory");
    if (!input) return;
    const [view, id] = route(),
      area = $("#region"),
      district = $("#district"),
      results = $("#church-results");
    const fold = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
    function groups() {
      district.innerHTML =
        `<option value="">${T("All groups", "Todos os grupos")}</option>` +
        atlas()
          .groups.map(([a, g], i) =>
            area.value && a !== area.value
              ? ""
              : `<option value="${i}">${safe(g)}</option>`,
          )
          .join("");
    }
    if (area) {
      groups();
      area.onchange = () => {
        groups();
        update();
      };
      district.onchange = () => update();
    }
    function update() {
      const term = fold(input.value.trim());
      let list = [];
      if (area) {
        atlas().rows.forEach((r, i) => {
          const [a, g] = atlas().groups[r[0]];
          if (
            (area.value && area.value !== a) ||
            (district.value && district.value !== String(r[0])) ||
            !fold([r[1], g, region(a)].join(" ")).includes(term)
          )
            return;
          list.push(
            () =>
              `<div class="world-record">${worldLink(i)}<span>${safe(g)}</span></div>`,
          );
        });
      } else if (view === "diocese") {
        list = parishes()
          .filter(
            (p) =>
              p.see === id &&
              fold(
                [p.name, p.city, ...p.staff.map((s) => s[1])].join(" "),
              ).includes(term),
          )
          .map(
            (p) => () =>
              `<a class="clergy-line" href="#church/parish/${p.id}">${photo(photos()[p.staff[0]?.[2]] ? p.staff[0][2] : p.id, p.name)}<div><b>${safe(p.name)} →</b><span>${safe([p.city, p.staff[0]?.[1]].filter(Boolean).join(" · "))}</span></div></a>`,
          );
      } else {
        list = db[view]
          .filter((r) =>
            fold(
              [
                tr(r.name),
                r.leader,
                tr(r.role || r.kind),
                r.family && tr(r.family),
                tr(r.text),
              ].join(" "),
            ).includes(term),
          )
          .map(
            (r) => () =>
              `<details class="office"><summary>${r.leader ? photo(r.id, r.leader) : ""}<div><b>${tr(r.name)}</b><span>${r.leader ? tr(r.role) + " · " + r.leader : tr(r.family) + " · " + tr(r.kind)}</span></div></summary><p>${tr(r.text)}</p>${refs(r.sources)}${photos()[r.id] ? out(photos()[r.id].source, T("Photo", "Foto")) : ""}</details>`,
          );
      }
      results.innerHTML = list.length
        ? ""
        : `<p>${T("No matches", "Nenhum resultado")}</p>`;
      let next = 0;
      function more() {
        const batch = list.slice(next, next + 40);
        results.insertAdjacentHTML(
          "beforeend",
          batch.map((fn) => fn()).join(""),
        );
        next += batch.length;
        if (next < list.length) {
          const btn = document.createElement("button");
          btn.textContent = T("Show more", "Mostrar mais") + " ↓";
          btn.onclick = () => {
            btn.remove();
            more();
          };
          results.append(btn);
        }
      }
      more();
    }
    input.oninput = update;
    update();
  }
  document.addEventListener(
    "error",
    (e) => {
      if (e.target.matches?.(".likeness img")) e.target.remove();
    },
    true,
  );
  return { prayers, html, bind, photo, profile, ministryName, region };
})();
