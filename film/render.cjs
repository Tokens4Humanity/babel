// Run from the repository root. See film/README.md for the shot list.
const {
  createCanvas,
  loadImage,
  GlobalFonts,
  Path2D,
} = require("@napi-rs/canvas");
const fs = require("node:fs"),
  { spawn } = require("node:child_process"),
  { once } = require("node:events");
GlobalFonts.registerFromPath("public/assets/serif.ttf", "Source");
const W = 1920,
  H = 1080,
  fps = 24,
  duration = 128;
const frame = createCanvas(W, H),
  c = frame.getContext("2d");
const bg = "#fafbf9",
  ink = "#101e2b",
  muted = "#465968",
  blue = "#2045aa",
  rust = "#ce421b",
  teal = "#00786d";
const sans = '"Helvetica Neue"',
  serif = "Source",
  greek = '"Times New Roman"';
const pages = [],
  textures = [],
  files = [
    "public/assets/matthew.jpg",
    "film/mark.jpg",
    "public/assets/john.jpg",
    "public/assets/mark.png",
  ];
const bbox = [
  [527, 320, 2100, 2300],
  [213, 300, 2175, 2350],
  [190, 280, 2180, 2400],
];
const tower = new Path2D(
  fs.readFileSync("public/assets/babel.svg", "utf8").match(/ d="([^"]+)"/)[1],
);
const clamp = (x) => Math.min(1, Math.max(0, x)),
  smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x)),
  mix = (a, b, f) => a + (b - a) * f;
const go = (t, a, b) => smooth((t - a) / (b - a));
function layer(alpha, fn) {
  if (alpha <= 0) return;
  c.save();
  c.globalAlpha *= clamp(alpha);
  fn();
  c.restore();
}
function tint(x, y, w, h, color) {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
}
function font(size, face = sans, bold = 0) {
  c.font = (bold ? "bold " : "") + size + "px " + face;
}
function txt(
  str,
  x,
  y,
  size,
  color = ink,
  face = sans,
  bold = 0,
  align = "center",
  max = 1800,
) {
  font(size, face, bold);
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = "middle";
  c.fillText(str, x, y, max);
}
function line(x, y, x2, y2, color, width = 2) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(x2, y2);
  c.stroke();
}
function circle(x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
}
function gradient(a, b, d, e, stops) {
  const g = c.createLinearGradient(a, b, d, e);
  for (const [f, s] of stops) g.addColorStop(f, s);
  return g;
}
function show(t, start, fn, d = 0.68) {
  const k = go(t, start, start + d);
  layer(k, () => {
    c.translate(0, 26 * (1 - k));
    fn(k);
  });
}
function caption(t, start, end, str) {
  const k = go(t, start, start + 0.38) * (1 - go(t, end - 0.34, end));
  layer(k, () => {
    c.resetTransform();
    tint(
      0,
      829,
      W,
      251,
      gradient(0, 829, 0, 945, [
        [0, "#fafbf900"],
        [1, bg],
      ]),
    );
    txt(str, 960, 959, 55, ink, sans, 1, "center", 1730);
  });
}
function logo(x, y, z) {
  layer(1, () => {
    c.translate(x, y);
    c.scale(z, z);
    c.fillStyle = blue;
    c.fill(tower);
  });
}
function title(x, y, scale) {
  layer(1, () => {
    c.translate(x, y);
    c.scale(scale, scale);
    logo(0, -54, 2.25);
    txt("Babel", 123, 0, 121, ink, serif, 1, "left");
  });
}
function base() {
  tint(0, 0, W, H, bg);
  const g = c.createRadialGradient(1030, 485, 50, 960, 510, 1080);
  g.addColorStop(0, "#e1e9e9a0");
  g.addColorStop(1, "#fafbf900");
  tint(0, 0, W, H, g);
  for (let i = 0; i < W; i += 60) line(i + 0.5, 0, i + 0.5, H, "#0e454f10", 1);
  for (let i = 0; i < H; i += 60) line(0, i + 0.5, W, i + 0.5, "#0e454f10", 1);
}
// A bound volume in orthographic projection. Each leaf bends across the spine.
// Local coordinates run from gutter to fore edge, and from head to tail.
function book(x, y, scale, az, elev, turn) {
  layer(1, () => {
    c.translate(x, y);
    c.scale(scale, scale);
    const ca = Math.cos(az),
      sa = Math.sin(az),
      se = Math.sin(elev),
      ce = Math.cos(elev);
    const pw = 520,
      ph = 580;
    function point(u, v, h) {
      return [u * ca - v * sa, (u * sa + v * ca) * se - h * ce];
    }
    function slab(w, d, h, col) {
      c.fillStyle = col;
      c.beginPath();
      for (const [u, v] of [
        [-w / 2, -d / 2],
        [w / 2, -d / 2],
        [w / 2, d / 2],
        [-w / 2, d / 2],
      ])
        c.lineTo(...point(u, v, h));
      c.closePath();
      c.fill();
    }
    c.save();
    c.shadowColor = "#17212b55";
    c.shadowBlur = 44;
    c.shadowOffsetY = 25;
    slab(1080, 616, -74, ink);
    c.restore();
    for (let i = -74; i <= -61; i++)
      slab(1080, 616, i, i === -61 ? "#365073" : "#182b4b");
    for (let i = -60; i <= 0; i++)
      slab(
        1040,
        580,
        i,
        ["#ddd4bd", "#c7bca4", "#ded5bb", "#ebe4d3", "#e6dec9", "#aea586"][
          (i + 60) % 6
        ],
      );
    function leaf(side, idx, a = 0) {
      const seg = 80,
        sin = Math.sin(a),
        cos = Math.cos(a);
      function pos(u) {
        let q = Math.sin(Math.PI * u);
        return point(
          side * pw * (u * cos + q * 0.17 * sin),
          -ph / 2,
          18 * q + (1 - u) * -6 + sin * pw * (u + 0.1 * q),
        );
      }
      const back = cos * se + side * sa * sin * ce < 0;
      const tex = textures[back ? 1 : idx];
      const vx = -ph * sa,
        vy = ph * ca * se;
      for (let j = 0; j < seg; j++) {
        const i = back ? seg - 1 - j : j,
          u = i / seg,
          [ax, ay] = pos(u),
          [bx, by] = pos(u + 1 / seg);
        const dx = bx - ax,
          dy = by - ay,
          width = Math.abs(dx * vy - dy * vx) / Math.hypot(vx, vy);
        if (width < 0.075) continue;
        const overlap = 0.95 / width;
        c.save();
        c.transform(dx, dy, vx, vy, ax, ay);
        const tw = tex.width / seg;
        const reverse = back || side < 0;
        if (reverse) {
          c.translate(1, 0);
          c.scale(-1, 1);
        }
        c.drawImage(
          tex,
          (reverse ? seg - i - 1 : i) * tw,
          0,
          tw,
          tex.height,
          -overlap / 2,
          0,
          1 + overlap,
          1,
        );
        const shade =
          0.25 * Math.exp(-u * 16) +
          0.065 * (1 - Math.sin(u * Math.PI)) +
          0.16 * sin * (1 - u);
        tint(-overlap / 2, 0, 1 + overlap, 1, "rgba(61,42,18," + shade + ")");
        c.restore();
      }
    }
    leaf(-1, 3);
    leaf(1, 2);
    leaf(1, 0, Math.PI * turn);
  });
}
function sheet(id, x, y, w, angle = 0) {
  const [sx, sy, sw, sh] = bbox[id],
    h = (w * sh) / sw;
  layer(1, () => {
    c.translate(x, y);
    c.rotate(angle);
    c.shadowColor = "#16222b45";
    c.shadowOffsetY = 12;
    c.shadowBlur = 30;
    tint(-w / 2, -h / 2, w, h, "white");
    c.shadowColor = "transparent";
    c.drawImage(pages[id], sx, sy, sw, sh, -w / 2, -h / 2, w, h);
  });
}
function opening(t) {
  const k = go(t, 3.8, 7);
  book(
    mix(963, 1300, k),
    mix(475, 480, k) + 58 * Math.sin(Math.PI * go(t, 1.3, 4.6)),
    mix(1.035, 0.91, k) - 0.2 * Math.sin(Math.PI * go(t, 1.3, 4.6)),
    -0.46 + 0.56 * go(t, -1, 7.8),
    0.94 - 0.24 * go(t, 0, 7),
    go(t, 1.3, 4.6),
  );
  show(t, 5.17, () => title(110, 466, 1.07));
  caption(t, -0.6, 3.9, "How much has the Bible changed?");
  caption(t, 4, 7, "Babel traces the words back to surviving copies.");
}
function gallery(t) {
  for (let i = 0; i < 3; i++) {
    const a = go(t, -0.1 + i * 0.12, 1.55 + i * 0.12);
    sheet(
      i,
      960 + (i - 1) * 590 * a,
      410 + (1 - a) * 70,
      515 + (21 * t) / 6,
      (i - 1) * 0.07 * (1 - a),
    );
    show(t, 1 + i * 0.25, () =>
      txt(
        ["Matthew 6:13", "Mark 16:8", "John 1:34"][i],
        960 + (i - 1) * 590,
        770,
        44,
        ink,
        sans,
        1,
      ),
    );
  }
  caption(
    t,
    0,
    6,
    "Three pages from one fourth-century Bible, Codex Sinaiticus.",
  );
}
// Fixed source coordinates on the facsimiles. The camera moves independently.
function detail(id, sx, sy, sw, sh, x, y, w, h, pan = 0) {
  layer(1, () => {
    c.shadowColor = "#17263836";
    c.shadowBlur = 32;
    c.shadowOffsetY = 12;
    tint(x, y, w, h, "white");
    c.shadowColor = "transparent";
    c.drawImage(pages[id], sx + pan, sy, sw, sh, x, y, w, h);
  });
}
function marker(x, y, w, h, k) {
  layer(k, () => {
    tint(x, y, w * k, h, "#ffb11a56");
    line(x, y + h, x + w * k, y + h, rust, 5);
  });
}
function john(t) {
  const z = go(t, 0, 9.9),
    pan = 30 * z,
    dx = 186 - 3 * pan;
  detail(2, 1590, 1548, 516, 168, 186, 105, 1548, 504, pan);
  const a = go(t, 0.85, 2),
    b = go(t, 4.5, 5.6);
  marker(dx + 3 * 309, 105 + 3 * 94, 3 * 146, 3 * 37, a);
  marker(dx + 3 * 462, 105 + 3 * 94, 3 * 52, 3 * 37, b);
  layer(a, () => {
    const x = dx + 382 * 3;
    line(x, 498, x, 658, rust, 3);
    line(x, 658, 531, 658, rust, 3);
    circle(x, 498, 6, rust);
    txt("ἐκλεκτός", 531, 723, 80, ink, greek);
    txt("Chosen One", 531, 810, 45, teal, sans, 1);
  });
  layer(b, () => {
    const x = dx + 486 * 3;
    line(x, 498, x, 658, rust, 3);
    line(x, 658, 1390, 658, rust, 3);
    circle(x, 498, 6, rust);
    txt("υἱός", 1390, 723, 80, ink, greek);
    txt("Son", 1390, 810, 45, rust, sans, 1);
  });
  caption(t, 0, 4.45, "In John 1:34, the first scribe wrote “Chosen One.”");
  caption(t, 4.46, 7.2, "A corrector wrote “Son” in the margin.");
  caption(t, 7.2, 10, "Another early copy, Vaticanus, already reads “Son.”");
}
function matthew(t) {
  const k = go(t, 0.6, 2.1),
    a = go(t, 3.8, 5.6);
  const pan = 11 * go(t, 0, 10);
  detail(0, 1255, 868, 453, 200, 101, 93, 906, 400, pan);
  marker(101 + (1294 - 1255 - pan) * 2, 93 + (970 - 868) * 2, 750, 142, k);
  txt("Matthew 6:13", 1116, 244, 62, ink, sans, 1, "left");
  txt("Codex Sinaiticus", 1116, 329, 46, muted, sans, 0, "left");
  show(t, 1.3, () =>
    txt("But deliver us from evil.", 105, 600, 74, ink, serif, 0, "left"),
  );
  layer(a, () => {
    line(107, 678, 107, 678 + 153 * a, teal, 7);
    txt(
      "For yours are the kingdom, the power",
      146,
      714,
      63,
      teal,
      serif,
      0,
      "left",
    );
    txt("and the glory forever. Amen.", 146, 794, 63, teal, serif, 0, "left");
  });
  caption(t, 0, 4.1, "The Lord’s Prayer ends here in this copy.");
  caption(
    t,
    4.1,
    10,
    "The Greek edition printed by Stephanus in 1550 continues.",
  );
}
function mark(t) {
  const k = go(t, 1.7, 4.9),
    s = go(t, 5.3, 9.8);
  const w = 1630 - 225 * s,
    h = w * 0.425,
    x = (W - w) / 2,
    y = 130 + 55 * s;
  const tx = x + k * w;
  detail(3, 327, 10, 312, 132.6, x, y, w, h);
  layer(1, () => {
    c.beginPath();
    c.rect(x, y, w * k, h);
    c.clip();
    tint(x, y, w, h, "#fff5ddee");
    const top = y + h * 0.275;
    for (const [i, str] of [
      "…and they told no one",
      "anything, for they",
      "were afraid.",
    ].entries()) {
      txt(str, x + 76, top + i * 117, 110, ink, serif, 0, "left", w - 130);
    }
  });
  layer(go(t, 1, 1.75) * (1 - go(t, 4.9, 5.4)), () => {
    line(tx, y, tx, y + h, "white", 9);
    circle(tx, y + h / 2, 44, "white");
    for (const d of [-1, 1]) {
      const xx = tx + 8 * d,
        yy = y + h / 2;
      line(xx, yy - 14, xx + 14 * d, yy, blue, 4);
      line(xx + 14 * d, yy, xx, yy + 14, blue, 4);
    }
  });
  caption(t, 0, 5.4, "In this manuscript, the Gospel of Mark ends at 16:8.");
  caption(t, 5.4, 10, "The 1550 edition has twelve more verses.");
}
function early(t) {
  const y = 520,
    pts = [276, 852, 1585];
  show(t, -0.5, () =>
    txt("How old is the longer ending?", 960, 166, 78, ink, sans, 1),
  );
  const k = go(t, 0.15, 2.65);
  line(pts[2], y, mix(pts[2], pts[0], k), y, "#54646c", 4);
  [
    ["2nd century", "Irenaeus", "quotes Mark 16:19"],
    ["4th century", "Sinaiticus", "ends at Mark 16:8"],
    ["1550", "Stephanus", "ends at Mark 16:20"],
  ].forEach(([date, name, msg], i) => {
    show(t, [2.3, 1, 0.1][i], () => {
      const color = [teal, ink, ink][i];
      circle(pts[i], y, 17, color);
      circle(pts[i], y, 8, bg);
      txt(date, pts[i], 428, 58, color, sans, 1);
      txt(name, pts[i], 621, 61, color, serif);
      txt(msg, pts[i], 697, 43, color, sans);
    });
  });
  caption(
    t,
    2.65,
    7,
    "Irenaeus quoted verse 19 even before Sinaiticus was copied.",
  );
}
// Draw a path up to a moving point on a cubic curve.
function branch(x, y, u, v, col, t, lw = 9) {
  const k = clamp(t);
  c.beginPath();
  c.moveTo(x, y);
  for (let i = 1; i <= 88; i++) {
    const a = (k * i) / 88,
      b = 1 - a;
    c.lineTo(
      mix(x, u, 1.65 * b * b * a + 1.35 * b * a * a + a ** 3),
      mix(y, v, smooth(a)),
    );
  }
  c.strokeStyle = col;
  c.lineWidth = lw;
  c.lineCap = "round";
  c.stroke();
}
function hell(t) {
  const rows = [
    ["Gehenna", "Matthew 5:22", rust],
    ["Hades", "Acts 2:27", blue],
    ["Sheol", "Psalm 16:10", teal],
  ];
  const a = go(t, 1.55, 3.35),
    b = go(t, 5.3, 7.2);
  ["Source terms", "King James · 1769", "World English · 2020"].forEach(
    (v, i) =>
      show(t, [-0.5, 1.5, 5][i], () =>
        txt(v, [328, 960, 1584][i], 153, 46, ink, sans, 1),
      ),
  );
  for (const [i, [term, ref, col]] of rows.entries()) {
    const y = 333 + 211 * i;
    show(t, -0.35 + 0.53 * i, () => {
      txt(term, 328, y - 15, 84, col, serif);
      txt(ref, 328, y + 63, 37, muted);
    });
    if (a) branch(532, y, 810, 540 + (i - 1) * 23, col, a, 13);
    if (b) branch(1110, 540 + (i - 1) * 23, 1388, y, col, b, 13);
    show(t, 6.6 + i * 0.28, () => txt(term, 1584, y, 84, col, serif));
  }
  show(t, 2.95, () => txt("hell", 960, 529, 148, ink, serif));
  caption(t, 0, 5.25, "In three passages, the King James Bible uses one word.");
  caption(t, 5.25, 11, "The World English Bible keeps three names distinct.");
}
function dictionary(t) {
  const k = go(t, 1, 3.25);
  txt("Webster’s Dictionary, 1828", 960, 159, 61, ink, sans, 1);
  txt("hell", 960, 365, 160, ink, serif);
  for (const i of [0, 1]) {
    const col = i ? teal : rust,
      x = 513 + i * 896;
    if (k) branch(960, 483, x, 612, col, k, 7);
    show(t, 2.7 + 0.42 * i, () =>
      txt(i ? "the grave" : "a place of punishment", x, 713, 73, col, serif),
    );
  }
  caption(t, 0, 3.45, "What did readers hear in the word “hell”?");
  caption(t, 3.45, 7, "In 1828, Webster recorded both meanings.");
}
function assembly(t) {
  const k = go(t, 0.75, 2.6);
  txt("ἐκκλησία", 960, 192, 132, ink, greek);
  for (const i of [0, 1]) {
    const x = 520 + 880 * i,
      col = i ? rust : teal;
    if (k) branch(960, 320, x, 460, col, k);
    show(t, 2.08 + i * 0.39, () => {
      txt(i ? "assembly" : "church", x, 569, 118, col, serif);
      txt(i ? "Acts 19:32" : "Matthew 16:18", x, 693, 45, muted, sans, 1);
    });
    show(t, 4.2, () =>
      txt(i ? "A crowd in Ephesus" : "Jesus speaks to Peter", x, 779, 43, ink),
    );
  }
  caption(t, 0, 4.1, "One Greek word can also become two English words.");
  caption(
    t,
    4.1,
    8,
    "The King James translators chose differently in each scene.",
  );
}
function repentance(t) {
  txt("Matthew 3:8", 960, 128, 50, ink, sans, 1);
  txt("μετάνοια", 960, 290, 123, ink, greek);
  const rows = [
    ["Wycliffe", "c. 1395", "penaunce"],
    ["Geneva", "1599", "amendment of life"],
    ["King James", "1769", "repentance"],
  ];
  for (const [i, [label, date, word]] of rows.entries()) {
    show(t, 0.55 + i * 1.17, () => {
      const y = 476 + 138 * i;
      txt(label, 495, y, 49, ink, sans, 1, "right");
      txt(date, 717, y, 43, muted, sans, 0, "right");
      txt(word, 846, y, 78, [blue, teal, rust][i], serif, 0, "left");
    });
  }
  caption(t, 0, 3.65, "Three translations of the same Greek noun.");
  caption(
    t,
    3.65,
    7,
    "Which one asks most clearly for a change in how we live?",
  );
}
function sin(t) {
  txt("John 1:29", 960, 141, 52, ink, sans, 1);
  txt("ἁμαρτίαν", 960, 320, 131, ink, greek);
  show(t, 0.67, () => {
    txt("Wycliffe · c. 1395", 527, 533, 48, muted, sans, 1);
    txt("synnes", 527, 694, 139, teal, serif);
  });
  show(t, 2.14, () => {
    txt("King James · 1769", 1380, 533, 48, muted, sans, 1);
    txt("sin", 1380, 694, 139, rust, serif);
  });
  caption(t, 0, 2.65, "What changed besides the spelling?");
  caption(
    t,
    2.65,
    6,
    "Wycliffe uses a plural. The King James Bible uses a singular.",
  );
}
function faith(t) {
  txt("Romans 3:22", 960, 124, 50, ink, sans, 1);
  txt("πίστεως Ἰησοῦ Χριστοῦ", 960, 287, 100, ink, greek);
  for (const i of [0, 1]) {
    show(t, 0.65 + i * 2.35, () => {
      const y = 497 + 210 * i;
      txt(
        i ? "American Standard · 1901" : "King James · 1769",
        705,
        y,
        41,
        muted,
        sans,
        1,
        "right",
      );
      txt("faith", 996, y, 91, ink, serif, 0, "right");
      txt(i ? "in" : "of", 1068, y, 91, i ? rust : teal, serif, 1);
      txt("Jesus Christ", 1145, y, 91, ink, serif, 0, "left");
      const k = go(t, 1.23 + i * 2.35, 2 + i * 2.35);
      line(1024, y + 64, 1024 + 88 * k, y + 64, i ? rust : teal, 6);
    });
  }
  caption(t, 0, 4.6, "Sometimes the difference is just a preposition.");
  caption(t, 4.6, 10, "Does Paul mean Christ’s faithfulness or faith in him?");
}
function usage(t, isTalk) {
  const ref = isTalk ? "Philippians 1:27" : "1 Thessalonians 4:15";
  const word = isTalk ? "conversation" : "prevent";
  const start = isTalk ? "Only let your" : "…shall not",
    end = isTalk ? "be as it becometh…" : "them which are asleep.";
  txt("King James · " + ref, 960, 152, 52, ink, sans, 1);
  const size = isTalk ? 73 : 86;
  font(size, serif);
  const a = c.measureText(start + " ").width,
    b = c.measureText(word).width,
    d = c.measureText(" " + end).width;
  const x = 960 - (a + b + d) / 2;
  txt(start, x, 363, size, ink, serif, 0, "left");
  txt(word, x + a, 363, size, blue, serif, 0, "left");
  txt(end, x + a + b + d, 363, size, ink, serif, 0, "right");
  const f = go(t, 0.24, 1.3);
  line(x + a, 431, x + a + b * f, 431, blue, 6);
  const senses = isTalk
    ? ["conduct", "a discussion"]
    : ["go before", "stop something"];
  for (const i of [0, 1]) {
    const xx = 535 + 850 * i,
      col = i ? rust : teal;
    const k = go(t, 1.1 + i * 1.6, 2.2 + i * 1.6);
    if (k) branch(x + a + b / 2, 450, xx, 579, col, k, 6);
    show(t, 1.83 + i * 1.6, () => {
      txt(i ? "Common today" : "In this verse", xx, 664, 47, ink, sans, 1);
      txt(senses[i], xx, 765, 79, col, serif);
    });
  }
  if (isTalk)
    caption(
      t,
      0,
      7,
      "Paul meant how people lived. Would you read it that way?",
    );
  else {
    caption(
      t,
      0,
      3.55,
      "The words on the page stayed the same. English changed.",
    );
    caption(t, 3.55, 7, "The 1901 American Standard Version says “precede.”");
  }
}

function close(t) {
  const k = go(t, 6.8, 8.5);
  book(
    1432,
    553,
    0.68 + 0.025 * k,
    0.33 - 0.044 * t,
    0.9 - 0.16 * Math.sin(0.28 * t),
    go(t, 5.7, 9.2),
  );
  layer(1 - go(t, 6.65, 7.36), () => {
    title(105, 185, 0.88);
    const list = [
      "Compare a manuscript.",
      "Question a translation.",
      "Bring another text to Babel.",
    ];
    for (let i = 0; i < 3; i++)
      show(t, 0.6 + i * 1.1, () =>
        txt(list[i], 106, 404 + 119 * i, 62, ink, sans, 1, "left"),
      );
    show(t, 3.4, () =>
      txt("babel.tokens4humanity.com", 109, 862, 48, teal, sans, 1, "left"),
    );
  });
  layer(go(t, 7.41, 8.21), () => {
    txt("Contribute", 104, 302, 147, ink, sans, 1, "left");
    txt("now", 104, 447, 147, rust, sans, 1, "left");
    txt("at @Tokens4Humanity on GitHub", 110, 652, 52, ink, sans, 1, "left");
    txt(
      "github.com/Tokens4Humanity/babel",
      110,
      863,
      43,
      teal,
      sans,
      1,
      "left",
    );
  });
}
const shots = [
  [0, opening],
  [7, gallery],
  [13, john],
  [23, matthew],
  [33, mark],
  [43, early],
  [50, hell],
  [61, dictionary],
  [68, assembly],
  [76, repentance],
  [83, sin],
  [89, faith],
  [99, (t) => usage(t, false)],
  [106, (t) => usage(t, true)],
  [113, close],
];
const grid = createCanvas(W, H);
function draw(t) {
  c.drawImage(grid, 0, 0);
  const [start, scene] = shots.findLast(([s]) => s <= t);
  c.save();
  if (start >= 43 && start < 113) {
    const s = 0.97 + 0.006 * (t - start);
    c.translate(960, 471);
    c.scale(s, s);
    c.translate(-960, -471);
  }
  scene(t - start);
  c.restore();
}
async function run() {
  for (const [idx, file] of files.entries()) {
    const im = await loadImage(file);
    pages.push(im);
    if (idx < 3) {
      const tex = createCanvas(1120, 1260),
        ctx = tex.getContext("2d");
      ctx.fillStyle = "#fffaeb";
      ctx.fillRect(0, 0, 1120, 1260);
      ctx.drawImage(im, ...bbox[idx], 30, 41, 1060, 1178);
      ctx.fillStyle = "#f7d99a2d";
      ctx.fillRect(30, 41, 1060, 1178);
      textures.push(tex);
    }
  }
  const front = createCanvas(1120, 1260),
    ctx = front.getContext("2d");
  ctx.fillStyle = "#fffaeb";
  ctx.fillRect(0, 0, 1120, 1260);
  ctx.strokeStyle = "#bba278";
  ctx.lineWidth = 3;
  ctx.strokeRect(63, 66, 994, 1128);
  ctx.save();
  ctx.translate(434, 277);
  ctx.scale(6, 6);
  ctx.fillStyle = blue;
  ctx.fill(tower);
  ctx.restore();
  ctx.fillStyle = ink;
  ctx.font = "bold 225px " + serif;
  ctx.textAlign = "center";
  ctx.fillText("Babel", 560, 821);
  textures.push(front);
  base();
  grid.getContext("2d").drawImage(frame, 0, 0);
  if (process.argv[2] === "preview") {
    const times = process.argv.slice(3).map(Number);
    const contact = createCanvas(480 * 3, 270 * Math.ceil(times.length / 3)),
      ctx = contact.getContext("2d");
    for (const [i, t] of times.entries()) {
      draw(t);
      ctx.drawImage(frame, (i % 3) * 480, Math.floor(i / 3) * 270, 480, 270);
      if (times.length < 5)
        fs.writeFileSync(
          "raw/review/f" + t + ".png",
          frame.toBuffer("image/png"),
        );
    }
    fs.writeFileSync("raw/review/film.png", contact.toBuffer("image/png"));
    return;
  }
  const ff = spawn(
    process.env.FFMPEG || "ffmpeg",
    [
      "-hide_banner",
      "-loglevel",
      "error",
      "-y",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgba",
      "-video_size",
      W + "x" + H,
      "-framerate",
      String(fps),
      "-i",
      "pipe:0",
      "-an",
      "-vf",
      "scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p",
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "16",
      "-colorspace",
      "bt709",
      "-color_trc",
      "bt709",
      "-color_primaries",
      "bt709",
      "-movflags",
      "+faststart",
      process.argv[2] || "raw/Babel.mp4",
    ],
    { stdio: ["pipe", "ignore", "inherit"] },
  );
  const done = once(ff, "close");
  for (let i = 0; i < duration * fps; i++) {
    draw(i / fps);
    if (!ff.stdin.write(Buffer.from(frame.data())))
      await once(ff.stdin, "drain");
    if (i % (fps * 10) === 0) console.log(i / fps + " seconds");
  }
  ff.stdin.end();
  if ((await done)[0] !== 0) throw Error("FFmpeg failed");
}
run().catch((e) => {
  console.error(e);
  process.exit(1);
});
