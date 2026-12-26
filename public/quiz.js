"use strict";
const Quiz = (() => {
  const eligible = Object.entries(window.Characteristics.years[2023])
    .filter(([k, row]) => row && window.Indicators[k]?.flag)
    .map(([k]) => k);
  const records = Object.fromEntries(
    eligible.map((k) => [k, Scope.record(k, 2023)]),
  );
  const questions = Object.keys(window.Characteristics.axes)
    .flatMap((axis) =>
      window.Characteristics.axes[axis].map((field, index) => {
        const yes = [],
          no = [];
        for (const k of eligible) {
          const item = Correlation.calculate(records[k], axis).items[index];
          if (item.val === 1 && (item.ref || item.edit?.url)) yes.push(k);
          if (item.val === 0) no.push(k);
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
    const edit = rec.edits?.[q.field];
    const citation = edit
      ? Scope.evidence({ edit }, T)
      : `${Correlation.esc(rec.refs[q.field])} · CCP ${rec.event}`;
    const years = options.map((k) => {
      const row = records[k];
      const origin = row.borrowed
        ? T("carried forward from ", "dados reaproveitados de ")
        : "";
      return `<span>${Compare.name(k, T)} · ${origin}${row.year}</span>`;
    });
    return `<p>${T("Which country’s record includes this provision?", "O registro de qual país inclui este dispositivo?")}</p>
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
   <div role="status">${guess ? `<h3>${guess === right ? T("Correct", "Correto") : T("The answer is", "A resposta é")} · ${Compare.name(right, T)}</h3><p>${T("Article reference", "Referência")} · ${citation} · ${q.field.toUpperCase()}</p>
   <p class="quiz-years">${years.join("")}</p>
   <a href="/constitution/correlation?country=${right}">${T("Inspect the evidence", "Ver evidências")} →</a><button class="action" data-next>${T("Next question", "Próxima pergunta")} →</button>` : ""}</div>`;
  }
  function view(T) {
    return `<div class="law quiz">${controls(T)}
   <div class="battle">${round(T, current || draw())}</div>
   <p class="method">${T("The 2023 dataset includes earlier records and verified texts. Other laws may also provide protection.", "A base de 2023 inclui registros anteriores e textos verificados. Outras leis também podem oferecer proteção.")} <a href="https://comparativeconstitutionsproject.org/download-data/">CCP v5 ↗</a> · <a href="/constitution/method#sources">${T("Verified texts", "Textos verificados")}</a></p></div>`;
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
