"use strict";
const Quiz = (() => {
  const records = window.Characteristics.years[2023];
  const eligible = Object.keys(records).filter(
    (k) => records[k] && !records[k].borrowed && window.Indicators[k]?.flag,
  );
  const questions = Object.keys(window.Characteristics.axes)
    .flatMap((axis) =>
      window.Characteristics.axes[axis].map((field, index) => {
        const yes = [],
          no = [];
        for (const k of eligible) {
          const item = Correlation.calculate(records[k], axis).items[index];
          if (item.val === 1 && item.ref) yes.push(k);
          if (item.val === 0) no.push(k);
        }
        return { field, yes, no };
      }),
    )
    .filter((q) => q.yes.length && q.no.length >= 2)
    .sort((a, b) => a.yes.length - b.yes.length);
  let current;
  function draw(random = false) {
    const pick = (list) =>
      list[random ? Math.floor(Math.random() * list.length) : 0];
    const q = pick(questions.filter((x) => x !== current?.q));
    const right = pick(q.yes),
      a = pick(q.no),
      b = pick(q.no.filter((k) => k !== a));
    const options = [a, b];
    options.splice(random ? Math.floor(Math.random() * 3) : 1, 0, right);
    return { right, options, q };
  }
  function view(T, state = current || draw()) {
    const { right, q, options, guess } = state;
    const rec = records[right];
    return `<div class="law quiz"><h1>${T("Which constitution?", "Qual constituição?")}</h1>
   <div class="battle"><p>${T("Which of these three texts includes this provision?", "Qual dos três textos inclui este dispositivo?")}</p>
   <h2>${Correlation.concepts(T)[q.field]}</h2><div class="answers">${options.map((k) => `<button data-guess="${k}" ${guess ? "disabled" : ""} class="${!guess ? "" : k === right ? "right" : k === guess ? "wrong" : ""}">${Compare.flag(k)}${Compare.name(k, T)}</button>`).join("")}</div>
   <div role="status">${guess ? `<h3>${guess === right ? T("Correct", "Correto") : T("The answer is", "A resposta é")} · ${Compare.name(right, T)}</h3><p>${T("Article reference", "Referência")} · ${Correlation.esc(rec.refs[q.field])} · ${q.field.toUpperCase()} · CCP ${rec.event}</p><a href="/constitution/correlation?country=${right}">${T("Inspect the evidence", "Ver evidências")} →</a><button class="action" data-next>${T("Next question", "Próxima pergunta")} →</button>` : ""}</div></div>
   <p class="method">${T("Based on 2023 coding. Only one option has a positive answer in the dataset. A constitutional omission does not rule out protection elsewhere.", "Dados de 2023. Só uma alternativa tem resposta positiva na base. A omissão no texto constitucional não exclui proteção em outras normas.")} <a href="https://comparativeconstitutionsproject.org/download-data/">CCP v5 ↗</a></p></div>`;
  }
  function bind(T, links) {
    const root = document.querySelector("main");
    current ??= draw(true);
    function paint() {
      root.innerHTML = view(T);
      links();
    }
    paint();
    root.onclick = (e) => {
      const button = e.target.closest(".quiz button");
      if (!button) return;
      if (button.dataset.guess) current.guess = button.dataset.guess;
      else current = draw(true);
      paint();
      root
        .querySelector("[data-next], .answers button:not([disabled])")
        ?.focus({ preventScroll: true });
    };
  }
  return { view, bind };
})();
