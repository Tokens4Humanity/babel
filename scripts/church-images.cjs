// Import reviewed image files. No downloads or image processing at build time.
// Usage: node scripts/church-images.cjs path/to/import.json
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const assert = require("node:assert/strict");
const sharp = require("sharp");

const root = path.resolve(__dirname, "..");
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const data = (name) =>
  read(path.join(root, "data", "church-" + name + ".json"));
const digest = (bytes) =>
  crypto.createHash("sha256").update(bytes).digest("hex");

function preserve(file, bytes) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (fs.existsSync(file)) assert(fs.readFileSync(file).equals(bytes), file);
  else fs.writeFileSync(file, bytes, { flag: "wx" });
}

async function main() {
  const batch = process.argv[2];
  if (!batch) throw new Error("Pass an import JSON file. See docs/CHURCH.md.");
  const catalog = path.join(root, "data", "church-images.json");
  const images = fs.existsSync(catalog) ? read(catalog) : {};
  const parishes = new Set(data("parishes").map((p) => p.id));
  const types = new Map(data("cardinals").map((c) => [c.image, "portrait"]));
  for (const [key, photo] of Object.entries(data("photos")))
    types.set(photo.image, parishes.has(key) ? "parish" : "portrait");
  for (const { url, file, retrieved } of read(batch)) {
    assert(
      types.has(url) && url.startsWith("https://"),
      "Unlisted image " + url,
    );
    assert(
      Number.isFinite(Date.parse(retrieved)) && retrieved.endsWith("Z"),
      "Use UTC dates",
    );
    const bytes = fs.readFileSync(path.resolve(path.dirname(batch), file));
    const hash = digest(bytes);
    const input = sharp(bytes, { failOn: "error" });
    const { format, width, height } = await input.metadata();
    const ext = { jpeg: "jpg", png: "png", webp: "webp" }[format];
    assert(ext && width && height, "Expected a photograph");
    const type = types.get(url);
    const size = type === "parish" ? 768 : 320;
    const copy = await input
      .autoOrient()
      .resize(size, size, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 88 })
      .toBuffer();
    const checksum = digest(copy);
    const asset = "assets/church/" + checksum.slice(0, 24) + ".webp";
    const original = hash + "." + ext;
    preserve(path.join(root, "private", "church-images", original), bytes);
    preserve(path.join(root, "public", asset), copy);
    images[url] = {
      type,
      retrieved,
      original,
      bytes: bytes.length,
      width,
      height,
      asset,
      sha256: checksum,
    };
  }
  fs.writeFileSync(
    catalog,
    JSON.stringify(
      Object.fromEntries(
        Object.keys(images)
          .sort()
          .map((k) => [k, images[k]]),
      ),
      null,
      2,
    ) + "\n",
  );
  console.log(Object.keys(images).length, "image records");
}
main().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
