"use strict";
const Coverage = (() => {
  const esc = (x) =>
    String(x ?? "")
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const fold = (s) =>
    s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
  const num = (n) => n.toLocaleString(T("en-US", "pt-BR"));
  const source = (url, txt = T("Source", "Fonte")) =>
    url && /^https?:\/\//.test(url) ? out(esc(url), txt) : "";
  const index = (u) =>
    "https://www.catholic-hierarchy.org/diocese/" + u.id + ".html";
  const chart = (u, id = "") =>
    (u.chart ? "/bible/church/chart/" + u.id : "/bible/church?see=" + u.id) +
    (id ? (u.chart ? "?" : "&") + "parish=" + id : "");
  const assisted = (provider) =>
    ["review", "detail", "br-ai"].includes(provider)
      ? T("AI extraction", "Extração com IA")
      : "";
  let loading;
  function load() {
    return (loading ??= (async () => {
      if (!Site.local)
        try {
          const response = await fetch("/api/church/parishes", {
            cache: "no-cache",
            signal: AbortSignal.timeout(14000),
          });
          if (response.status === 200) {
            const data = await response.json();
            if (
              data.units?.length > 3000 &&
              data.rows?.length >= 189 &&
              data.urls?.length
            )
              window.PARISH_PACK = data;
          }
        } catch {}
      if (!window.PARISH_PACK)
        await new Promise((resolve) => {
          const tag = document.createElement("script");
          tag.src = Site.asset("parish-pack.js");
          tag.onload = tag.onerror = resolve;
          document.head.append(tag);
        });
      return window.PARISH_PACK;
    })());
  }
  function countryPass(data, summary, queue) {
    const paging =
      data.pagePass?.active?.length && !data.countryPass?.active?.length;
    const run = paging ? data.pagePass : data.countryPass;
    if (!run) return "";
    const active = queue?.active?.length ? queue.active : run.active || [],
      finished = (run.finished || []).map((c) => c || "Other jurisdictions");
    const stale = Date.now() - Date.parse(run.updated) > 180000;
    const label = active.length
      ? stale
        ? T("Last reported countries", "Últimos países informados")
        : paging
          ? T("Checking parish pages", "Verificando páginas paroquiais")
          : T("Checking directories", "Verificando diretórios")
      : T("Country coverage", "Cobertura por país");
    const heading = queue?.active?.length
      ? queue.phase === "extract"
        ? T("Checking clergy assignments", "Verificando nomeações")
        : T("Checking directories", "Verificando diretórios")
      : active.length && !stale && run.passType === "conference"
        ? T(
            "Checking bishops’ conferences",
            "Verificando conferências episcopais",
          )
        : active.length && !stale && run.passType === "websites"
          ? T("Checking diocesan websites", "Verificando sites diocesanos")
          : label;
    const batches = data.latestBatch || [];
    const recent = data.units.filter(
      (u) => u.attempted && Date.now() - Date.parse(u.attempted) < 86400000,
    ).length;
    const runLabel =
      queue?.active?.length || recent
        ? `${num(recent)} / ${num(data.units.length)} ${T("jurisdictions rechecked worldwide in 24 hours", "jurisdições revistas no mundo em 24 horas")}`
        : `${num(finished.length)} / ${num(run.total)} ${paging ? T("country groups in this pass", "grupos nesta rodada") : T("country groups checked", "grupos verificados")}`;
    return `<div class="coverage-countries"><div><b>${heading}</b> <span>${runLabel}</span></div>
    ${active.length ? `<div class="country-checks">${active.map(({ country, done, total }) => `<button data-country="${esc(country)}"><strong>${esc(country)}</strong><small>${num(done)} / ${num(total)}</small></button>`).join("")}</div>` : ""}
    ${!active.length && batches.length ? `<details><summary>${T("Latest checks", "Últimas consultas")}</summary><div class="country-checks">${batches.map((c) => `<button data-country="${esc(c)}">${esc(c)}</button>`).join("")}</div></details>` : ""}
    <details><summary>${T("Country results", "Resultados por país")}</summary><p>${T("A pass checks each jurisdiction for another public source. A finished pass can still have missing parishes and unknown clergy.", "A busca verifica outras fontes para cada jurisdição. Uma rodada concluída ainda pode ter paróquias e padres sem identificação.")}</p><div class="country-checks">${finished
      .slice()
      .sort((a, b) => a.localeCompare(b))
      .map((c) => {
        const { named = 0, records = 0 } = summary.get(c) || {};
        return `<button data-country="${esc(c)}"><strong>${esc(c)}</strong><small>${records ? num(named) + " / " + num(records) + " " + T("with clergy", "com clero") : T("No local records", "Sem registros locais")}</small></button>`;
      })
      .join("")}</div></details></div>`;
  }
  function html() {
    return `<section class="coverage" id="coverage"><h2>${T("Parish coverage", "Cobertura das paróquias")}</h2><p>${T("Track the search for parish clergy in each jurisdiction. A directory can list a parish without naming its priest.", "Acompanhe a busca por padres e diáconos em cada jurisdição. Uma paróquia pode aparecer no diretório sem o nome do padre.")}</p><div id="coverage-body">${source("https://www.catholic-hierarchy.org/diocese/lc.html", T("Jurisdiction index", "Índice de jurisdições"))}</div></section>`;
  }
  const home = (u) => u.name + (u.country ? " · " + u.country : "");
  function reason(u) {
    const reasons = {
      no_site: T("Website missing from index", "Site ausente no índice"),
      not_found: T(
        "No parish directory found",
        "Diretório paroquial não localizado",
      ),
      review: T("New domain to verify", "Novo domínio a verificar"),
      directory: T(
        "Directory link under review",
        "Link do diretório em análise",
      ),
      failed: T(
        "Could not read the source",
        "Não foi possível consultar a fonte",
      ),
      pending: T("Not checked yet", "Ainda não verificada"),
    };
    const why = u.reason || "";
    if (why === "gaierror" || why === "StopIteration")
      return T("Website address unavailable", "Endereço do site indisponível");
    if (why.includes("JSONDecodeError"))
      return T("Could not parse the result", "Resultado ilegível");
    if (why.includes("external redirect"))
      return T(
        "Redirect to another domain",
        "Redirecionamento para outro domínio",
      );
    if (why === "No named appointment confirmed")
      return T("No appointment confirmed", "Nomeação não confirmada");
    if (why.includes("blocked") || why.includes("anti-bot"))
      return T("Automated access restricted", "Acesso automático restrito");
    if (why.includes("robots"))
      return T("Automated access restricted", "Acesso automático restrito");
    if (why.includes("Index detail"))
      return T("Index page unavailable", "Página do índice indisponível");
    if (why.startsWith("HTTP ")) return esc(why);
    if (why === "network 28")
      return T("Request timed out", "Tempo de resposta esgotado");
    if (/network (60|35)/.test(why))
      return T(
        "Could not verify the connection",
        "Não foi possível verificar a conexão",
      );
    return reasons[u.stage] || T("Source unavailable", "Fonte indisponível");
  }
  function aggregate(data) {
    const units = new Map(
      data.units.map((x) => [x.id, { ...x, parishes: [], named: 0 }]),
    );
    for (const r of data.rows) {
      const u = units.get(r[0]);
      if (!u) continue;
      u.parishes.push(r);
      if (r[5].length) u.named++;
    }
    return units;
  }
  async function bind() {
    const holder = $("#coverage-body");
    const data = await load();
    if (!holder.isConnected) return;
    if (!data) {
      holder.textContent = T(
        "Could not load coverage.",
        "Não foi possível carregar a cobertura.",
      );
      return;
    }
    const units = aggregate(data);
    const jurisdictions = [...units.values()];
    const listed = jurisdictions.filter((u) => u.parishes.length);
    const failed = jurisdictions.filter((u) =>
      ["failed", "not_found", "no_site"].includes(u.stage),
    );
    const named = data.rows.filter((r) => r[5].length).length;
    const pending = jurisdictions.filter((u) => !u.parishes.length);
    const summary = new Map();
    for (const u of jurisdictions) {
      const stats = summary.get(u.country) || {
        units: 0,
        named: 0,
        records: 0,
        failed: 0,
        pending: 0,
      };
      stats.units++;
      stats.named += u.named;
      stats.records += u.parishes.length;
      if (!u.parishes.length) stats.pending++;
      summary.set(u.country, stats);
    }
    for (const u of failed) summary.get(u.country).failed++;
    for (const f of data.failures) {
      const group = summary.get(units.get(f.see)?.country);
      if (group) group.failed++;
    }
    summary.set("", {
      units: units.size,
      named,
      records: data.rows.length,
      failed: failed.length + data.failures.length,
      pending: pending.length,
    });
    const param = Site.params();
    let selection = units.get(param.get("diocese")),
      tab = selection ? "parishes" : param.get("show") || "units";
    let failureType = ["parish", "directory"].includes(param.get("type"))
      ? param.get("type")
      : "all";
    const categories = [
      ["units", T("Jurisdictions", "Jurisdições"), units.size],
      ["named", T("With named clergy", "Com clero identificado"), named],
      ["empty", T("No names found", "Sem nomes"), data.rows.length - named],
      [
        "failed",
        T("Failed lookups", "Falhas na busca"),
        failed.length + data.failures.length,
      ],
      [
        "pending",
        T("No local records", "Sem registros locais"),
        pending.length,
      ],
    ];
    if (!categories.some((r) => r[0] === tab) && !selection) tab = "units";
    const stamp = data.checkedAt.slice(0, 16).replace("T", " ") + " UTC";
    const countries = [
      ...new Set(jurisdictions.map((u) => u.country).filter(Boolean)),
    ].sort((a, b) => a.localeCompare(b));
    holder.parentElement.querySelector("p").hidden = true;
    holder.innerHTML = `<div class="coverage-summary"><span>${T("Parish records in ", "Registros paroquiais em ")}<b>${num(listed.length)} ${T("of", "de")} ${num(units.size)}</b> ${T("jurisdictions", "jurisdições")} · ${num(data.rows.length)} ${T("local records", "registros locais")}</span><small>${T("Last check", "Última consulta")} · ${stamp}</small></div>
 <div class="coverage-meter" aria-hidden="true"><i style="width:${(listed.length / units.size) * 100}%"></i></div>
 <div class="coverage-counts">${categories.map(([id, text, count]) => `<button data-coverage="${id}"><b>${num(count)}</b>${text}</button>`).join("")}</div>
 ${countryPass(data, summary)}<div class="coverage-tools"><input id="coverage-search" type="search" placeholder="${T("Parish, person or diocese", "Paróquia, pessoa ou diocese")}" aria-label="${T("Search coverage", "Pesquisar cobertura")}"><select id="coverage-country" aria-label="${T("Country", "País")}"><option value="">${T("All countries", "Todos os países")}</option>${countries.map((c) => `<option>${esc(c)}</option>`).join("")}</select><details><summary>${T("How counted", "Contagem")}</summary><p>${T("Local records include missions, chapels and shared pastoral areas listed alongside parishes. One named priest does not imply a complete roster. A missing name does not establish a vacancy. Failed lookups include individual parish pages and entire directories. A failed directory cannot tell us how many parishes are missing. AI extractions can misread which priest belongs to a parish. Check the linked source.", "Os registros incluem missões, capelas e áreas pastorais compartilhadas listadas junto às paróquias. Um nome não indica uma equipe completa. A falta de um nome não comprova vacância. As falhas incluem páginas de paróquias e diretórios inteiros. A falha de um diretório não revela quantas paróquias faltam. A IA pode associar o padre à paróquia errada. Consulte a fonte.")} ${source("https://www.catholic-hierarchy.org/diocese/lc.html", T("Jurisdictions", "Jurisdições"))} · ${source("https://github.com/Tokens4Humanity/babel/blob/main/docs/CHURCH.md#parish-coverage", T("Method", "Método"))}</p></details></div>
 <div class="coverage-heading" aria-live="polite"></div><div class="coverage-list"></div><button id="coverage-more" hidden>${T("Show more", "Mostrar mais")}</button>`;
    const search = $("#coverage-search"),
      country = $("#coverage-country"),
      heading = holder.querySelector(".coverage-heading"),
      list = holder.querySelector(".coverage-list"),
      more = $("#coverage-more");
    if (countries.includes(param.get("country")))
      country.value = param.get("country");
    if (selection) country.value = selection.country;
    search.value = param.get("q") || "";
    let lastScope;
    function draw() {
      const scope = country.value || selection?.country || "";
      if (scope !== lastScope) {
        lastScope = scope;
        const stats = summary.get(scope);
        if (stats) {
          const { units: total, records, named, pending, failed } = stats;
          const values = {
            units: total,
            named,
            empty: records - named,
            failed,
            pending,
          };
          const line = holder.querySelector(".coverage-summary span");
          line.innerHTML = `${scope ? "<b>" + esc(scope) + "</b> · " : ""}${T("Parish records in ", "Registros paroquiais em ")}<b>${num(total - pending)} ${T("of", "de")} ${num(total)}</b> ${T("jurisdictions", "jurisdições")} · ${num(records)} ${T("local records", "registros locais")}`;
          holder.querySelector(".coverage-meter i").style.width =
            ((total - pending) / total) * 100 + "%";
          holder
            .querySelectorAll(".coverage-counts [data-coverage]")
            .forEach(
              (b) =>
                (b.querySelector("b").textContent = num(
                  values[b.dataset.coverage],
                )),
            );
        }
      }
      holder
        .querySelectorAll("button[data-coverage]")
        .forEach((b) =>
          b.setAttribute("aria-pressed", b.dataset.coverage === tab),
        );
      const terms = fold(search.value).split(/\s+/).filter(Boolean);
      function matches(u, text = "") {
        if (country.value && country.value !== u?.country) return false;
        if (!terms.length) return true;
        const q = fold((u ? home(u) : "") + " " + text);
        return terms.every((t) => q.includes(t));
      }
      let rows, render;
      if (tab === "units" || tab === "pending") {
        rows = (tab === "pending" ? pending : jurisdictions).filter(
          (u) =>
            matches(u) ||
            (terms.length &&
              u.parishes.some((r) =>
                matches(u, r[2] + " " + r[3] + " " + r[5].flat().join(" ")),
              )),
        );
        rows.sort(
          (a, b) =>
            b.named - a.named ||
            b.parishes.length - a.parishes.length ||
            a.name.localeCompare(b.name),
        );
        render = (u) => {
          const total = u.parishes.length;
          return `<article><div><b>${total ? `<button data-unit="${u.id}">${esc(u.name)} →</button>` : esc(u.name)}</b><small>${esc([u.kind, u.country].filter(Boolean).join(" · "))}</small></div>
    <div>${total ? `<span class="coverage-named">${num(u.named)} ${T("with clergy", "com clero")}</span> · ${num(total - u.named)} ${T("without names", "sem nomes")}` : reason(u)}
    ${u.reported != null ? `<small>${num(u.reported)} ${T("parishes reported in", "paróquias informadas em")} ${u.year}</small>` : ""}</div><div>${total ? `<a href="${chart(u)}">${T("Org chart", "Organograma")}</a>` : ""} ${source(index(u))}</div></article>`;
        };
      } else if (tab === "failed") {
        rows = [
          ...data.failures
            .filter((f) => f.name)
            .map((f) => ({ u: units.get(f.see), f })),
          ...data.failures
            .filter((f) => !f.name)
            .map((f) => ({ u: units.get(f.see), f })),
          ...failed.map((u) => ({ u })),
        ].filter(({ u, f }) => matches(u, f ? f.name + " " + f.city : ""));
        const count = rows.filter(({ f }) => !!f?.name).length;
        const counts = [
          ["all", T("All failures", "Todas as falhas"), rows.length],
          ["parish", T("Parish pages", "Páginas de paróquias"), count],
          ["directory", T("Directories", "Diretórios"), rows.length - count],
        ];
        if (failureType !== "all")
          rows = rows.filter(
            ({ f }) => !!f?.name === (failureType === "parish"),
          );
        heading.innerHTML = counts
          .map(
            ([key, label, n]) =>
              `<button data-failure="${key}" aria-pressed="${failureType === key}">${label} · ${num(n)}</button>`,
          )
          .join("");
        render = ({ u, f }) =>
          `<article><div><b>${esc(f?.name || u?.name || T("Unidentified entry", "Registro não identificado"))}</b><small>${f?.name ? T("Parish", "Paróquia") : T("Directory", "Diretório")} · ${esc(f && u ? home(u) : u?.country || "")}</small></div><div class="coverage-failed">${f ? esc(reason({ stage: "failed", reason: f.reason })) : reason(u)}</div><div>${source(f?.url || u?.url || (u && index(u)), T("Check source", "Ver fonte"))}</div></article>`;
      } else {
        rows = (selection ? selection.parishes : data.rows).filter(
          (r) =>
            (selection || (tab === "named") === !!r[5].length) &&
            matches(
              units.get(r[0]),
              r[2] + " " + r[3] + " " + r[5].flat().join(" "),
            ),
        );
        rows.sort((a, b) => a[2].localeCompare(b[2]));
        render = (r) => {
          const [k, id, name, city, uid, staff, date, provider, other] = r,
            u = units.get(k);
          const path =
            provider === "base" ? "/bible/church/chart/local-" + id : chart(u, id);
          return `<article><div><b><a href="${path}">${esc(name)}</a></b><small>${esc([...new Set([city, u.name, u.country].filter(Boolean))].join(" · "))}</small></div>
      <div>${staff.length ? staff.map(([role, name]) => `<div>${esc(name)} <small>${esc(Church.ministryName(role))}</small></div>`).join("") : `<span>${T("No named clergy found", "Nenhum nome encontrado")}</span>`}</div><div>${source(data.urls[uid])}${other == null ? "" : " · " + source(data.urls[other], T("Appointment", "Nomeação"))}<small>${esc(date)}</small>${assisted(provider) ? `<small>${assisted(provider)}</small>` : ""}</div></article>`;
        };
      }
      const title = selection
        ? home(selection)
        : categories.find((c) => c[0] === tab)[1];
      if (tab !== "failed")
        heading.innerHTML = `${selection ? `<button data-coverage="units">← ${esc(country.value || T("All jurisdictions", "Todas as jurisdições"))}</button> ` : ""}<b>${esc(title)}</b> · ${num(rows.length)}`;
      list.innerHTML = rows.length
        ? ""
        : `<p>${T("No matching records.", "Nenhum registro encontrado.")}</p>`;
      let offset = 0;
      function show() {
        list.insertAdjacentHTML(
          "beforeend",
          rows
            .slice(offset, offset + 50)
            .map(render)
            .join(""),
        );
        offset += 50;
        more.hidden = offset >= rows.length;
      }
      more.onclick = show;
      show();
    }
    function update() {
      const params = new URLSearchParams();
      if (selection) params.set("diocese", selection.id);
      else if (tab !== "units") params.set("show", tab);
      if (tab === "failed" && failureType !== "all")
        params.set("type", failureType);
      if (country.value) params.set("country", country.value);
      if (search.value) params.set("q", search.value);
      Site.write("/bible/church/coverage" + (params.size ? "?" + params : ""), true);
      draw();
    }
    holder.onclick = (e) => {
      const group = e.target.closest("[data-country]");
      if (group) {
        country.value = group.dataset.country;
        selection = undefined;
        search.value = "";
        tab = "units";
        update();
        holder
          .querySelector(".coverage-countries details[open]")
          ?.removeAttribute("open");
        holder
          .querySelector(".coverage-summary")
          .scrollIntoView({ block: "start" });
        return;
      }
      const kind = e.target.closest("[data-failure]");
      if (kind) {
        failureType = kind.dataset.failure;
        update();
        return;
      }
      const b = e.target.closest("[data-coverage],[data-unit]");
      if (!b) return;
      if (b.dataset.coverage && selection && !country.value)
        country.value = selection.country;
      selection = units.get(b.dataset.unit);
      if (selection) country.value = selection.country;
      tab = selection ? "parishes" : b.dataset.coverage;
      update();
      if (heading.getBoundingClientRect().top < 0)
        holder.querySelector(".coverage-counts").scrollIntoView();
    };
    search.oninput = update;
    country.onchange = () => {
      if (selection && selection.country !== country.value) {
        selection = undefined;
        tab = "units";
      }
      update();
    };
    draw();
    // Refresh on the coverage page only. Keep the current search and filters.
    if (!Site.local) {
      let stopped = false;
      const progress = async () => {
        if (stopped || !holder.isConnected) return;
        const panel = holder.querySelector(".coverage-countries");
        if (
          panel &&
          !document.hidden &&
          !panel.querySelector("details[open]") &&
          !panel.contains(document.activeElement)
        ) {
          let queue;
          try {
            const response = await fetch("/api/church/parish-queue", {
              cache: "no-store",
              signal: AbortSignal.timeout(6000),
            });
            if (response.status === 200) queue = await response.json();
          } catch {}
          if (
            !stopped &&
            panel.isConnected &&
            !panel.querySelector("details[open]") &&
            !panel.contains(document.activeElement)
          )
            panel.outerHTML = countryPass(data, summary, queue);
        }
        if (!stopped && holder.isConnected) setTimeout(progress, 15000);
      };
      progress();
      const refresh = async () => {
        if (!holder.isConnected) return;
        if (
          document.hidden ||
          holder.contains(document.activeElement) ||
          holder.querySelector("details[open]")
        ) {
          setTimeout(refresh, 20000);
          return;
        }
        try {
          const resp = await fetch("/api/church/parishes", {
            cache: "no-cache",
          });
          if (resp.status === 200) {
            const next = await resp.json();
            if (
              holder.isConnected &&
              next.checkedAt > data.checkedAt &&
              next.rows?.length >= 189 &&
              next.units?.length > 3000
            ) {
              window.PARISH_PACK = next;
              loading = Promise.resolve(next);
              stopped = true;
              await bind();
              return;
            }
          }
        } catch {}
        if (holder.isConnected) setTimeout(refresh, 60000);
      };
      setTimeout(refresh, 60000);
    }
  }
  return { html, bind, load, chart, aggregate, assisted };
})();
