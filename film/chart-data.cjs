// Capture Babel's own chart model and the portraits displayed by its directory.
const { chromium } = require("playwright");
const fs = require("node:fs");
const out = "raw/organization";
fs.mkdirSync(out, { recursive: true });
(async () => {
  const b = await chromium.launch({ channel: "chrome" });
  try {
    const p = await b.newPage({ viewport: { width: 1600, height: 1000 } });
    await p.goto(
      (process.env.BABEL_URL || "https://babel.tokens4humanity.com/") +
        "church?lang=en",
      { waitUntil: "domcontentloaded" },
    );
    await p.waitForSelector(".org-pope");
    const data = await p.evaluate(() => {
      const m = Organization.build();
      return {
        people: Object.fromEntries(
          [...m.people].map(([key, p]) => [
            key,
            {
              key,
              name: p.name,
              role: p.role,
              img: p.card?.image || db["church-photos"][p.pic]?.image,
            },
          ]),
        ),
        groups: Object.fromEntries(
          [...m.groups].map(([id, g]) => [
            id,
            {
              id,
              name: g.name,
              parent: g.parent?.id,
              children: g.children.map((c) => c.id),
              people: g.people.map((p) => p.key),
              color: g.color,
              city: g.parish?.city,
            },
          ]),
        ),
      };
    });
    fs.writeFileSync(out + "/tree.json", JSON.stringify(data));
    for (const id of data.groups.world.children)
      console.log(id, data.groups[id].name, data.groups[id].children.length);
    const photos = Object.values(data.people).filter((x) => x.img);
    const picks = new Set([
      "bprevost",
      "bhartma",
      "bbarmar",
      "bkonzen",
      "bshles",
      "btranj",
      ...data.groups["local-ihm"].people,
      ...data.groups["local-mogi"].people,
      ...Array.from(
        { length: 26 },
        (_, i) => data.groups["office" + i]?.people[0],
      ),
    ]);
    const chosen = photos.filter((x) => picks.has(x.key));
    console.log("Selected portraits", chosen.length);
    await p.evaluate((list) => {
      document.body.innerHTML =
        '<div style="width:1550px;display:grid;grid-template-columns:repeat(10,150px)" id="portraits"></div>';
      for (const { img, key } of list) {
        const x = new Image();
        x.src = img;
        x.referrerPolicy = "no-referrer";
        x.id = key;
        x.style =
          "width:150px;height:150px;object-fit:cover;object-position:center 25%";
        if (key === "bprevost") x.style.objectPosition = "center 0%";
        document.querySelector("#portraits").appendChild(x);
      }
    }, chosen);
    await p
      .waitForFunction(
        () => [...document.images].every((x) => x.complete),
        null,
        { timeout: 13000 },
      )
      .catch(() => {});
    for (const person of chosen) {
      const el = p.locator('[id="' + person.key + '"]');
      if (await el.evaluate((x) => x.naturalWidth > 0))
        await el.screenshot({ path: out + "/" + person.key + ".png" });
    }
  } finally {
    await b.close();
  }
})();
