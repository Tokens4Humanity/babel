// A continuous camera over the entire expanded Babel directory, captured by chart-data.cjs.
const fs = require("node:fs"),
  { spawn } = require("node:child_process"),
  { once } = require("node:events");
const {
  createCanvas,
  loadImage,
  GlobalFonts,
  Path2D,
} = require("@napi-rs/canvas");
const { groups, people } = require("../raw/organization/tree.json");
const { strict: assert } = require("node:assert");
GlobalFonts.registerFromPath("public/assets/serif.ttf", "Source");
GlobalFonts.registerFromPath("public/assets/inter.ttf", "Inter");
const W = 1920,
  H = 1080,
  FPS = 24,
  DURATION = 27;
const canvas = createCanvas(W, H),
  c = canvas.getContext("2d");
const ink = "#152237",
  muted = "#53627a",
  blue = "#2045aa";
const colors = [
  "#8d5536",
  "#275b9b",
  "#926122",
  "#943d54",
  "#13716b",
  "#6952a9",
  "#356a88",
  "#50628e",
];
const buckets = [8, 13, 10, 6, 10, 11, 2, 1];
const portraits = new Map(),
  items = [],
  anchors = {},
  unique = new Set();
let zoom = 1;
function rect(x, y, w, h, fill, r = 0, stroke = "", line = 1) {
  c.beginPath();
  if (r) c.roundRect(x, y, w, h, r);
  else c.rect(x, y, w, h);
  c.fillStyle = fill;
  c.fill();
  if (stroke) {
    c.lineWidth = line;
    c.strokeStyle = stroke;
    c.stroke();
  }
}
function line(x1, y1, x2, y2, stroke, w) {
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.strokeStyle = stroke;
  c.lineWidth = w;
  c.stroke();
}
function text(
  s,
  x,
  y,
  size,
  color = ink,
  weight = 500,
  align = "left",
  max = 2000,
  serif = false,
) {
  if (!s) return;
  c.save();
  c.translate(x, y);
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = "middle";
  c.font =
    (weight >= 550 ? "bold " : "") + "48px " + (serif ? "Source" : "Inter");
  const sx = size / 48,
    width = c.measureText(s).width;
  const ratio = Math.min(1, max / (width * sx));
  c.scale(sx * ratio, sx * Math.max(0.65, Math.pow(ratio, 0.7)));
  c.fillText(s, 0, 0);
  c.restore();
}
function avatar(id, x, y, r, tint) {
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, 2 * Math.PI);
  c.clip();
  c.fillStyle = tint + "22";
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
  if (portraits.has(id))
    c.drawImage(portraits.get(id), x - r, y - r, 2 * r, 2 * r);
  else if (r * zoom > 7)
    text(
      people[id].name
        .split(/\s+/)
        .filter(Boolean)
        .map((n) => n[0])
        .filter((n, i, a) => i === 0 || i === a.length - 1)
        .join(""),
      x,
      y,
      r * 0.79,
      tint,
      600,
      "center",
      r * 1.72,
      true,
    );
  c.restore();
}
const sections = [];
function layout() {
  let left = 32;
  const gap = 10,
    unit = (W - 64 - 7 * gap - 153) / 60;
  for (const [index, id] of groups.world.children.entries()) {
    const branch = groups[id],
      lanes = buckets[index],
      color = colors[branch.color],
      width = index === 7 ? 153 : lanes * unit;
    const records = [];
    const walk = (key, depth) => {
      const g = groups[key];
      records.push({
        type: depth === 0 ? "country" : "office",
        g,
        span: depth === 0 ? 1.06 : 0.68,
      });
      const ids = g.people.slice();
      if (key === "datla")
        ids.sort((a, b) => Number(b === "bhartma") - Number(a === "bhartma"));
      for (const k of ids) {
        unique.add(k);
        records.push({ type: "person", p: people[k], span: 1 });
      }
      for (const child of g.children) walk(child, depth + 1);
    };
    for (const key of branch.children) walk(key, 0);
    const target = records.reduce((a, x) => a + x.span, 0) / lanes;
    let col = 0,
      y = 0;
    const stride = width / lanes;
    const height = Math.min(index === 7 ? 40 : 10.6, 798 / (target + 1));
    for (const row of records) {
      if (y >= target - 0.25 && col < lanes - 1) {
        col++;
        y -= target;
        y = Math.max(y, 0);
      }
      const x = left + stride * col + 1.1,
        t = 216 + y * height,
        w = stride - 2.2,
        h = height * row.span;
      const o = { ...row, x, y: t, w, h, color, col };
      if (row.g) anchors[row.g.id] = { x: x + w / 2, y: t + h / 2 };
      items.push(o);
      y += row.span;
    }
    sections.push({ x: left, w: width, color, id, title: branch.name });
    left += width + gap;
  }
  assert.equal(unique.size, Object.keys(people).length);
  console.log(
    "Displayed",
    unique.size,
    "individuals",
    items.length,
    "rows",
    anchors.curia,
    anchors["local-ihm"],
    anchors["local-mogi"],
  );
}
function drawItem(o) {
  const { x, y, w, h, color, p, g } = o;
  const pixels = h * zoom;
  if (g) {
    const full = o.type === "country";
    rect(x, y + 0.12, w, h - 0.24, full ? color : color + "39", 0.26);
    if (pixels > 6) {
      const label = g.city ? g.name + " · " + g.city : g.name;
      text(
        label,
        x + 0.045 * w,
        y + h * 0.51,
        Math.min(h * 0.55, w * 0.093),
        full ? "#fff" : color,
        650,
        "left",
        w * 0.91,
      );
    }
    return;
  }
  if (pixels < 12) {
    rect(x, y + 0.17, w, h - 0.34, "#fff", 0, color + "95", 0.34);
    const r = h * 0.285;
    c.fillStyle = color + "D5";
    c.beginPath();
    c.arc(x + h * 0.45, y + h / 2, r, 0, Math.PI * 2);
    c.fill();
    rect(
      x + h * 0.92,
      y + h * 0.31,
      Math.min(w - h * 1.15, p.name.length * w * 0.029),
      h * 0.12,
      "#586b85",
    );
    rect(
      x + h * 0.92,
      y + h * 0.6,
      Math.min(w - h * 1.15, p.role.length * w * 0.018),
      h * 0.09,
      "#b1bccb",
    );
    return;
  }
  rect(x, y + 0.18, w, h - 0.36, "#fff", 0.51, color + "57", 0.1);
  const r = Math.min(w * 0.09, h * 0.32),
    tx = x + r * 2 + 0.99;
  avatar(p.key, x + r + 0.52, y + h * 0.5, r, color);
  const avail = w - (tx - x) - 0.54;
  text(
    p.name,
    tx,
    y + h * 0.355,
    Math.min(1.54, h * 0.273),
    ink,
    600,
    "left",
    avail,
  );
  text(
    p.role,
    tx,
    y + h * 0.697,
    Math.min(1.16, h * 0.207),
    muted,
    450,
    "left",
    avail,
  );
}
function header() {
  const center = 960;
  for (const { x, w, color, id, title } of sections) {
    const pos = x + w / 2;
    line(pos, 142, pos, 166, "#849bbb", 1.8);
    rect(x, 166, w, 42, color, 5);
    text(title, pos, 187, 19, "#fff", 600, "center", w - 12);
  }
  line(
    sections[0].x + sections[0].w / 2,
    142,
    sections.at(-1).x + sections.at(-1).w / 2,
    142,
    "#849bbb",
    1.8,
  );
  line(center, 115, center, 142, "#849bbb", 2);
  rect(782, 22, 356, 94, "white", 13, "#9bafd1", 1.7);
  avatar("bprevost", 833, 69, 34, blue);
  text("Pope Leo XIV", 888, 54, 30, ink, 550, "left", 220, true);
  text("Robert Francis Prevost", 888, 89, 17, muted, 450);
  text("The Catholic Church", 34, 54, 45, ink, 540, "left", 500, true);
  text(
    unique.size.toLocaleString("en-US") + " people in the directory",
    36,
    100,
    21,
    muted,
    460,
  );
  c.save();
  c.translate(1704, 45);
  c.fillStyle = blue;
  c.fill(
    new Path2D(
      "M17 3 26 1l2 7-14 3zm-5 11 18-4 3 7-24 5zM7 25l28-6 3 8-34 7zm-5 12 38-8 2 9-42 7z",
    ),
  );
  c.restore();
  text("Babel", 1758, 65, 48, ink, 560, "left", 130, true);
}
const smooth = (t) => t * t * (3 - 2 * t);
function view(t) {
  const focal = (id, dy, scale) => [anchors[id].x, anchors[id].y + dy, scale];
  const full = [960, 540, 1];
  const shots = [
    [0, full],
    [2.25, full],
    [3.6, [944, 243, 2.13]],
    [6, focal("curia", 21, 19)],
    [9.2, focal("curia", 64, 19)],
    [11.4, [1122, 359, 3.45]],
    [13.7, focal("datla", 19, 21)],
    [16.9, focal("local-ihm", 16, 21)],
    [19.1, [1344, 361, 3.3]],
    [21.4, focal("local-mogi", 10, 21)],
    [23, focal("local-mogi", 19, 21)],
    [25.5, full],
    [DURATION, full],
  ];
  const i = shots.findIndex((s) => s[0] > t);
  if (i < 1) return full;
  const [start, a] = shots[i - 1],
    [end, b] = shots[i],
    u = smooth((t - start) / (end - start));
  const z = a[2] * Math.pow(b[2] / a[2], u);
  const f = a[2] === b[2] ? u : (1 - a[2] / z) / (1 - a[2] / b[2]);
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, z];
}
function draw(t) {
  const [x, y, z] = view(t);
  zoom = z;
  c.fillStyle = "#f8fafd";
  c.fillRect(0, 0, W, H);
  c.save();
  c.translate(W / 2, H / 2);
  c.scale(z, z);
  c.translate(-x, -y);
  const left = x - 960 / z,
    top = y - 540 / z,
    right = x + 960 / z,
    bottom = y + 540 / z;
  if (top < 216) header();
  for (const o of items)
    if (o.x + o.w >= left && o.x <= right && o.y + o.h >= top && o.y <= bottom)
      drawItem(o);
  c.restore();
  rect(0, 1032, 1920, 48, "#fff");
  line(0, 1032, 1920, 1032, "#d7dfeb", 1);
  const path =
    t < 4.2 || t > 24.6
      ? ["Org Chart"]
      : t < 10.35
        ? ["Holy See", "Roman Curia"]
        : t < 18.1
          ? ["North America", "United States", "Atlanta"]
          : ["South America", "Brazil", "São João da Boa Vista"];
  text(path.join("    /    "), 34, 1055, 19, ink, 550);
  text("babel.tokens4humanity.com/church", 1886, 1055, 19, blue, 550, "right");
}
async function render() {
  for (const file of fs.readdirSync("raw/organization"))
    if (file.endsWith(".png"))
      portraits.set(
        file.slice(0, -4),
        await loadImage("raw/organization/" + file),
      );
  layout();
  if (process.argv[2] === "preview") {
    for (const t of [0, 3.6, 6, 8, 11.4, 13.7, 16.9, 19.1, 21.4, 23]) {
      draw(t);
      fs.writeFileSync(
        "raw/review/orgfilm" + t + ".png",
        canvas.toBuffer("image/png"),
      );
    }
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
      String(FPS),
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
      "19",
      "-maxrate",
      "5900k",
      "-bufsize",
      "8400k",
      "-colorspace",
      "bt709",
      "-color_primaries",
      "bt709",
      "-color_trc",
      "bt709",
      "-movflags",
      "+faststart",
      process.argv[2] || "raw/Church.mp4",
    ],
    { stdio: ["pipe", "ignore", "inherit"] },
  );
  const done = once(ff, "close");
  for (let i = 0; i < FPS * DURATION; i++) {
    draw(i / FPS);
    if (!ff.stdin.write(Buffer.from(canvas.data())))
      await once(ff.stdin, "drain");
    if (i % 120 === 0) console.log(i / FPS + " seconds");
  }
  ff.stdin.end();
  if ((await done)[0]) throw Error("encoding");
}
render().catch((e) => {
  console.error(e);
  process.exit(1);
});
