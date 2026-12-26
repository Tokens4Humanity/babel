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
   <p class="intro">${T("In how many years from 2027 to 2076 might a country amend its constitution if past rates held?", "Em quantos anos entre 2027 e 2076 um país poderia alterar sua constituição se os ritmos históricos se mantivessem?")}</p>
   ${Compare.picker("scenario-country", T("Country", "País"), key, T)}
   <section><h2>${Compare.name(key, T)}</h2>
   ${
     lines.length
       ? `<p>${T("Each row applies a different historical rate. A year with several amendments still counts once.", "Cada linha aplica um ritmo histórico diferente. Um ano com várias emendas conta apenas uma vez.")}</p>
   ${lines.map((d) => `<div class="projection"><div>${d.start}–${d.end}${d.current ? T(" · Since adoption", " · Desde a adoção") : ""}<small>${d.hits} / ${d.years} ${T("years observed", "anos observados")}</small></div><div class="scenario-bar"><i style="width:${d.expected * 2}%"></i></div><strong>${Compare.value(d.expected, T, 1)} / 50</strong></div>`).join("")}`
       : `<p>${T("Insufficient recent coverage for this scenario.", "Não há cobertura recente suficiente para este cenário.")}</p>`
   }
   <p class="method">${T("We count years marked “amendment” in the most recent uninterrupted CCP series. We require ten years ending in 2019 or later. Fixed windows may cross constitutional replacements. The adoption window starts after the latest new or interim constitution in the series.", "Contamos anos com código “amendment” na série contínua mais recente do CCP. Exigimos dez anos com término em 2019 ou depois. Janelas fixas podem atravessar substituições. A janela desde a adoção começa após a última constituição nova ou provisória da série.")} <a href="/constitution/${key}">${T("See history", "Ver história")} →</a></p></section>
   <section><h2>${T("How well did this work in the past?", "Como foi o desempenho no passado?")}</h2>
   <p>${T("Use 1945–1969 to estimate the next 50 years, then compare with 1970–2019.", "Usamos 1945–1969 para estimar os 50 anos seguintes e comparamos com 1970–2019.")}</p>
   <p><b>${Compare.name(key, T)}</b> · ${check ? T(`${check.forecast} estimated amendment years and ${check.actual} observed.`, `${check.forecast} anos com emendas estimados e ${check.actual} observados.`) : T("Incomplete coverage for this test.", "Cobertura incompleta para o teste.")}</p>
   <p>${T(`Across ${tests.length} contemporary series with continuous coverage, the mean absolute error was ${mean("error")} years. Assuming no amendments gave an error of ${mean("actual")} years.`, `Nas ${tests.length} séries contemporâneas com cobertura contínua, o erro absoluto médio foi de ${mean("error")} anos. A hipótese de nenhuma emenda teve erro de ${mean("actual")} anos.`)}</p>
   <p class="method">${T("These scenarios extrapolate frequency only. Changes of regime, missing events and differences in coding limit their usefulness. They cannot forecast rights, tax rates or HDI.", "Os cenários extrapolam apenas a frequência. Mudanças de regime, eventos ausentes e diferenças de codificação limitam sua utilidade. Não permitem prever direitos, tributos ou IDH.")} <a href="https://comparativeconstitutionsproject.org/download-data/">CCP v6 ↗</a></p></section></div>`;
  }
  function bind(T, links) {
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
  return { view, bind, estimates, test };
})();
