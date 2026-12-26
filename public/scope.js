"use strict";
// Experimental reading of named constitutional instruments. Never rewrite a CCP code.
const Scope = (() => {
  const { sources, years, axes } = window.Characteristics;
  const fields = Object.values(axes).flat();
  const texts = {
    FR: [
      "https://qpc360.conseil-constitutionnel.fr/bloc-constitutionnalite",
      {
        healthr: "1946 ¶11",
        socsec: "1946 ¶11",
        edfree: "1946 ¶13",
        childpro: "1946 ¶¶11, 13",
        strike: "1946 ¶7",
        jointrde: "1946 ¶6",
        leisure: "1946 ¶11",
        opinion: "1789 art. 10",
        freerel: "1789 art. 10",
        express: "1789 art. 11",
        proprght: "1789 arts. 2, 17",
        expost: "1789 art. 8",
      },
    ],
    UDHR: [
      "https://www.un.org/en/about-us/universal-declaration-of-human-rights",
      {
        healthr: 25,
        shelter: 25,
        socsec: 22,
        standliv: 25,
        edfree: 26,
        childpro: 25,
        express: 19,
        assem: 20,
        assoc: 20,
        privacy: 12,
        opinion: 19,
        freerel: 18,
        freemove: 13,
        jointrde: 23,
        leisure: 24,
        remuner: 23,
        proprght: 17,
        occupate: 23,
        fairtri: 10,
        pubtri: 10,
        expost: 11,
        freeelec: 21,
      },
    ],
    ICESCR: [
      "https://www.ohchr.org/sites/default/files/cescr.pdf",
      {
        healthr: 12,
        shelter: 11,
        socsec: 9,
        standliv: 11,
        edfree: 13,
        strike: 8,
        jointrde: 8,
        safework: 7,
        leisure: 7,
        remuner: 7,
      },
    ],
    ICCPR: [
      "https://www.ohchr.org/sites/default/files/ccpr.pdf",
      {
        childpro: 24,
        express: 19,
        assem: 21,
        assoc: 22,
        privacy: 17,
        opinion: 19,
        freerel: 18,
        freemove: 12,
        jointrde: 22,
        fairtri: 14,
        pubtri: 14,
        couns: 14,
        doubjep: 14,
        expost: 15,
        freeelec: 25,
      },
    ],
    ACHPR: [
      "https://achpr.au.int/en/charter/african-charter-human-and-peoples-rights/",
      {
        healthr: 16,
        express: 9,
        assem: 11,
        assoc: 10,
        opinion: 9,
        freerel: 8,
        freemove: 12,
        remuner: 15,
        proprght: 14,
        couns: 7,
        expost: 7,
      },
    ],
    ECHR: [
      "https://www.echr.coe.int/documents/d/echr/convention_eng",
      {
        express: 10,
        assem: 11,
        assoc: 11,
        privacy: 8,
        opinion: 10,
        freerel: 9,
        jointrde: 11,
        fairtri: 6,
        pubtri: 6,
        couns: 6,
        expost: 7,
      },
    ],
    CZ: [
      "https://psp.cz/docs/laws/listina.html",
      { infoacc: 17, childpro: 32, edfree: 33 },
    ],
  };
  // Only instruments with a named textual basis. General treaty clauses need a separate ratification review.
  const mappings = {
    france: ["FR"],
    andorra: ["UDHR"],
    argentina: ["UDHR", "ICESCR", "ICCPR"],
    benin: ["ACHPR"],
    "bosnia-herzegovina": ["ECHR"],
    czechia: ["CZ"],
    djibouti: ["ACHPR"],
    kosovo: ["UDHR", "ICCPR", "ECHR"],
    nicaragua: ["UDHR", "ICESCR", "ICCPR"],
    togo: ["UDHR"],
  };
  const labels = (T) => ({
    original: T("Original CCP", "CCP original"),
    expanded: T("Include verified texts", "Incluir textos verificados"),
    exclude: T("Exclude preamble-only evidence", "Excluir só o preâmbulo"),
  });
  const modeFor = (scope) =>
    scope === "original" || scope === "exclude" ? scope : "expanded";
  const read = (q) => modeFor(q.get("scope"));
  const sole = (ref) => /^preamble(?:[. ]+[a-z0-9]+)*$/i.test(ref || "");
  function record(key, year, scope) {
    const raw = years[year]?.[key];
    scope = modeFor(scope);
    if (!raw || scope === "original") return raw;
    const edits = {};
    if (scope === "exclude") {
      for (const [field, ref] of Object.entries(raw.refs))
        if (sole(ref) && raw.answers[fields.indexOf(field)] < 90)
          edits[field] = { val: null, ref };
    } else {
      for (const code of mappings[key] || []) {
        const [url, items] = texts[code];
        for (const [field, art] of Object.entries(items)) {
          if (edits[field] || raw.answers[fields.indexOf(field)] === 1)
            continue;
          edits[field] = {
            val: 1,
            ref: code === "FR" ? art : code + " art. " + art,
            url,
          };
        }
      }
    }
    return Object.keys(edits).length ? { ...raw, edits } : raw;
  }
  function evidence(item, T) {
    const change = item.edit;
    if (!change) return "";
    return change.url
      ? `<a href="${change.url}">${change.ref} ↗</a>`
      : T("Preamble only · excluded", "Só preâmbulo · excluído");
  }
  function control(state, T) {
    const mode = modeFor(state.scope);
    return `<div class="scope-tools">
      ${Compare.picker("scope", T("Constitutional sources", "Fontes constitucionais"), mode, T, labels(T))}
      <p>${
        mode === "expanded"
          ? T(
              "Adds documented guarantees from selected constitutional texts in ten countries. Partial review.",
              "Inclui garantias documentadas de textos constitucionais em dez países. Revisão parcial.",
            )
          : mode === "exclude"
            ? T(
                "Treats answers cited only to a preamble as unknown. Other citations stay in place.",
                "Trata como incertas as respostas citadas só no preâmbulo. Mantém as outras referências.",
              )
            : T(
                "Includes preambles where CCP already cites them. Some other constitutional texts are missing.",
                "Inclui os preâmbulos já citados pelo CCP. Alguns textos constitucionais estão ausentes.",
              )
      } <a href="/constitution/method#sources">${T("Review by country", "Revisão por país")} →</a></p></div>`;
  }
  function attach(state, T, change) {
    Compare.bindPicker(
      "scope",
      T,
      (v) => {
        state.scope = v;
        change();
      },
      labels(T),
    );
  }
  const descriptions = (T) => ({
    part: T("Preamble included by text", "Preâmbulo incluído no texto"),
    excluded: T(
      "Preamble expressly excluded",
      "Preâmbulo expressamente excluído",
    ),
    amend: T("Special amendment provision", "Regra de emenda específica"),
    instrument: T(
      "Named guarantees reviewed",
      "Garantias indicadas e revisadas",
    ),
    other: T(
      "Additional constitutional text",
      "Texto constitucional adicional",
    ),
    treaty: T(
      "Treaty conditions to verify",
      "Condições de tratados a verificar",
    ),
    interpret: T("Interpretive reference", "Referência interpretativa"),
    mention: T("Reference to check", "Referência a verificar"),
    unresolved: T("Legal effect unverified", "Efeito jurídico a verificar"),
  });
  function link(key) {
    const [edition, , ref] = sources[key];
    return edition === "-"
      ? "—"
      : `<a href="https://www.constituteproject.org/constitution/${edition}?lang=en">${edition.slice(-4)}${ref === "-" ? "" : " · " + ref} ↗</a>`;
  }
  function review(T) {
    const desc = descriptions(T);
    const rows = Object.keys(sources).sort((a, b) =>
      Compare.name(a, T).localeCompare(Compare.name(b, T), T("en", "pt")),
    );
    const items = rows.map((k) => {
      const r = years[2023][k],
        tags = mappings[k] || [];
      const pre =
        r?.preamble === 1
          ? T("Yes", "Sim")
          : r?.preamble === 2
            ? T("No", "Não")
            : "—";
      return `<tr><td><a href="/constitution/compare?a=${k}&b=${k === "brazil" ? "united-states" : "brazil"}&scope=expanded">${Compare.name(k, T)}</a></td><td>${pre}</td><td>${r?.documents || "—"}</td><td>${desc[sources[k][1]]}${tags.map((code) => ` <a href="${texts[code][0]}">${code} ↗</a>`).join("")}</td><td>${link(k)}</td></tr>`;
    });
    return `<section id="sources"><h2>${T("Constitutional sources by country", "Fontes constitucionais por país")}</h2>
      <p>${T("A preamble can carry rights, incorporate earlier documents or guide interpretation. France’s 1958 Preamble refers to the 1789 Declaration and the 1946 Preamble. Cameroon already has preamble citations in CCP.", "O preâmbulo pode garantir direitos, incorporar documentos anteriores ou orientar a interpretação. Na França, o de 1958 remete à Declaração de 1789 e ao Preâmbulo de 1946. O CCP já cita o preâmbulo de Camarões.")}</p>
      <p>${T("The first two columns after each country describe the 2023 CCP snapshot. A dash means missing data. The last column links to the edition checked and a relevant provision where identified. Editions vary and can differ from the snapshot.", "As duas colunas após cada país descrevem o recorte de 2023 do CCP. Traços indicam dados ausentes. A última coluna aponta a edição consultada e o dispositivo identificado. As edições podem diferir do recorte.")}</p>
      <p>${T("By default, Babel includes verified texts and counts each guarantee once per topic. It keeps existing answers and cannot fill a missing country record. It is an exploratory comparison with uneven review coverage. Treaty references alone do not add rights. The exclusion test removes only answers whose sole recorded source is the preamble.", "Por padrão, o Babel inclui textos verificados e conta cada garantia uma vez por tema. Mantém as respostas existentes e não preenche registros nacionais ausentes. A comparação é exploratória e a cobertura varia. A mera menção a um tratado não acrescenta direitos. A exclusão retira apenas respostas cuja única fonte registrada é o preâmbulo.")}</p>
      <div class="scope-table" tabindex="0"><table><thead><tr><th>${T("Country", "País")}</th><th>${T("Preamble", "Preâmbulo")}</th><th>${T("Texts", "Textos")}</th><th>${T("Review", "Revisão")}</th><th>${T("Edition", "Edição")}</th></tr></thead><tbody>${items.join("")}</tbody></table></div></section>`;
  }
  return { read, record, control, attach, review, evidence, link, sole };
})();
