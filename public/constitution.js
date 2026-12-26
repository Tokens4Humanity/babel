"use strict";
const Constitution = (() => {
  const countries = window.Constitutions;
  const ccp = "https://comparativeconstitutionsproject.org/download-data/";
  const council =
    "https://rm.coe.int/CoERMPublicCommonSearchServices/DisplayDCTMContent?documentId=09000016807a8d25#page=13";
  const vatican =
    "https://www.vaticanstate.va/it/stato-e-governo/legislazione-e-normativa/leggi-fondamentali-dello-stato.html";
  const palestine =
    "https://www.constituteproject.org/constitution/Palestine_2005.pdf?lang=en";
  const palau =
    "https://www.palaugov.pw/wp-content/uploads/2022/04/Palau-National-Code-Title-40.pdf#page=110";
  const source = (url, label) => `<a href="${url}">${label} ↗</a>`;
  const place = (key, T) =>
    `<a href="/constitution/${key}">${T(countries[key].en, countries[key].pt)}</a>`;
  // Supplementary selections have no implied CCP coverage.
  for (const [key, en, pt, start, end] of [
    ["san-marino", "San Marino", "San Marino", 1600, 2002],
    ["palestine", "Palestine", "Palestina", 2003, 2005],
    ["vatican-city", "Vatican City", "Cidade do Vaticano", 2000, 2026],
  ])
    countries[key] = { en, pt, start, end, events: [] };

  function notes(T) {
    return {
      abkhazia: [
        [
          1994,
          T(
            "Political settlement declaration",
            "Declaração de acordo político",
          ),
          T(
            "The parties anticipated a constitution for Abkhazia in an agreement on the conflict in Georgia. This records a commitment, not enactment.",
            "As partes previram uma constituição para a Abecásia em um acordo sobre o conflito na Geórgia. O texto registra um compromisso e não comprova sua promulgação.",
          ),
          source(
            "https://peacemaker.un.org/en/node/9374",
            T("UN Peacemaker", "ONU"),
          ),
        ],
      ],
      "south-ossetia": [
        [
          2001,
          T(
            "Disputed constitutional referendum",
            "Referendo constitucional contestado",
          ),
          T(
            "On 8 April a referendum was held on adopting a constitution. The OSCE chair rejected its validity.",
            "Em 8 de abril houve um referendo sobre a adoção de uma constituição. A presidência da OSCE rejeitou sua validade.",
          ),
          source("https://www.osce.org/cio/53455", "OSCE"),
        ],
      ],
      brazil: [
        [
          2000,
          T("Social rights expanded", "Ampliação de direitos sociais"),
          T(
            "Amendment 26 added housing to the list of social rights in Article 6. It took effect on publication, 15 February. Whether access to housing improved is a separate empirical question.",
            "A Emenda 26 incluiu a moradia entre os direitos sociais do art. 6º. Entrou em vigor na publicação, em 15 de fevereiro. Saber se o acesso à moradia melhorou exige outros dados.",
          ),
          source(
            "https://www2.camara.leg.br/legin/fed/consti/1988/constituicao-1988-5-outubro-1988-322142-publicacaooriginal-1-pl.html",
            T("1988 text", "Texto de 1988"),
          ) +
            " · " +
            source(
              "https://www2.camara.leg.br/legin/fed/emecon/2000/emendaconstitucional-26-14-fevereiro-2000-374043-publicacaooriginal-1-pl.html",
              "EC 26/2000",
            ),
        ],
        [
          2026,
          T("Fiscal controls", "Controles fiscais"),
          T(
            "Amendment 143 introduced a mechanism to curb spending when public debt grows, among other measures. The rule alone cannot tell us how much expenditure changed.",
            "Entre outras medidas, a Emenda 143 instituiu um mecanismo de contenção de despesas diante do crescimento da dívida pública. A regra por si só não revela quanto o gasto mudou.",
          ),
          source(
            "https://www.planalto.gov.br/ccivil_03/constituicao/emendas/emc/emc143.htm",
            "EC 143/2026",
          ),
        ],
      ],
      france: [
        [
          2024,
          T(
            "Reproductive freedom protected",
            "Proteção à liberdade reprodutiva",
          ),
          T(
            "Article 34 now guarantees women the freedom to terminate a pregnancy and gives the legislature responsibility for setting the conditions.",
            "O artigo 34 passou a garantir à mulher a liberdade de interromper a gravidez. Cabe à lei definir as condições para seu exercício.",
          ),
          source(
            "https://www.legifrance.gouv.fr/jorf/article_jo/JORFARTI000049251464",
            "Loi constitutionnelle 2024-200",
          ),
        ],
      ],
      "united-states": [
        [
          1920,
          T("Voting rights expanded", "Ampliação do direito ao voto"),
          T(
            "The Nineteenth Amendment barred federal and state governments from denying or restricting a citizen’s vote on the basis of sex. The clause does not measure participation.",
            "A 19ª Emenda proibiu a União e os estados de negar ou restringir o voto de cidadãos em razão do sexo. O texto não mede a participação eleitoral.",
          ),
          source(
            "https://www.archives.gov/founding-docs/amendments-11-27",
            T("Amendment XIX", "19ª Emenda"),
          ),
        ],
      ],
      "san-marino": [
        [1600, T("Statutes", "Estatutos")],
        [
          1974,
          T(
            "Declaration of Citizens’ Rights",
            "Declaração dos Direitos dos Cidadãos",
          ),
        ],
        [
          2002,
          T(
            "Constitutional review panel established",
            "Criação do órgão de controle de constitucionalidade",
          ),
        ],
      ].map(([year, label]) => [
        year,
        label,
        "",
        source(
          council,
          T("Council of Europe, ``28–30", "Conselho da Europa, ``28–30"),
        ),
      ]),
      palestine: [
        [
          2003,
          T("Amended Basic Law", "Lei Básica alterada"),
          T(
            "Article 45 gives the president power to appoint the prime minister.",
            "O artigo 45 atribui ao presidente a nomeação do primeiro-ministro.",
          ),
          source(palestine, "Art. 45"),
        ],
        [
          2005,
          T("Presidential term", "Mandato presidencial"),
          T(
            "The revised Article 36 specifies a four-year term.",
            "O artigo 36 revisto fixa o mandato em quatro anos.",
          ),
          source(palestine, "Art. 36"),
        ],
      ],
      "vatican-city": [2000, 2023, 2026].map((year) => [
        year,
        T("Fundamental Law", "Lei Fundamental"),
        "",
        source(vatican, "Stato della Città del Vaticano"),
      ]),
      "st-lucia": [
        [
          1979,
          T("Constitution takes effect", "Entrada em vigor da Constituição"),
          T(
            "The 1978 Order came into force on 22 February 1979.",
            "O ato de 1978 entrou em vigor em 22 de fevereiro de 1979.",
          ),
          source(
            "https://www.govt.lc/media.govt.lc/www/resources/legislation/constitutionofsaintlucia.pdf#page=175",
            "Saint Lucia Constitution Order",
          ),
        ],
      ],
      palau: [
        [1980, T("Ratification", "Ratificação")],
        [1981, T("Entry into force", "Entrada em vigor")],
        [1993, T("Amendment by referendum", "Emenda por referendo")],
        [2008, T("Amendments by referendum", "Emendas por referendo")],
      ].map(([year, label]) => [
        year,
        label,
        "",
        source(palau, "40 PNCA ` 803"),
      ]),
    };
  }
  function origins(T) {
    const archive = (url, label) =>
      `<a href="${url}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;
    const records = [
      [
        T("4th century BCE", "Século IV a.C."),
        T("Carthage", "Cartago"),
        T(
          "Aristotle describes how kings, elders and the people shared decisions. His account is evidence of a constitutional order. It does not date a founding document.",
          "Aristóteles descreve como reis, anciãos e o povo dividiam decisões. Seu relato é evidência de uma ordem constitucional, mas não permite datar um documento fundador.",
        ),
        source(
          "https://classics.mit.edu/Aristotle/politics.2.two.html",
          T("Politics, II.11", "Política, II.11"),
        ),
      ],
      [
        "1600",
        place("san-marino", T),
        T(
          "San Marino’s statutes remain part of a constitutional framework that also includes the 1974 Declaration of Rights. Dating the statutes alone leaves out later layers of law.",
          "Os estatutos de San Marino fazem parte de uma ordem constitucional que também inclui a Declaração de Direitos de 1974. A data dos estatutos não abrange as normas posteriores.",
        ),
        source(council, T("Council of Europe", "Conselho da Europa")),
      ],
      [
        "1653",
        T("The Protectorate", "O Protetorado"),
        T(
          "The Instrument of Government divided power between a Lord Protector, a council and Parliament. A written plan for government can be short-lived. A new settlement followed in 1657.",
          "O Instrument of Government dividiu o poder entre o lorde protetor, um conselho e o Parlamento. Um plano de governo escrito pode durar pouco. Em 1657 veio um novo arranjo.",
        ),
        source(
          "https://www.parliament.uk/about/living-heritage/evolutionofparliament/parliamentaryauthority/civilwar/overview/protectorate-parliaments/",
          T("UK Parliament", "Parlamento britânico"),
        ),
      ],
      [
        "1787–1789",
        place("united-states", T),
        T(
          "Delegates signed in 1787. The ninth state ratified in 1788. Congress first convened under the new Constitution on 4 March 1789. All three dates describe the same text at different stages.",
          "Os delegados assinaram em 1787. O nono estado ratificou em 1788. O Congresso reuniu-se pela primeira vez sob a nova Constituição em 4 de março de 1789. As três datas descrevem etapas distintas do mesmo texto.",
        ),
        source(
          "https://www.archives.gov/milestone-documents/constitution",
          "National Archives",
        ) +
          " · " +
          source(
            "https://www.senate.gov/about/chronology/1789-1819/march-4.htm",
            "U.S. Senate",
          ),
      ],
    ];
    const photo = (file, width, height, alt) =>
      `<a class="folio" aria-haspopup="dialog" target="_blank" rel="noopener" href="/assets/origins/${file}.jpg"><img src="/assets/origins/${file}.jpg" width="${width}" height="${height}" alt="${alt}"></a>`;
    const plates = [
      "",
      `<figure class="title-leaf">${photo("san-marino", 285, 403, T("Printed title page with San Marino’s coat of arms", "Página de rosto impressa com o brasão de San Marino"))}
      <figcaption>${T("Title page of the statutes, 1600.", "Página de rosto dos estatutos, 1600.")} ${archive("https://commons.wikimedia.org/wiki/File:San_Marino_constitution_1600.jpg", "Wikimedia Commons")}</figcaption></figure>`,
      "",
      `<figure><div class="parchments">${photo("us1", 630, 762, T("We the People and the first article", "We the People e o primeiro artigo"))}${photo("us4", 630, 764, T("Final articles and delegates’ signatures", "Artigos finais e assinaturas dos delegados"))}</div><figcaption>${T("The opening and signed pages, 1787.", "Primeira página e página de assinaturas, 1787.")} ${archive("https://www.archives.gov/founding-docs/downloads", "U.S. National Archives")}</figcaption></figure>`,
    ];
    return `<div class="origins"><h1>${T("What was the first constitution?", "Qual foi a primeira constituição?")}</h1>
    <p class="intro">${T("The answer depends on what we count. Rules for sharing power, a written charter and a constitution still in force each have a different history.", "A resposta depende do critério. As regras de divisão do poder, uma carta escrita e uma constituição ainda em vigor têm histórias diferentes.")}</p>
    <figure>${photo("athens", 1132, 557, T("Greek handwriting on a surviving papyrus of the Constitution of the Athenians", "Manuscrito grego em papiro da Constituição dos Atenienses"))}
    <figcaption>${T("Constitution of the Athenians. This copy from around 100 CE describes the government of ancient Athens. The political system it describes is older.", "Constituição dos Atenienses. Esta cópia de cerca de 100 d.C. descreve o governo da antiga Atenas. A data do papiro indica quando o texto foi copiado. O sistema político é anterior.")} ${archive("https://commons.wikimedia.org/wiki/File:BL_Papyrus_131-10v_Constitution_of_Athens.jpg", "British Library · Papyrus 131, 10v")}</figcaption></figure>
    <div class="events">${records.map((record, i) => eventHTML(record, plates[i])).join("")}</div></div>`;
  }
  function eventHTML([year, label, text, link], plate = "") {
    return `<article><div>${year}</div><div><h2>${label}</h2>${text ? `<p>${text}</p>` : ""}${link ? `<div class="citation">${link}</div>` : ""}${plate}</div></article>`;
  }
  function directory(T) {
    const entries = Object.entries(countries).sort(([, a], [, b]) =>
      T(a.en, a.pt).localeCompare(T(b.en, b.pt), T("en", "pt")),
    );
    const list = (historical) =>
      entries
        .filter(([, row]) => !!row.historical === historical)
        .map(
          ([key, row]) =>
            `<li data-names="${Compare.names(key)}"><a href="/constitution/${key}">${Compare.flag(key, true)}<span>${T(row.en, row.pt)}</span></a></li>`,
        )
        .join("");
    return `<h1>${T("Constitution", "Constituição")}</h1>
    <div class="country-choice"><div class="solo"><h2>${T("Explore a country", "Explorar um país")}</h2>
    <p>${T("Follow amendments, rights and changes in government.", "Explore emendas, direitos e mudanças no governo.")}</p>
    <input id="country-search" type="search" hidden aria-label="${T("Find a country", "Buscar país")}" placeholder="${T("Type a country or code", "Digite um país ou código")}">
    <div class="quick">${["brazil", "france", "united-states"].map((k) => `<a href="/constitution/${k}">${Compare.flag(k)} ${T(countries[k].en, countries[k].pt)}</a>`).join("")}</div></div>
    ${Compare.hero(T)}</div>
    <section class="country-list"><h2>${T("All countries", "Todos os países")}</h2>
    <ul>${list(false)}</ul><details id="past"><summary>${T("Historical records", "Registros históricos")}</summary><ul>${list(true)}</ul></details>
    <p id="no-country" role="status" hidden>${T("No country found.", "Nenhum país encontrado.")}</p>
    <a class="opening" href="/constitution/origins">${T("What was the first constitution?", "Qual foi a primeira constituição?")} →</a>
    <p>${source(ccp, "Comparative Constitutions Project")} · ${T("Coverage varies. Inclusion implies no position on sovereignty.", "A cobertura varia. A inclusão não implica posição sobre soberania.")}</p></section>`;
  }
  function history(key, T) {
    const row = countries[key];
    const labels = {
      new: T("New constitution", "Nova constituição"),
      amendment: T("Amendment", "Emenda"),
      interim: T("Interim constitution", "Constituição provisória"),
      suspension: T("Suspension", "Suspensão"),
      reinstated: T("Reinstatement", "Restabelecimento"),
      samendment: T(
        "Amendment (CCP code “samendment”)",
        "Emenda (código “samendment” do CCP)",
      ),
    };
    const selected = notes(T)[key] || [];
    const events = row.events;
    const coverage = row.ranges
      ?.map(([a, b]) => (a === b ? a : a + "–" + b))
      .join(", ");
    return `<h1 class="country-title">${Compare.flag(key)}${T(row.en, row.pt)}</h1>
    ${
      row.code
        ? `<p class="intro">${T("Years in the CCP series", "Anos na série do CCP")} · ${coverage}</p>
    <p class="method">${source(ccp, "Elkins, Ginsburg &amp; Melton · CCP v6")} · ${row.source} (${row.code}). ${T("One annual entry can cover several amendments. A gap does not establish that the text stayed the same.", "Um registro anual pode reunir várias emendas. Uma lacuna não significa que o texto permaneceu igual.")}</p>`
        : ""
    }
    ${!row.historical ? `<a class="opening" href="/constitution/correlation?country=${key}">${T("View on the correlation chart", "Ver no gráfico de correlação")} →</a> · <a href="${Compare.url(key, key === "united-states" ? "brazil" : "united-states")}">${T("Compare", "Comparar")}</a> · <a href="/constitution/scenarios?country=${key}">${T("50 years", "50 anos")}</a>` : ""}
    ${selected.length ? `<details class="selected-laws" ${events.length ? "" : "open"}><summary>${T("Selected records", "Registros selecionados")}</summary>${selected.map((record) => eventHTML(record)).join("")}<p class="method">${T("Practical effects require evidence beyond the legal record.", "Os efeitos na prática exigem evidências além dos textos legais.")}</p></details>` : ""}
    ${
      row.code
        ? `<section class="annual"><div class="order"><h2>${T("What changed", "O que mudou")}</h2>
    ${events.length > 1 ? `<button hidden id="event-order" value="new"></button>` : ""}</div>
    ${
      events.length
        ? Tracker.timeline(key, labels, T)
        : `<p>${T("No events coded in this source. Further research is needed.", "A fonte não registra eventos. É preciso pesquisar outras fontes.")}</p>`
    }</section>`
        : ""
    }`;
  }
  function view(path, T) {
    const key = path.split("/")[2];
    if (key === "compare") return Compare.view(T);
    if (key === "scenarios") return Scenarios.view(T);
    if (key === "quiz") return Quiz.view(T);
    if (key === "correlation") return Correlation.view(T);
    if (key === "method") return Correlation.method(T);
    const detail = key === "origins" || Object.hasOwn(countries, key);
    return `<div class="law ${detail ? "reading" : ""}">${detail ? `<a class="back" href="/constitution">← ${T("Constitution", "Constituição")}</a>` : ""}${key === "origins" ? origins(T) : detail ? history(key, T) : directory(T)}</div>`;
  }
  function bind(T, links) {
    if (document.querySelector(".correlations"))
      return Correlation.bind(T, links);
    if (document.querySelector(".match-view"))
      return Compare.bind(T, links, true);
    if (document.querySelector(".scenarios")) return Scenarios.bind(T, links);
    if (document.querySelector(".quiz")) return Quiz.bind(T, links);
    if (document.querySelector(".annual")) Tracker.bind();
    const input = document.getElementById("country-search");
    if (input) {
      Compare.bind(T, links, false);
      input.hidden = false;
      const normalize = (s) =>
        s
          .normalize("NFD")
          .replace(/\p{M}/gu, "")
          .toLowerCase()
          .replace(/[^a-z0-9]/g, "");
      const items = Array.from(
        document.querySelectorAll(".country-list li"),
        (el) => [el, el.dataset.names.split("|").map(normalize)],
      );
      const past = document.getElementById("past");
      input.onkeydown = (e) => {
        if (e.key === "Enter") {
          const exact = items.find(([, names]) =>
            names.includes(normalize(input.value)),
          );
          (
            exact?.[0].querySelector("a") ||
            document.querySelector(".country-list li:not([hidden]) a")
          )?.click();
        }
      };
      input.oninput = () => {
        const q = normalize(input.value);
        for (const [el, names] of items)
          el.hidden = !names.some((name) => name.includes(q));
        document.querySelector(".country-list h2").textContent = q
          ? T("Search results", "Resultados")
          : T("All countries", "Todos os países");
        past.hidden = !past.querySelector("li:not([hidden])");
        past.open = !!q && !past.hidden;
        document.getElementById("no-country").hidden = items.some(
          ([el]) => !el.hidden,
        );
      };
    }
    const order = document.getElementById("event-order");
    if (order) {
      order.hidden = false;
      const list = document.querySelector(".annual ol");
      const items = [...list.children];
      order.onchange = () => {
        const newest = order.value === "new";
        order.textContent = newest
          ? T("Newest first ↓", "Mais recentes ↓")
          : T("Oldest first ↑", "Mais antigos ↑");
        list.replaceChildren(
          ...(newest
            ? [...items].sort(
                (a, b) =>
                  Number(b.querySelector("time").textContent) -
                  Number(a.querySelector("time").textContent),
              )
            : items),
        );
      };
      order.onclick = () => {
        order.value = order.value === "new" ? "old" : "new";
        order.onchange();
      };
      order.onchange();
    }
  }
  return { view, bind };
})();
