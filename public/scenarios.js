"use strict";
const Scenarios = (() => {
  let chosen;
  function country() {
    const k = new URLSearchParams(location.search).get("country");
    return chosen || (Object.hasOwn(window.Indicators, k) ? k : "brazil");
  }
  function count(row, start, end) {
    return new Set(
      row.events
        .filter(([y, type]) => y >= start && y <= end && type === "amendment")
        .map(([y]) => y),
    ).size;
  }
  function test(row) {
    if (!row.ranges?.some(([a, b]) => a <= 1945 && b >= 2019)) return null;
    const forecast = count(row, 1945, 1969) * 2,
      actual = count(row, 1970, 2019);
    return { forecast, actual, error: Math.abs(actual - forecast) };
  }
  function estimates(row) {
    const range = row.ranges?.at(-1);
    if (!range || range[1] < 2019) return [];
    const [start, end] = range;
    const since = row.events
      .filter(([y, t]) => y >= start && ["new", "interim"].includes(t))
      .at(-1)?.[0];
    const windows = [10, 25, 50].map((n) => [end - n + 1, false]);
    if (since) windows.push([since + 1, true]);
    return windows
      .filter(([y]) => y >= start && end - y >= 9)
      .map(([y, current]) => {
        const years = end - y + 1,
          hits = count(row, y, end);
        return {
          start: y,
          end,
          years,
          hits,
          current,
          expected: (50 * hits) / years,
        };
      });
  }
  let horizon = 50;
  // Do not infer changes from repeated imputed country-years or across replacements.
  function trend(key, span = 50, until = 2023) {
    const history = (window.Trajectories[key] || []).filter(
      (r) => r[0] <= until,
    );
    const last = history.at(-1);
    if (!last) return null;
    const points = history.filter(
      (r) => r[1] === last[1] && r[0] >= last[0] - span,
    );
    const first = points[0],
      elapsed = last[0] - first[0];
    const yes = (row) => row[3].split("1").length - 1;
    const clear = (row) => row[3].replaceAll("-", "").length;
    const replaced = window.Constitutions[key].events.some(
      ([year, type]) =>
        year > last[0] &&
        (until === 2023 || year <= until) &&
        ["new", "interim"].includes(type),
    );
    const valid =
      !replaced && elapsed >= 10 && last[0] >= until - 35 && points.length >= 2;
    const social = valid && clear(first) >= 4 && clear(last) >= 4;
    const past = yes(first),
      base = yes(last);
    const project = (t) => ({
      rights: social
        ? Math.max(0, Math.min(6, base + (t * (base - past)) / elapsed))
        : null,
      words: valid
        ? Math.round(last[2] * Math.pow(last[2] / first[2], t / elapsed))
        : null,
    });
    return {
      points,
      first,
      last,
      past,
      base,
      valid,
      social,
      project,
      replaced,
    };
  }
  function chart(key, T) {
    const data = trend(key, horizon);
    const toggles = `<div class="history-window"><span>${T("Look back", "Histórico")}</span>${[20, 50].map((n) => `<button data-window="${n}" aria-pressed="${n === horizon}">${n} ${T("years", "anos")}</button>`).join("")}</div>`;
    const empty = T(
      "Too little evidence for a direction. We need two coded texts at least ten years apart under the same constitution.",
      "Dados insuficientes para indicar uma direção. São necessários dois textos codificados da mesma constituição com pelo menos dez anos de intervalo.",
    );
    if (!data) return `<p>${empty}</p>`;
    const { points, first, last, past, base, project } = data;
    const f = (n, d = 0) => Compare.value(n, T, d);
    const stats = `<p>${T(`Between ${first[0]} and ${last[0]}, the number of social topics marked yes went from ${past} to ${base} out of six. The coded texts went from ${f(first[2])} to ${f(last[2])} words.`, `Entre ${first[0]} e ${last[0]}, o número de temas sociais marcados como presentes passou de ${past} para ${base} de seis. Os textos codificados passaram de ${f(first[2])} para ${f(last[2])} palavras.`)}</p>`;
    if (data.replaced)
      return `<p>${T("A later constitution superseded the last coded text. No trend is shown.", "Uma constituição posterior substituiu o último texto codificado. Não há projeção.")}</p>`;
    if (!data.valid)
      return (
        toggles +
        `<p>${empty} ${T("Last coded text", "Último texto codificado")} · ${last[0]}</p>`
      );
    function line(field, title) {
      const social = field === "rights",
        from = social ? base : last[2],
        end = project(50)[field];
      if (end == null)
        return `<h3>${title}</h3><p>${T("Too few clear social answers.", "Poucas respostas sociais claras.")}</p>`;
      const fmt = (v) =>
        social ? f(v, Number.isInteger(v) ? 0 : 1) + " / 6" : f(v);
      const high = social ? 6 : 1.04 * Math.max(from, end);
      const x = (i) => 4 + 1.84 * i,
        y = (v) => 93 - (84 * v) / high;
      const path = Array.from(
        { length: 51 },
        (_, i) => `${x(i)},${y(project(i)[field])}`,
      ).join(" ");
      const direction =
        end === from
          ? T("Unchanged", "Estável")
          : social
            ? end > from
              ? T("Broader coverage", "Maior cobertura")
              : T("Narrower coverage", "Menor cobertura")
            : end > from
              ? T("Longer text", "Texto mais longo")
              : T("Shorter text", "Texto mais curto");
      return `<div class="future-line ${field}"><h3>${title}</h3>
      <div class="forecast-values"><span>${fmt(from)}</span><strong>${direction}</strong><span>${fmt(end)}</span></div>
      <div class="curve"><svg role="img" aria-label="${title} · 2026 ${fmt(from)} → 2076 ${fmt(end)}" viewBox="0 0 100 100" preserveAspectRatio="none">
      ${[0, 10, 20, 30, 40, 50].map((i) => `<path d="M${x(i)} 0V100" stroke="var(--hair)" vector-effect="non-scaling-stroke"/>`).join("")}
      <path d="M4 ${y(from)}H96" stroke="var(--muted)" stroke-dasharray="5 5" stroke-width="1.6" vector-effect="non-scaling-stroke"/>
      <polyline fill="none" stroke="currentColor" stroke-width="3" vector-effect="non-scaling-stroke" points="${path}"/></svg>
      ${[0, 10, 20, 30, 40, 50].map((i) => `<i style="left:${x(i)}%;top:${y(project(i)[field])}%"></i><span style="left:${x(i)}%">${2026 + i}</span>`).join("")}</div></div>`;
    }
    const unclear = last[3].split("-").length - 1;
    const precise = points
      .filter((p, i) => !i || p[2] !== points[i - 1][2])
      .at(-1)[0];
    return (
      toggles +
      stats +
      `<p class="method">${T(`2026 carries forward the ${last[0]} record. Unclear social answers · ${unclear} of 6. The last distinct word count is from ${precise}.`, `Em 2026 usamos o registro de ${last[0]}. Respostas sociais incertas no total de seis · ${unclear}. A última contagem diferente é de ${precise}.`)}</p>
    ${line("rights", T("Social protections", "Proteções sociais"))}
    ${line("words", T("Constitution length in words", "Extensão em palavras"))}
    <p class="method">${T("Solid lines continue the historical pace. The dashed line holds the last observation constant. The lines overlap when the pace is zero. A shorter text may still be complex.", "As linhas contínuas mantêm o ritmo histórico. A linha tracejada mantém a última observação. Elas coincidem quando o ritmo é zero. Um texto mais curto ainda pode ser complexo.")}</p>
    <details class="trend-evidence"><summary>${T("Inspect history and assumptions", "Ver histórico e hipóteses")}</summary>
    <p>${T("We count positive CCP answers on health, housing, social security, living standards, free education and children. Unclear answers add nothing. A coding change can look like a legal change. The trend extends the annual change in the count from the first to last text, with limits of zero and six. Fractions represent the pace, not partial rights.", "Contamos respostas positivas do CCP sobre saúde, moradia, seguridade, padrão de vida, ensino gratuito e infância. Respostas incertas não somam. Mudanças na codificação podem parecer mudanças jurídicas. Projetamos a variação anual da contagem entre o primeiro e o último texto, limitada a zero e seis. As frações representam o ritmo.")}</p>
    <p>${T("Word count grows at the compound annual rate between the endpoints. Translation and repeated length estimates can distort it. Both series use original CCP records. New constitutions could break either trend.", "A extensão cresce à taxa anual composta entre os extremos. Traduções e estimativas repetidas podem distorcê-la. As duas séries usam os registros originais do CCP. Novas constituições podem romper as tendências.")} <a href="https://comparativeconstitutionsproject.org/download-data/">CCP v5 ↗</a></p>
    <table><thead><tr><th>${T("Year", "Ano")}</th><th>${T("Yes", "Sim")}</th><th>${T("Unclear", "Incertas")}</th><th>${T("Words", "Palavras")}</th><th>CCP</th></tr></thead><tbody>${points.map(([year, , words, s, id]) => `<tr><td>${year}</td><td>${s.split("1").length - 1}</td><td>${s.split("-").length - 1}</td><td>${f(words)}</td><td>${id}</td></tr>`).join("")}</tbody></table></details>`
    );
  }
  function view(T) {
    const key = country(),
      row = window.Constitutions[key],
      lines = estimates(row),
      check = test(row);
    const tests = Object.entries(window.Constitutions)
      .filter(([, d]) => !d.historical)
      .map(([, d]) => test(d))
      .filter(Boolean);
    const mean = (k) =>
      Compare.value(tests.reduce((a, d) => a + d[k], 0) / tests.length, T, 1);
    return `<div class="law reading scenarios"><h1>${T("The next 50 years", "Os próximos 50 anos")}</h1>
   <p class="intro">${T("From 2026 to 2076, what would happen to social protections and the length of the constitution if past trends continued?", "De 2026 a 2076, como mudariam as proteções sociais e a extensão da constituição se as tendências históricas continuassem?")}</p>
   ${Compare.picker("scenario-country", T("Country", "País"), key, T)}
   <section><h2>${Compare.name(key, T)}</h2><div class="forecast">${chart(key, T)}</div></section>
   <section><h2>${T("How often might it change?", "Com que frequência poderia mudar?")}</h2>
   ${
     lines.length
       ? `<p>${T("Each row estimates years with amendments from 2027 to 2076 at a different historical rate. A year with several amendments still counts once.", "Cada linha estima anos com emendas de 2027 a 2076 usando um ritmo histórico diferente. Um ano com várias emendas conta apenas uma vez.")}</p>
   ${lines.map((d) => `<div class="projection"><div>${d.start}–${d.end}${d.current ? T(" · Since adoption", " · Desde a adoção") : ""}<small>${d.hits} / ${d.years} ${T("years observed", "anos observados")}</small></div><div class="scenario-bar"><i style="width:${d.expected * 2}%"></i></div><strong>${Compare.value(d.expected, T, 1)} / 50</strong></div>`).join("")}`
       : `<p>${T("Insufficient recent coverage for this scenario.", "Não há cobertura recente suficiente para este cenário.")}</p>`
   }
   <p class="method">${T("We count years marked “amendment” in the most recent uninterrupted CCP series. We require ten years ending in 2019 or later. Fixed windows may cross constitutional replacements. The adoption window starts after the latest new or interim constitution in the series.", "Contamos anos com código “amendment” na série contínua mais recente do CCP. Exigimos dez anos com término em 2019 ou depois. Janelas fixas podem atravessar substituições. A janela desde a adoção começa após a última constituição nova ou provisória da série.")} <a href="/constitution/${key}">${T("See history", "Ver história")} →</a></p></section>
   <section><h2>${T("How well did amendment frequency predict the past?", "A frequência das emendas previu bem o passado?")}</h2>
   <p>${T("Use 1945–1969 to estimate the next 50 years, then compare with 1970–2019.", "Usamos 1945–1969 para estimar os 50 anos seguintes e comparamos com 1970–2019.")}</p>
   <p><b>${Compare.name(key, T)}</b> · ${check ? T(`${check.forecast} estimated amendment years and ${check.actual} observed.`, `${check.forecast} anos com emendas estimados e ${check.actual} observados.`) : T("Incomplete coverage for this test.", "Cobertura incompleta para o teste.")}</p>
   <p>${T(`Across ${tests.length} contemporary series with continuous coverage, the mean absolute error was ${mean("error")} years. Assuming no amendments gave an error of ${mean("actual")} years.`, `Nas ${tests.length} séries contemporâneas com cobertura contínua, o erro absoluto médio foi de ${mean("error")} anos. A hipótese de nenhuma emenda teve erro de ${mean("actual")} anos.`)}</p>
   <p class="method">${T("These scenarios extrapolate frequency only. Changes of regime, missing events and differences in coding limit their usefulness. They cannot forecast rights, tax rates or HDI.", "Os cenários extrapolam apenas a frequência. Mudanças de regime, eventos ausentes e diferenças de codificação limitam sua utilidade. Não permitem prever direitos, tributos ou IDH.")} <a href="https://comparativeconstitutionsproject.org/download-data/">CCP v6 ↗</a></p></section></div>`;
  }
  function bind(T, links) {
    const panel = document.querySelector(".forecast");
    panel.onclick = (e) => {
      const button = e.target.closest("[data-window]");
      if (!button) return;
      horizon = Number(button.dataset.window);
      panel.innerHTML = chart(country(), T);
      links();
      panel
        .querySelector(`[data-window="${horizon}"]`)
        ?.focus({ preventScroll: true });
    };
    Compare.bindPicker("scenario-country", T, (k) => {
      chosen = k;
      if (location.protocol !== "file:") {
        const url = new URL(location.href);
        url.searchParams.set("country", k);
        history.replaceState(null, "", url);
      }
      document.querySelector("main").innerHTML = view(T);
      links();
      bind(T, links);
    });
  }
  return { view, bind, estimates, test, trend };
})();
