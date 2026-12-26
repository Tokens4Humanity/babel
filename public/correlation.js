"use strict";
// Shared by the HTML build and the interactive chart. Source codes stay intact
// through the import, including answers which cannot be scored as yes or no.
const Correlation = (() => {
  const { axes, years } = window.Characteristics;
  const ids = Object.keys(axes);
  const fields = Object.values(axes).flat();
  const source =
    '<a href="https://comparativeconstitutionsproject.org/download-data/">Elkins &amp; Ginsburg · CCP v5 ↗</a>';
  const france =
    '<a href="https://qpc360.conseil-constitutionnel.fr/bloc-constitutionnalite">Conseil constitutionnel ↗</a>';
  const esc = (s) =>
    String(s)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  const titles = (T) => ({
    social: T("Social protections", "Proteção social"),
    civil: T("Civil liberties", "Liberdades civis"),
    labor: T("Labor rights", "Direitos trabalhistas"),
    market: T("Economic freedoms", "Liberdades econômicas"),
    justice: T("Trial safeguards", "Garantias processuais"),
    elections: T("Electoral rules", "Regras eleitorais"),
    oversight: T("Oversight bodies", "Órgãos de controle"),
  });
  const concepts = (T) => ({
    healthr: T("Health care", "Saúde"),
    shelter: T("Housing", "Moradia"),
    socsec: T("Social security", "Seguridade social"),
    standliv: T("Adequate living standard", "Padrão de vida adequado"),
    edfree: T("Free education at some level", "Ensino gratuito em algum nível"),
    childpro: T("Children’s rights", "Direitos da criança"),
    express: T("Expression", "Expressão"),
    assem: T("Assembly", "Reunião"),
    assoc: T("Association", "Associação"),
    press: T("Press", "Imprensa"),
    privacy: T("Privacy", "Privacidade"),
    opinion: T("Opinion or conscience", "Opinião ou consciência"),
    petition: T("Petition", "Petição"),
    freerel: T("Religion", "Religião"),
    freemove: T("Movement", "Circulação"),
    acfree: T("Academic freedom", "Liberdade acadêmica"),
    infoacc: T("Access to public records", "Acesso a documentos públicos"),
    strike: T("Right to strike", "Direito de greve"),
    jointrde: T("Trade unions", "Sindicatos"),
    safework: T("Workplace safety", "Segurança no trabalho"),
    leisure: T("Rest and leisure", "Repouso e lazer"),
    remuner: T("Fair or equal pay", "Remuneração justa ou igual"),
    proprght: T("Property ownership", "Propriedade"),
    busines: T("Business activity", "Livre iniciativa"),
    transfer: T("Transfer of property", "Transferência de bens"),
    freecomp: T("Free competition", "Livre concorrência"),
    inherit: T("Inheritance", "Herança"),
    occupate: T("Choice of occupation", "Escolha de profissão"),
    fairtri: T("Fair trial", "Julgamento justo"),
    pubtri: T("Public trial", "Julgamento público"),
    couns: T("Legal counsel", "Assistência de advogado"),
    dueproc: T("Due process", "Devido processo legal"),
    doubjep: T(
      "Protection against double jeopardy",
      "Proteção contra duplo julgamento",
    ),
    expost: T("No retroactive punishment", "Irretroatividade penal"),
    habcorp: "Habeas corpus",
    referen: T("Referendums", "Referendos"),
    initiat: T("Citizen initiatives", "Iniciativa popular"),
    freeelec: T("Secret ballot", "Voto secreto"),
    camppubf: T(
      "Public campaign funding",
      "Financiamento público de campanhas",
    ),
    electfin: T(
      "Campaign finance limits",
      "Limites ao financiamento eleitoral",
    ),
    ombuds: T("Ombudsman", "Ouvidoria"),
    cc: T("Anti-corruption commission", "Comissão anticorrupção"),
    hr: T("Human rights commission", "Comissão de direitos humanos"),
    jc: T("Judicial council", "Conselho de justiça"),
    oversght: T(
      "Electoral court or commission",
      "Tribunal ou comissão eleitoral",
    ),
  });
  function value(field, n) {
    if (n >= 90 || !n) return null;
    if (field === "strike") return n === 3 ? 0 : 1;
    if (field === "oversght") return n === 4 ? 0 : 1;
    if (field === "safework" && n === 3) return 1;
    return n === 1 ? 1 : n === 2 ? 0 : null;
  }
  function calculate(rec, axis) {
    const items = axes[axis].map((field) => {
      const n = rec.answers[fields.indexOf(field)];
      const edit = rec.edits?.[field];
      return {
        field,
        n,
        val: edit ? edit.val : value(field, n),
        ref: rec.refs[field],
        edit,
      };
    });
    const known = items.filter((x) => x.val !== null);
    const yes = known.filter((x) => x.val === 1).length;
    return {
      items,
      yes,
      total: known.length,
      score:
        known.length * 3 >= items.length * 2
          ? (100 * yes) / known.length
          : null,
    };
  }
  function pearson(a, b) {
    const mean = (v) => v.reduce((s, n) => s + n, 0) / v.length;
    if (a.length < 3) return null;
    const x = mean(a),
      y = mean(b);
    let xy = 0,
      xx = 0,
      yy = 0;
    for (let i = 0; i < a.length; i++) {
      const dx = a[i] - x,
        dy = b[i] - y;
      xy += dx * dy;
      xx += dx * dx;
      yy += dy * dy;
    }
    return xx && yy ? xy / Math.sqrt(xx * yy) : null;
  }
  const thirdOptions = (T) => ({
    none: T("None", "Nenhuma"),
    hdi: T("Human development (HDI)", "Desenvolvimento humano (IDH)"),
    tax: T("Tax revenue / GDP", "Tributos / PIB"),
  });
  function analysis(plotted, state) {
    const sample = plotted.filter((d) => d.coverage != null);
    const correlate = (rows, key) =>
      pearson(
        rows.map((d) => d[key]),
        rows.map((d) => d.z),
      );
    function percentile(d, key, inverse) {
      if (sample.length < 2) return 50;
      let below = 0;
      for (const row of sample) {
        if (row === d) continue;
        if (row[key] === d[key]) below += 0.5;
        else if (inverse ? row[key] > d[key] : row[key] < d[key]) below++;
      }
      return (100 * below) / (sample.length - 1);
    }
    for (const d of sample) {
      d.balance =
        (state.weight * percentile(d, "z", state.third === "tax") +
          (100 - state.weight) * percentile(d, "coverage", true)) /
        100;
    }
    sample.sort((a, b) => b.balance - a.balance);
    sample.forEach(
      (row, i) =>
        (row.rank =
          i && Math.abs(sample[i - 1].balance - row.balance) < 1e-8
            ? sample[i - 1].rank
            : i + 1),
    );
    return {
      sample,
      rx: correlate(plotted, "x"),
      ry: correlate(plotted, "y"),
      rc: correlate(sample, "coverage"),
    };
  }
  function tone(g) {
    const avg = g.reduce((n, d) => n + d.z, 0) / g.length;
    return avg;
  }
  const ramp = ["#813874", "#a14e61", "#815f45", "#316f87", "#07675d"];
  function band(g, state) {
    const cuts =
      state.third === "tax" ? [15, 25, 35, 45] : [0.55, 0.7, 0.8, 0.9];
    const v = tone(g);
    return ramp[cuts.filter((c) => v >= c).length];
  }
  function legend(state, T) {
    const ranges =
      state.third === "tax"
        ? ["<15%", "15–25%", "25–35%", "35–45%", "≥45%"]
        : ["<0.55", "0.55–0.70", "0.70–0.80", "0.80–0.90", "≥0.90"];
    const choice = (i, body) =>
      `<button data-band="${i}" aria-pressed="${state.band === i}">${body}</button>`;
    return `<div class="legend"><b>${Compare.label(state.third, T)}</b>${choice(-1, T("All", "Todos"))}${ranges.map((v, i) => choice(i, `<i style="background:${ramp[i]}"></i>${T(v, v.replaceAll(".", ","))}`)).join("")}</div>`;
  }
  function ranking(state, data, T) {
    if (!data.outcome) return "";
    const { sample, rc } = data.outcome;
    const label = Compare.label(state.third, T),
      tax = state.third === "tax";
    const selected = sample.find((d) => d.key === state.country);
    const goal = tax
      ? T("Lower tax share", "Menor carga tributária")
      : T("Higher HDI", "Maior IDH");
    return `<section class="balance"><h2>${tax ? T("Lower taxes with fewer provisions", "Menos tributos e menos dispositivos") : T("Higher HDI with fewer provisions", "Maior IDH e menos dispositivos")}</h2>
      <p>${T("Coverage is the share of clear answers marked yes across 45 questions. At least 30 clear answers are required. The ranking combines percentiles. Countries that protect rights outside the coded text can rank higher. This comparison cannot establish causation.", "Cobertura é a proporção de respostas positivas entre as claras em 45 perguntas. São necessárias 30 respostas claras. A classificação combina percentis. Países que protegem direitos fora do texto codificado podem subir na lista. A comparação não estabelece causalidade.")} <a href="/constitution/method">${T("Method", "Método")}</a></p>
      <div class="weights"><span>${T("Fewer provisions", "Menos dispositivos")} <b>${100 - state.weight}%</b></span><input aria-label="${goal}" type="range" min="0" max="100" step="5" value="${state.weight}" id="priority"><span>${goal} <b>${state.weight}%</b></span></div>
      <div class="plot-meta"><span>${T("Coverage", "Cobertura")} × ${label} · r ${Compare.value(rc, T, 2)} · ${sample.length} ${T("countries", "países")}</span>${selected ? `<b>${selected.name} · #${selected.rank}</b>` : ""}</div>
      <div class="table-wrap"><table><thead><tr><th>#</th><th>${T("Country", "País")}</th><th>${label}</th><th>${T("Coverage", "Cobertura")}</th><th>${T("Score", "Nota")}</th></tr></thead><tbody>
      ${sample.map((d) => `<tr class="${d === selected ? "selected" : ""}"><td>${d.rank}</td><td><button data-key="${d.key}">${Compare.flag(d.key, true)} ${d.name}</button></td><td>${Compare.metric(state.third, d.z, T)}${tax ? ` <small>${d.stats.source}</small>` : ""}</td><td>${Compare.value(d.coverage, T, 1)}% <small>${d.yes}/${d.known}</small></td><td><span class="meter" style="--pct:${d.balance}%"></span>${Compare.value(d.balance, T, 1)}</td></tr>`).join("")}
      </tbody></table></div></section>`;
  }

  function sample(state, T) {
    const third = ["hdi", "tax"].includes(state.third) ? state.third : null;
    const { year, x, y, include } = state;
    const rows = Object.entries(window.Constitutions)
      .filter(([, c]) => !c.historical)
      .map(([key, c]) => {
        const rec = Scope.record(key, year, state.scope);
        const statsByAxis = ids.map((id) => (rec ? calculate(rec, id) : null));
        const scores = Object.fromEntries(
          ids.map((id, i) => [id, statsByAxis[i]?.score ?? null]),
        );
        const stats = window.Indicators[key][year];
        const known = statsByAxis.reduce(
          (total, x) => total + (x?.total || 0),
          0,
        );
        const yes = statsByAxis.reduce((total, x) => total + (x?.yes || 0), 0);
        const eligible = !!rec && (include || !rec.borrowed);
        return {
          key,
          rec,
          name: T(c.en, c.pt),
          eligible,
          scores,
          stats,
          known,
          yes,
          coverage: known >= 30 ? (100 * yes) / known : null,
          z: third ? stats[third] : null,
          x: scores[x],
          y: scores[y],
        };
      })
      .sort((a, b) => a.name.localeCompare(b.name, T("en", "pt")));
    const plotted = rows.filter(
      (d) =>
        d.eligible &&
        d.x !== null &&
        d.y !== null &&
        (!third ||
          (d.z != null &&
            (!(state.band >= 0) || band([d], state) === ramp[state.band]))),
    );
    const groups = new Map();
    for (const d of plotted) {
      const pair = d.x + "," + d.y;
      if (!groups.has(pair)) groups.set(pair, []);
      const group = groups.get(pair);
      group.push(d);
    }
    return {
      rows,
      plotted,
      groups: [...groups.values()],
      outcome: third ? analysis(plotted, state) : null,
      r: pearson(
        plotted.map((d) => d.x),
        plotted.map((d) => d.y),
      ),
    };
  }
  // File URLs cannot use replaceState to change the query on language redraw.
  let localState;
  function defaults() {
    if (localState) return { ...localState };
    const q = new URLSearchParams(location.search);
    const x = ids.includes(q.get("x")) ? q.get("x") : "social";
    const y =
      ids.includes(q.get("y")) && q.get("y") !== x
        ? q.get("y")
        : x === "civil"
          ? "social"
          : "civil";
    const key = q.get("country");
    return {
      x,
      y,
      third: ["none", "tax", "hdi"].includes(q.get("third"))
        ? q.get("third")
        : "hdi",
      band:
        q.get("third") !== "none" && /^[0-4]$/.test(q.get("band"))
          ? +q.get("band")
          : -1,
      weight: /^(100|[1-9]?[05])$/.test(q.get("weight"))
        ? Number(q.get("weight"))
        : 50,
      scope: Scope.read(q),
      include: q.get("direct") !== "1",
      year: Object.hasOwn(years, q.get("year")) ? q.get("year") : "2023",
      country:
        Object.hasOwn(window.Constitutions, key) &&
        !window.Constitutions[key].historical
          ? key
          : "brazil",
    };
  }
  function method(T) {
    const labels = concepts(T);
    return `<div class="law reading methodology"><h1>${T("How the scores work", "Como calculamos as pontuações")}</h1>
   <p class="intro">${T("Each score measures how many selected provisions appear in the coded text. A higher number means broader textual coverage. It says nothing about enforcement or the quality of government.", "Cada pontuação mede quantas disposições selecionadas aparecem no texto codificado. Quanto maior o valor, maior a cobertura textual. O número não mede a aplicação da lei nem a qualidade do governo.")}</p>
   <p>${T("We use four snapshots from Characteristics of National Constitutions. Each country has equal weight in the chart.", "Usamos quatro recortes da base Characteristics of National Constitutions. Cada país tem o mesmo peso no gráfico.")} ${source}</p>
   <section><h2>${T("From provisions to points", "Das disposições aos pontos")}</h2>
   <p>${T("Divide the number of affirmative answers by all clear answers in that dimension and multiply by 100. Four yes, one no and one unclear gives 80. If fewer than two thirds of the questions have clear answers, we withhold the score. Scores are rounded only for display.", "Dividimos as respostas afirmativas pelo total de respostas claras na dimensão e multiplicamos por 100. Quatro respostas positivas, uma negativa e uma incerta resultam em 80. Exigimos respostas claras para pelo menos dois terços dos itens. Arredondamos apenas na exibição.")}</p>
   <p>${T("A limited right to strike counts as present, as does a state duty to ensure safe work. An electoral court, a commission or both count as one body. Codes 90 and above, including referrals to ordinary law, are excluded. Open a dimension to see its CCP variables.", "Incluímos a greve com restrições e o dever estatal de garantir trabalho seguro. A existência de tribunal eleitoral, comissão ou ambos vale um ponto. Excluímos códigos a partir de 90, inclusive remissões à lei ordinária. Abra uma dimensão para ver as variáveis do CCP.")}</p>
   ${ids.map((id) => `<details><summary>${titles(T)[id]}</summary>${axes[id].map((k) => `<div>${labels[k]} · <code>${k.toUpperCase()}</code></div>`).join("")}</details>`).join("")}</section>
   <section><h2>${T("Matching and weighting", "Afinidade e ponderação")}</h2>
   <p>${T("The match is the share of identical yes or no answers among questions both countries can answer. Shared absences count. Thirty common responses are required. The cards use the seven dimensions above.", "A afinidade é a proporção de respostas iguais entre as perguntas com respostas claras nos dois países. Ausências em comum contam. Exigimos 30 respostas em comum. As cartas usam as sete dimensões acima.")}</p>
   <p>${T("HDI measures health, education and living standards. Tax revenue as a share of GDP includes social contributions. We prefer OECD general government figures and use UNU-WIDER via OWID for gaps. Coverage of government levels and contributions can differ. The year must match exactly. Missing values drop out of the three-variable chart.", "O IDH mede saúde, educação e padrão de vida. A arrecadação em relação ao PIB inclui contribuições sociais. Usamos a OCDE para governo geral e o UNU-WIDER via OWID nas lacunas. A cobertura dos níveis de governo e das contribuições pode variar. Exigimos o mesmo ano e excluímos dados ausentes do gráfico com três variáveis.")} ${Compare.sources(T)}</p>
   <p>${T("Coverage counts yes answers across all 45 questions divided by clear answers, with a minimum of 30. It measures selected content, not word count or regulatory burden. Each country earns a percentile for lower coverage and another for higher HDI or lower taxes. Each percentile is the percentage of other ranked countries it outranks, counting ties as half. The slider weights their average, initially 50% each. These are preferences, not findings about what a country should do.", "Cobertura é a proporção de respostas positivas entre as claras nas 45 perguntas, com mínimo de 30. Mede o conteúdo selecionado, sem medir extensão ou ônus regulatório. Cada país recebe um percentil por menor cobertura e outro por maior IDH ou menores tributos. Cada percentil mede a porcentagem de outros países superados, com meio ponto para empates. O controle pondera a média, inicialmente 50% para cada. Os pesos expressam preferências.")}</p></section>
   ${Scope.review(T)}
   <section><h2>${T("What a correlation can tell us", "O que uma correlação revela")}</h2>
   <p>${T("Pearson’s r measures linear association from −1 to +1 across the countries with both scores. A positive value means the two scores tend to rise together. Text length, drafting conventions and shared legal origins can affect both scores. Correlation cannot identify a causal effect.", "O r de Pearson mede a associação linear de −1 a +1 entre os países com as duas pontuações. Um valor positivo indica que elas tendem a aumentar juntas. Extensão do texto, estilo de redação e origem jurídica comum podem afetar ambas. A correlação não identifica causas.")}</p>
   <p>${T("The CCP sometimes carries coding forward from an earlier event. Turn those observations off to check sensitivity. Each chart uses one year and excludes cases with missing scores. Differences between snapshots may reflect changes in sample composition.", "Às vezes o CCP reutiliza a codificação de um evento anterior. Desative esses registros para verificar a sensibilidade. Cada gráfico usa um ano e exclui casos sem as duas pontuações. Diferenças entre anos podem refletir mudanças na amostra.")}</p>
   <p>${T("France illustrates the limits. Its constitutional framework includes the 1789 Declaration and the 1946 Preamble. A low count in the coded text can miss rights protected elsewhere. The axes do not represent left and right or a ranking of freedom.", "A França ilustra os limites. Seu bloco de constitucionalidade inclui a Declaração de 1789 e o Preâmbulo de 1946. Uma contagem baixa pode omitir direitos protegidos em outros textos. Os eixos não representam esquerda e direita nem um ranking de liberdade.")} ${france}</p>
   <p><a href="/constitution/correlation">${T("Explore the chart", "Explorar o gráfico")} →</a></p></section></div>`;
  }
  function groupNames(group, lead) {
    return [lead.name, ...group.filter((c) => c !== lead).map((c) => c.name)];
  }
  function chart(state, data, T) {
    const { x, y, country } = state,
      { groups, plotted, r } = data;
    const labels = titles(T);
    const fmt = (n) => (n === null ? "—" : Math.round(n));
    const grid = [0, 25, 50, 75, 100]
      .map(
        (n) =>
          `<span class="vl" style="left:${n}%"><i>${n}</i></span><span class="hl" style="bottom:${n}%"><i>${n}</i></span>`,
      )
      .join("");
    const dots = groups
      .map((g, i) => {
        const lead =
          g.find((c) => c.key === country) ||
          g.reduce((a, b) =>
            (a.stats.population || 0) >= (b.stats.population || 0) ? a : b,
          );
        const active = lead.key === country;
        const tip = groupNames(g, lead).join(", ");
        const size =
          g.length === 1 ? 18 : Math.round(18 + 5.3 * Math.sqrt(g.length));
        return `<button type="button" class="dot ${active ? "current" : ""}" data-group="${i}" data-lead="${lead.key}" style="left:${lead.x}%;bottom:${lead.y}%;--diam:${size}px;${data.outcome ? "background:" + band(g, state) : ""}" aria-pressed="${active}" aria-label="${esc(tip)} · ${fmt(lead.x)}, ${fmt(lead.y)}">${Compare.flag(lead.key)}</button>`;
      })
      .join("");
    const chosen = plotted.find((d) => d.key === country);
    const borrowed = plotted.filter((d) => d.rec.borrowed).length;
    return `<div class="plot-meta"><span>${plotted.length} ${T("countries", "países")} · ${borrowed} ${T("imputed", "imputados")}</span><b>${T("Pearson’s r", "r de Pearson")} ${r === null ? "—" : r.toLocaleString(T("en", "pt-BR"), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</b></div>
    ${data.outcome ? legend(state, T) : ""}<div class="plane"><div class="y-title">${labels[y]}</div><div class="field">${grid}<svg aria-hidden="true" class="stems" width="100%" height="100%"></svg>${dots}<div class="plot-tip" hidden></div></div><div class="x-title">${labels[x]}</div></div>
    <div class="plot-caption">${chosen ? `<strong>${chosen.name} · ${fmt(chosen.x)}, ${fmt(chosen.y)}</strong> ` : ""}${data.outcome ? T("Choose a color to filter by individual values. Rim colors show group means. ", "Escolha uma cor para filtrar valores individuais. A cor da borda indica a média do grupo. ") : ""}${T("Larger circles group more countries. The highlighted circle shows your selection. Other circles show the most populous country in each group.", "Círculos maiores agrupam mais países. O círculo destacado mostra o país selecionado. Os demais mostram o país mais populoso de cada grupo.")}</div>`;
  }
  function profile(state, data, T) {
    const d = data.rows.find((r) => r.key === state.country);
    const labels = titles(T),
      text = concepts(T);
    const ties = data.groups.find((g) => g.includes(d));
    const peers = (ties || [])
      .filter((c) => c !== d)
      .map((c) => {
        const { pct, same, n } = Compare.match({
          a: d.key,
          b: c.key,
          year: state.year,
          scope: state.scope,
        });
        return { ...c, pct, same, n };
      })
      .sort((a, b) => (b.pct ?? -1) - (a.pct ?? -1) || b.n - a.n);

    const score = (id) => {
      const stat = calculate(d.rec, id);
      return `<details class="feature"><summary><span>${labels[id]}</span><b>${stat.score === null ? "—" : Math.round(stat.score)}</b></summary>
     <small>${stat.yes} / ${stat.total} ${T("clear answers are positive", "respostas claras são positivas")}</small>
     ${stat.items.map(({ field, n, val, ref, edit }) => `<div class="answer"><span>${text[field]}<small>${field.toUpperCase()} · ${n}${ref ? " · " + esc(ref) : ""}${edit ? "<br>" + Scope.evidence({ edit }, T) : ""}</small></span><strong>${val === null ? "—" : val ? T("Yes", "Sim") : T("No", "Não")}</strong></div>`).join("")}</details>`;
    };
    const note = !d.rec
      ? T("No coded text for this year.", "Sem texto codificado neste ano.")
      : !d.eligible
        ? T(
            "Excluded by the imputation filter.",
            "Excluído pelo filtro de imputação.",
          )
        : data.outcome && d.z == null
          ? T(
              "Missing the selected indicator for this year.",
              "Indicador ausente para este ano.",
            )
          : state.band >= 0 && band([d], state) !== ramp[state.band]
            ? T("Outside the selected range.", "Fora do intervalo selecionado.")
            : !ties
              ? T(
                  "Too few clear answers for this pair.",
                  "Respostas insuficientes para este par.",
                )
              : null;
    return `${Compare.picker("focus-country", T("Country", "País"), d.key, T)}
    <div class="country-stats">${["hdi", "tax"].map((k) => `<span>${Compare.label(k, T)} <b>${Compare.metric(k, d.stats[k], T)}</b> ${k === "tax" ? d.stats.source || "" : ""}</span>`).join("")}</div>
    ${data.outcome ? `<a class="to-rank" href="#ranking">${d.rank ? T("Weighted rank", "Posição ponderada") + " #" + d.rank : T("View ranking", "Ver classificação")} ↓</a>` : ""}
   ${d.rec ? `<div class="record-year">${d.rec.borrowed ? T("Imputed from", "Imputado de") : T("Coded event", "Evento codificado")} ${d.rec.year} · CCP ${d.rec.event}</div>` : ""}
   ${note ? `<p>${note}</p>` : ""}
   ${d.rec ? `<div class="scores">${[state.x, state.y, ...ids.filter((k) => ![state.x, state.y].includes(k))].map(score).join("")}</div>` : ""}
   ${d.key === "france" ? `<p>${T("Other constitutional texts also protect rights in France.", "Na França, outros textos constitucionais também protegem direitos.")} ${france}</p>` : ""}
   <a class="country-link" href="/constitution/${d.key}">${T("Constitutional history", "História constitucional")} →</a>
   ${
     peers.length
       ? `<div class="same"><h3>${T("Match with", "Afinidade com")} ${d.name}</h3>
   <p>${T("Same chart position. Matches use all comparable answers, including shared absences.", "Mesma posição no gráfico. O cálculo usa todas as respostas comparáveis, inclusive ausências em comum.")}</p>
   ${peers.map((c) => `<div><button data-key="${c.key}">${c.name}</button><small>${c.same}/${c.n}</small><a aria-label="${T("Compare", "Comparar")} ${d.name} × ${c.name} · ${c.pct == null ? "—" : Math.round(c.pct) + "%"}" href="/constitution/compare?a=${d.key}&b=${c.key}&year=${state.year}&scope=${state.scope}">${c.pct == null ? "—" : Math.round(c.pct) + "%"} →</a></div>`).join("")}
   ${peers.some((c) => c.pct == null) ? `<p>${T("A match requires 30 comparable answers.", "A afinidade exige 30 respostas comparáveis.")}</p>` : ""}</div>`
       : ""
   }`;
  }

  function view(T, state = defaults()) {
    const labels = titles(T);
    const data = sample(state, T);
    const select = (field, label, choices) =>
      Compare.picker("axis-" + field, label, state[field], T, choices);
    return `<div class="correlations"><h1>${T("Correlation", "Correlação")}</h1>
   <p>${T("Scores from 0 to 100 show how many selected provisions appear in each text. Enforcement can differ.", "Notas de 0 a 100 indicam a presença de disposições no texto. A aplicação prática pode variar.")}</p>
   <div class="corr-tools">
     ${select("x", T("Horizontal axis", "Eixo horizontal"), labels)}
     ${select("y", T("Vertical axis", "Eixo vertical"), labels)}
     ${select("third", T("Color by", "Cor por"), thirdOptions(T))}
     ${select("year", T("Year", "Ano"), Object.fromEntries(Object.keys(years).map((y) => [y, y])))}
     <label class="allow-borrow"><input id="imputed" type="checkbox" ${state.include ? "checked" : ""}><span>${T("Include imputed records", "Incluir dados imputados")}<small>${T("Uses coding from an earlier text", "Usa dados de um texto anterior")}</small></span></label>
   </div>
   ${Scope.control(state, T)}
   <div class="chart-body"><div class="scatter">${chart(state, data, T)}</div>
   <aside class="score-profile">${profile(state, data, T)}</aside></div>
   ${data.outcome ? `<div class="r-outcomes"><span>${Compare.label(state.third, T)} × ${labels[state.x]} <b>r ${Compare.value(data.outcome.rx, T, 2)}</b></span><span>${Compare.label(state.third, T)} × ${labels[state.y]} <b>r ${Compare.value(data.outcome.ry, T, 2)}</b></span></div>` : ""}
   <p class="chart-source">${source} · ${Compare.sources(T)} · <a href="https://ourworldindata.org/grapher/population">${T("Population", "População")} ↗</a> · <a href="/constitution/method">${T("Scoring and limitations", "Método e limitações")}</a> · <button id="export-data" hidden>${T("Download CSV", "Baixar CSV")}</button></p>
   <div id="ranking">${ranking(state, data, T)}</div>
   <details class="score-list"><summary>${T("All countries and missing scores", "Todos os países e dados ausentes")}</summary><div class="table-wrap">
   <table><thead><tr><th>${T("Country", "País")}</th><th>${labels[state.x]}</th><th>${labels[state.y]}</th><th>${Compare.label("hdi", T)}</th><th>${Compare.label("tax", T)}</th><th>${T("Source event", "Evento de origem")}</th></tr></thead>
   <tbody>${data.rows.map((d) => `<tr><td><button data-key="${d.key}">${d.name}</button></td><td>${d.x === null ? "—" : Math.round(d.x)}</td><td>${d.y === null ? "—" : Math.round(d.y)}</td><td>${Compare.metric("hdi", d.stats.hdi, T)}</td><td>${Compare.metric("tax", d.stats.tax, T)} ${d.stats.source || ""}</td><td>${!d.rec ? T("No data", "Sem dados") : d.rec.year + (d.rec.borrowed ? " · " + (state.include ? T("Imputed", "Imputado") : T("Excluded", "Excluído")) : "")}</td></tr>`).join("")}</tbody></table></div></details></div>`;
  }
  function download(state, data) {
    const lines = [
      [
        "country",
        "series",
        "year",
        "source_event",
        "source_year",
        "imputed",
        "plotted",
        ...ids,
        "hdi",
        "tax_pct_gdp",
        "tax_source",
        "yes",
        "known",
        "coverage",
        "axis_x",
        "axis_y",
        "third",
        "indicator_band",
        "indicator_weight_pct",
        "weighted_score",
        "rank",
        "population",
        "source_scope",
        "adjusted_fields",
        "preamble_ccp",
        "documents_ccp",
        "rights_form_ccp",
        "instrument_codes",
        "instrument_ref",
        "edition",
        "review",
        "provision",
      ],
    ];
    for (const d of data.rows)
      lines.push([
        d.name,
        d.key,
        state.year,
        d.rec?.event,
        d.rec?.year,
        d.rec?.borrowed,
        data.plotted.includes(d),
        ...ids.map((k) => d.scores[k]),
        d.stats.hdi,
        d.stats.tax,
        d.stats.source,
        d.rec ? d.yes : null,
        d.rec ? d.known : null,
        d.coverage,
        state.x,
        state.y,
        state.third,
        state.band < 0 ? "all" : state.band,
        data.outcome ? state.weight : null,
        d.balance,
        d.rank,
        d.stats.population,
        state.scope,
        Object.keys(d.rec?.edits || {}).join(" "),
        d.rec?.preamble,
        d.rec?.documents,
        d.rec?.rights,
        d.rec?.instruments.join(" "),
        d.rec?.instrumentRef,
        ...window.Characteristics.sources[d.key],
      ]);
    const csv = lines
      .map((r) =>
        r
          .map((s) => '"' + String(s ?? "").replaceAll('"', '""') + '"')
          .join(","),
      )
      .join("\r\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    a.download = `babel-${state.year}-${state.x}-${state.y}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  // Keep each exact coordinate visible when nearby markers compete for space.
  // Recalculate from the original scores on resize, never from previous offsets.
  function position(field, groups) {
    const w = field.clientWidth,
      h = field.clientHeight;
    if (!w || !h) return;
    const dots = Array.from(field.querySelectorAll(".dot"), (el, i) => {
      const { x, y } = groups[i][0];
      const radius =
        el.offsetWidth / 2 + (el.classList.contains("current") ? 3 : 0);
      return {
        el,
        radius,
        x: (x * w) / 100,
        y: ((100 - y) * h) / 100,
        dx: 0,
        dy: 0,
      };
    });
    const placed = [];
    let stems = "";
    for (const d of dots.sort((a, b) => b.radius - a.radius)) {
      // Place larger targets first, then search outwards in pixel rings.
      search: for (let radius = 0; radius < 100; radius += 2) {
        const count = Math.max(1, Math.ceil(radius * 2));
        for (let j = 0; j < count; j++) {
          const angle = (j * 2 * Math.PI) / count;
          const dx = radius * Math.cos(angle),
            dy = radius * Math.sin(angle);
          const x = d.x + dx,
            y = d.y + dy;
          if (x < 0 || x > w || y < 0 || y > h) continue;
          if (
            placed.some(
              (p) =>
                (p.x + p.dx - x) ** 2 + (p.y + p.dy - y) ** 2 <
                (p.radius + d.radius + 2) ** 2,
            )
          )
            continue;
          d.dx = dx;
          d.dy = dy;
          break search;
        }
      }
      placed.push(d);
      d.el.style.translate = `${d.dx}px ${d.dy}px`;
      if (d.dx || d.dy)
        stems += `<path d="M${d.x} ${d.y}l${d.dx} ${d.dy}"/><circle cx="${d.x}" cy="${d.y}" r="1.7"/>`;
    }
    field.querySelector("svg").innerHTML = stems;
  }

  function bind(T, links) {
    const main = document.querySelector("main");
    const state = defaults();
    let data;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.target.isConnected) position(entry.target, data.groups);
      else observer.disconnect();
    });
    function attach() {
      const root = main.querySelector(".correlations");
      data = sample(state, T);
      root.querySelector("#export-data").hidden = false;
      const field = root.querySelector(".field");
      observer.disconnect();
      position(field, data.groups);
      observer.observe(field);
      const tip = root.querySelector(".plot-tip");
      function tooltip(e) {
        const dot = e.target.closest(".dot");
        if (!dot) {
          tip.hidden = true;
          return;
        }
        const group = data.groups[Number(dot.dataset.group)],
          d = group.find((c) => c.key === dot.dataset.lead);
        const names = groupNames(group, d).slice(0, 4).join(", ");
        tip.textContent =
          names +
          (group.length > 4 ? " +" + (group.length - 4) : "") +
          " · " +
          Math.round(d.x) +
          ", " +
          Math.round(d.y) +
          (data.outcome
            ? " · " +
              Compare.label(state.third, T) +
              " " +
              Compare.metric(state.third, tone(group), T)
            : "");
        tip.hidden = false;
        const rect = dot.getBoundingClientRect(),
          bounds = field.getBoundingClientRect();
        tip.style.left =
          Math.max(
            -20,
            Math.min(
              rect.x + rect.width / 2 - bounds.x - tip.offsetWidth / 2,
              dot.parentElement.clientWidth - tip.offsetWidth + 20,
            ),
          ) + "px";
        tip.style.top =
          rect.y -
          bounds.y +
          (d.y > 72 ? rect.height + 7 : -tip.offsetHeight - 7) +
          "px";
      }
      root.onpointerover = root.onfocusin = tooltip;
      root.onfocusout = () => (tip.hidden = true);
      root.onpointerleave = () => (tip.hidden = true);
      const choices = {
        x: titles(T),
        y: titles(T),
        year: Object.fromEntries(Object.keys(years).map((y) => [y, y])),
        third: thirdOptions(T),
      };
      for (const field of Object.keys(choices))
        Compare.bindPicker(
          "axis-" + field,
          T,
          (v) => {
            const other = field === "x" ? "y" : "x";
            if ((field === "x" || field === "y") && state[other] === v)
              state[other] = state[field];
            if (field === "third") state.band = -1;
            state[field] = v;
            draw();
          },
          choices[field],
        );
      Compare.bindPicker("focus-country", T, (key) => {
        state.country = key;
        draw();
      });
      Scope.attach(state, T, () => draw());
      root.querySelector("#imputed").onchange = (e) => {
        state.include = e.target.checked;
        draw("imputed");
      };
      const slider = root.querySelector("#priority");
      if (slider)
        slider.oninput = () => {
          state.weight = +slider.value;
          data = sample(state, T);
          const panel = document.createElement("div");
          panel.innerHTML = ranking(state, data, T);
          for (const selector of [
            ".weights span:first-child",
            ".weights span:last-child",
            ".balance .plot-meta",
            ".balance .table-wrap",
          ]) {
            root
              .querySelector(selector)
              .replaceWith(panel.querySelector(selector));
          }
          root.querySelector(".score-profile").innerHTML = profile(
            state,
            data,
            T,
          );
          Compare.bindPicker("focus-country", T, (key) => {
            state.country = key;
            draw();
          });
          links();
          save();
          slider.focus({ preventScroll: true });
        };
      root.onclick = (e) => {
        if (e.target.closest("#export-data")) return download(state, data);
        const filter = e.target.closest("[data-band]");
        if (filter) {
          state.band = +filter.dataset.band;
          draw();
          root
            .querySelector('[data-band="' + state.band + '"]')
            ?.focus({ preventScroll: true });
          return;
        }
        const dot = e.target.closest(".dot");
        const button = e.target.closest("[data-key]");
        if (!dot && !button) return;
        const group = dot ? data.groups[Number(dot.dataset.group)] : null;
        if (button) state.country = button.dataset.key;
        else {
          const index = group.findIndex((d) => d.key === state.country);
          state.country =
            index === -1
              ? dot.dataset.lead
              : group[(index + 1) % group.length].key;
        }
        const scroll = e.target.closest("table") || (dot && innerWidth <= 900);
        draw(dot ? "dot" : "focus-country");
        if (scroll)
          main
            .querySelector(".score-profile")
            .scrollIntoView({ block: "start" });
      };
    }
    function save() {
      if (location.protocol !== "file:") {
        const url = new URL(location.href);
        for (const key of [
          "x",
          "y",
          "country",
          "year",
          "third",
          "weight",
          "scope",
        ])
          url.searchParams.set(key, state[key]);
        if (state.band >= 0) url.searchParams.set("band", state.band);
        else url.searchParams.delete("band");
        if (state.include) url.searchParams.delete("direct");
        else url.searchParams.set("direct", "1");
        history.replaceState(null, "", url);
      } else localState = { ...state };
    }
    function draw(focus) {
      save();
      const open = main.querySelector(".score-list").open;
      main.innerHTML = view(T, state);
      links();
      attach();
      main.querySelector(".score-list").open = open;
      if (focus && focus !== "focus-country")
        main
          .querySelector(focus === "dot" ? ".dot.current" : "#" + focus)
          ?.focus({ preventScroll: true });
      main.querySelector(".plot-tip").hidden = true;
    }
    attach();
  }
  return {
    method,
    view,
    bind,
    sample,
    pearson,
    calculate,
    defaults,
    titles,
    concepts,
    esc,
  };
})();
