"use strict";
const Quiz = (() => {
  const records = window.Characteristics.years[2023];
  const eligible = Object.keys(records).filter(
    (k) => records[k] && !records[k].borrowed && window.Indicators[k]?.flag,
  );
  // Avoid false distractors where a reviewed instrument explicitly guarantees the right.
  const expanded = Object.fromEntries(
    eligible.map((k) => [k, Scope.record(k, 2023, "expanded")]),
  );
  const questions = Object.keys(window.Characteristics.axes)
    .flatMap((axis) =>
      window.Characteristics.axes[axis].map((field, index) => {
        const yes = [],
          no = [];
        for (const k of eligible) {
          const item = Correlation.calculate(records[k], axis).items[index];
          if (item.val === 1 && item.ref) yes.push(k);
          if (item.val === 0 && !expanded[k].edits?.[field]) no.push(k);
        }
        return { field, yes, no };
      }),
    )
    .filter((q) => q.yes.length && q.no.length)
    .sort((a, b) => a.yes.length - b.yes.length);

  const params = new URLSearchParams(location.search);
  const initial = [params.get("a"), params.get("b")];
  let fixed =
    initial.every((k) => eligible.includes(k)) && initial[0] !== initial[1];
  const pair = fixed ? initial : ["brazil", "united-states"];
  let current;
  const seen = new Set();

  function pool() {
    if (!fixed) return questions;
    const [a, b] = pair;
    return questions.filter(
      (q) =>
        (q.yes.includes(a) && q.no.includes(b)) ||
        (q.yes.includes(b) && q.no.includes(a)),
    );
  }
  function draw(random = false) {
    const pick = (list) =>
      list[random ? Math.floor(Math.random() * list.length) : 0];
    const available = pool();
    if (!available.length) return {};
    let remaining = available.filter((q) => !seen.has(q));
    if (!remaining.length) {
      seen.clear();
      remaining =
        available.length > 1
          ? available.filter((q) => q !== current?.q)
          : available;
    }
    const q = pick(remaining);
    if (random) seen.add(q);
    if (fixed)
      return { q, right: pair.find((k) => q.yes.includes(k)), options: pair };
    const right = pick(q.yes),
      other = pick(q.no);
    return {
      q,
      right,
      options: pick([
        [other, right],
        [right, other],
      ]),
    };
  }

  function controls(T) {
    return `<div class="quiz-heading"><h1>${T("Which constitution?", "Qual constituição?")}</h1>
      <div class="quiz-modes" role="group" aria-label="${T("Choose opponents", "Escolher adversários")}">
        <button data-mode="random" aria-pressed="${!fixed}">${T("Random pairs", "Pares aleatórios")}</button>
        <button data-mode="fixed" aria-pressed="${fixed}">${T("Choose countries", "Escolher países")}</button>
      </div></div>
      ${
        fixed
          ? `<div class="quiz-pair">
        ${Compare.picker("quiz-a", T("First country", "Primeiro país"), pair[0], T)}
        <b>vs</b>
        ${Compare.picker("quiz-b", T("Second country", "Segundo país"), pair[1], T)}
      </div>`
          : ""
      }`;
  }
  function round(T, state) {
    const { right, q, options, guess } = state;
    if (!q)
      return `<p role="status">${T("No clear differences with article references for this pair. Choose another country.", "Não há diferenças com referências claras para este par. Escolha outro país.")}</p>`;
    const rec = records[right];
    const context =
      guess && options.includes("france")
        ? `<p class="method">${T("The dataset misses some French guarantees, including health, free public education and the right to strike.", "A base omite algumas garantias francesas, como saúde, ensino público gratuito e direito de greve.")} <a href="https://qpc360.conseil-constitutionnel.fr/bloc-constitutionnalite">${T("1946 Preamble", "Preâmbulo de 1946")} ↗</a></p>`
        : "";
    return `<p>${T("Which country does the dataset cite for this provision?", "Qual país a base de dados cita para este dispositivo?")}</p>
   <h2>${Correlation.concepts(T)[q.field]}</h2><div class="answers">${options
     .map((k) => {
       const result = !guess
         ? ""
         : k === right
           ? "correct"
           : k === guess
             ? "incorrect"
             : "";
       return `<button data-guess="${k}" ${guess ? "disabled" : ""} data-result="${result}">${Compare.flag(k)}${Compare.name(k, T)}</button>`;
     })
     .join("")}</div>
   <div role="status">${guess ? `<h3>${guess === right ? T("Correct", "Correto") : T("The answer is", "A resposta é")} · ${Compare.name(right, T)}</h3><p>${T("Article reference", "Referência")} · ${Correlation.esc(rec.refs[q.field])} · ${q.field.toUpperCase()} · CCP ${rec.event}</p><a href="/constitution/correlation?country=${right}">${T("Inspect the evidence", "Ver evidências")} →</a><button class="action" data-next>${T("Next question", "Próxima pergunta")} →</button>` : ""}</div>${context}`;
  }
  function view(T) {
    return `<div class="law quiz">${controls(T)}
   <div class="battle">${round(T, current || draw())}</div>
   <p class="method">${T("2023 coding. A negative answer can miss protections in other constitutional texts or laws.", "Dados de 2023. Uma resposta negativa pode omitir proteções de outros textos constitucionais ou leis.")} <a href="https://comparativeconstitutionsproject.org/download-data/">CCP v5 ↗</a></p></div>`;
  }
  function bind(T, links) {
    const root = document.querySelector("main");
    current ??= draw(true);
    function paintRound() {
      root.querySelector(".quiz .battle").innerHTML = round(T, current);
      links();
    }
    function restart() {
      seen.clear();
      current = draw(true);
      if (location.protocol !== "file:") {
        const url = new URL(location.href);
        ["a", "b"].forEach((key, i) => {
          if (fixed) url.searchParams.set(key, pair[i]);
          else url.searchParams.delete(key);
        });
        history.replaceState(null, "", url);
      }
      root.innerHTML = view(T);
      links();
      attach();
    }
    function attach() {
      if (!fixed) return;
      ["quiz-a", "quiz-b"].forEach((id, i) => {
        Compare.bindPicker(
          id,
          T,
          (k) => {
            if (pair[i] === k) return;
            if (pair[1 - i] === k) pair[1 - i] = pair[i];
            pair[i] = k;
            restart();
          },
          null,
          (k) => !eligible.includes(k),
        );
      });
    }
    paintRound();
    attach();
    root.onclick = (e) => {
      const button = e.target.closest(".quiz button");
      if (!button || button.disabled) return;
      const { mode, guess } = button.dataset;
      if (mode) {
        if (fixed === (mode === "fixed")) return;
        fixed = mode === "fixed";
        restart();
        root
          .querySelector(`[data-mode="${mode}"]`)
          .focus({ preventScroll: true });
        return;
      }
      if (guess && !current.guess) current.guess = guess;
      else if (button.hasAttribute("data-next")) current = draw(true);
      else return;
      paintRound();
      root
        .querySelector("[data-next], .answers button:not([disabled])")
        ?.focus({ preventScroll: true });
    };
  }
  return { view, bind };
})();
