"use strict";
const Church = (() => {
  const records = (k) => db["church-" + k],
    roles = () => records("roles"),
    photos = () => records("photos"),
    parishes = () => records("parishes"),
    atlas = () => records("atlas");
  const route = () => Site.parts().slice(1);
  const safe = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  const tabs = (base, list, selected) =>
    `<div class="reading-tabs">${list.map(([id, name]) => `<a href="/bible/${base}${id && id !== "pater" ? "/" + id : ""}" ${id === selected ? 'aria-current="page"' : ""}>${name}</a>`).join("")}</div>`;
  function prayers() {
    const all = [...db["prayers-liturgy"], ...db["prayers-devotion"]],
      r = all.find((p) => p.id === route()[0]) || all[0];
    return `<section class="block liturgy faith"><h1>${tr(r.name)}</h1>${tabs(
      "prayers",
      all.map((p) => [p.id, tr(p.name)]),
      r.id,
    )}
 <details class="prayer-context"><summary>${T("Origins, authorship and purpose", "Origem, autoria e finalidade")}</summary>
 <div class="prayer-origin"><div><h3>${T("Earliest evidence", "Primeiros registros")}</h3><p>${tr(r.origin)}</p></div><div><h3>${T("Authorship", "Autoria")}</h3><p>${tr(r.author)}</p></div><div><h3>${T("Why it was used", "Por que se rezava")}</h3><p>${tr(r.purpose)}</p></div></div>
 ${refs(r.sources)}</details>
 ${Timeline.archive(r.id, r.events)}
 ${profile("language")}<a href="/bible/church/curia">${T("Explore the Roman Curia", "Explorar a Cúria Romana")} →</a></section>`;
  }
  function photo(key, name, wide = false) {
    const url = photos()[key]?.image;
    return `<span class="likeness${wide ? " facade" : ""}" aria-hidden="true">${safe(
      name
        .replace(/\([^)]*\)/g, " ")
        .split(/\s+/)
        .map((s) => s.match(/\p{L}/u)?.[0])
        .filter(Boolean)
        .slice(0, 2)
        .join(""),
    )}${url ? `<img loading="lazy" alt="" data-photo="${safe(key)}" src="${Site.asset(url)}">` : ""}</span>`;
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
        "Pastor in solidum": "Pároco solidário",
        "Associate Pastor": "Vigário paroquial",
        Priest: "Padre",
        "Priest in Residence": "Padre residente",
        "Priest In Residence": "Padre residente",
        "Assisting Priest": "Padre auxiliar",
        "Guest Priest": "Padre convidado",
        "Co-Pastor": "Copároco",
        "Co-Parish Priest": "Copároco",
        "Priest in Charge": "Padre responsável",
        Curate: "Vigário paroquial",
        Moderator: "Moderador",
        "Parish Chaplain": "Capelão paroquial",
        "Deacon and Parish Administration Coordinator":
          "Diácono e coordenador da administração paroquial",
        Missionary: "Missionário",
        Vicar: "Vigário",
        "Parish Priest": "Pároco",
        "Parish Administrator": "Administrador paroquial",
        Chaplain: "Capelão",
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
    const r = roles()[p.see],
      eastern = db.east.find((e) => e.sees.includes(p.see));
    const parent = eastern
      ? `<a class="to-see" href="/bible/church/chart/${p.see}">← ${safe(tr(eastern.name))} · ${T("Local bishop", "Bispo local")}</a>`
      : `<a class="to-see" href="/bible/church/diocese/${p.see}">← ${tr(r.role)} · ${r.leader}</a>`;
    return `${parent}
 <div class="parish-place">${photos()[p.id] ? photo(p.id, p.name, true) : ""}<div><h2>${safe(p.name)}</h2>${safe(p.city)} · ${stamp()}</div></div>
 <div class="staff-grid">${p.staff.map(staffLine).join("") || T("No names listed in this record.", "Sem nomes neste registro.")}</div>
 ${p.id === "ihm" ? `<p>${T("Atlanta’s directory already lists David DesPres in Smyrna. The appointment takes effect on 1 January 2027, when Jorge I. Camas, CJM, is due to take up the vicar’s post here.", "O diretório de Atlanta já indica David DesPres em Smyrna. A transferência entra em vigor em 1º de janeiro de 2027, quando Jorge I. Camas, CJM, deve assumir como vigário aqui.")}</p>` : ""}
 ${p.id === "mogi" ? `<p>${T("The diocese dates the parish to 1740. Its pastor, Msgr. João Paulo Ferreira Ielo, is also a vicar general of the diocese.", "A diocese data a paróquia de 1740. O pároco, Mons. João Paulo Ferreira Ielo, também é vigário-geral da diocese.")}</p>` : ""}
 ${credits(p, [p.id, ...p.staff.map((s) => s[2])])}${eastern ? "" : profile("local")}`;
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
 <p><a href="/bible/church/diocese/atl">Atlanta</a> · <a href="/bible/church/diocese/sj">São João da Boa Vista</a></p>
 ${attributions()}${search(T("See or country", "Sede ou país"), `<select aria-label="${all}" id="region"><option value="">${all}</option>${regions.map((s) => `<option value="${s}">${region(s)}</option>`).join("")}</select><select id="district" aria-label="${T("Group", "Grupo")}"></select>`)}`;
  }
  const worldLink = (i) =>
    `<a href="/bible/church/see/${Site.see[i]}">${safe(atlas().rows[i][1])} →</a>`;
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
    return `<a href="/bible/church/world">← ${region(area)} · ${safe(group)}</a>
 <h2>${safe(title)}</h2>
 ${local ? `<p><a href="/bible/church/diocese/${local}">${T("Bishop and local parishes", "Bispo e paróquias locais")} →</a></p>` : ""}
 ${out("https://en.wikipedia.org/wiki/" + encodeURIComponent(slug), T("Open article", "Abrir artigo"))}
 ${parent === null ? "" : `<h3>${T("Listed under", "Listado em")}</h3>${worldLink(parent)}`}
 ${sub.length ? `<h3>${T("Filed here in the index", "Neste grupo do índice")}</h3><div class="see-list">${sub.join("")}</div>` : ""}
 <p>${T("List order alone cannot establish jurisdiction. A metropolitan has limited functions in other Latin dioceses of the province.", "A ordem da lista não determina jurisdição. As atribuições do metropolita são limitadas nas demais dioceses latinas da província.")}</p>
 ${refs(roles().atl.sources.slice(1, 2))}${attributions()}`;
  }

  function historyView() {
    const topics = {
      bishops: T("Local bishops", "Bispos locais"),
      pope: T("Papal authority", "Autoridade papal"),
      east: T("East & West", "Oriente e Ocidente"),
      missions: T("Missions & empire", "Missões e império"),
      participation: T("Participation", "Participação"),
    };
    return (
      (Site.parts()[2] ? "" : Religions.history()) +
      Timeline.sequence(
        records("history"),
        topics,
        Timeline.article,
        "/bible/church/history",
      )
    );
  }

  function html() {
    const [view, id] = route(),
      p = parishes().find((x) => x.id === id);
    const tabsList = [
      ["", T("Org Chart", "Organograma")],
      ["changes", T("Career changes", "Carreiras")],
      ["history", T("History", "História")],
      ["coverage", T("Coverage", "Cobertura")],
    ];
    const content = new Map([
      ["changes", overview],
      ["coverage", Coverage.html],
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
    const tab = tabsList.find(([key]) => key === (view ?? ""));
    const active = tab?.[0] ?? "";
    const wide = tab || view === "chart" || view === "person";
    return `<section class="block liturgy faith church-page ${wide ? "org-page" : ""}"><h1>${T("The Catholic Church", "A Igreja Católica")}</h1>${tabs("church", tabsList, active)}
 ${!["chart", "person"].includes(view) && active === "" && content.has(view) ? `<p><a href="/bible/church">← ${tabsList[0][1]}</a></p>` : ""}
 ${(content.get(view) || overview)()}</section>`;
  }
  function bind() {
    if ($("#coverage")) return Coverage.bind();
    if ($("#organization")) return Organization.bind();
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
              `<a class="clergy-line" href="/bible/church/parish/${p.id}">${photo(photos()[p.staff[0]?.[2]] ? p.staff[0][2] : p.id, p.name)}<div><b>${safe(p.name)} →</b><span>${safe([p.city, p.staff[0]?.[1]].filter(Boolean).join(" · "))}</span></div></a>`,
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
