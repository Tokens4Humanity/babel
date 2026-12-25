"use strict";
// Shared by the offline poster builder and the interactive map.
const BabelArcs = (() => {
  const height = (width) => Math.round(width * 0.56);
  const x = (chapter, count) => 0.045 + (0.91 * (chapter + 0.5)) / count;
  const baseline = 0.485;
  function unpack(data) {
    const raw = atob(data.packed);
    const rows = new Uint16Array(raw.length / 2);
    for (let i = 0; i < rows.length; i++)
      rows[i] = raw.charCodeAt(2 * i) | (raw.charCodeAt(2 * i + 1) << 8);
    const verseChapter = new Uint16Array(1 << 16);
    data.starts.forEach((v, i) => verseChapter.fill(i, v, data.starts[i + 1]));
    return {
      ...data,
      packed: undefined,
      rows,
      count: rows.length / 4,
      verseChapter,
    };
  }

  // Each pair of chapter centres defines a semicircle. Trace the two octants
  // on either side of the crown so that even nearly vertical arcs stay thin.
  function paint(data, selection, w) {
    const { verseChapter: vc, rows, lengths, chapters } = data;
    const n = lengths.length,
      h = height(w),
      base = Math.round(w * baseline);
    const energy = new Float32Array(w * h * 3);
    const weights = new Map();
    for (const id of selection) {
      const a = vc[rows[4 * id]],
        b = vc[rows[4 * id + 1]];
      const key = Math.min(a, b) * n + Math.max(a, b);
      weights.set(key, (weights.get(key) || 0) + 1);
    }
    const colors = [
      [215, 90, 248],
      [145, 85, 255],
      [79, 105, 255],
      [26, 189, 255],
      [15, 233, 200],
      [57, 211, 95],
      [182, 228, 37],
      [255, 182, 32],
      [255, 96, 44],
      [255, 76, 108],
      [255, 200, 119],
    ];
    let red, green, blue;
    function trace(i, factor) {
      energy[i] += red * factor;
      energy[i + 1] += green * factor;
      energy[i + 2] += blue * factor;
    }
    for (const [key, count] of weights) {
      const a = Math.floor(key / n),
        b = key % n;
      const left = w * x(a, n),
        right = w * x(b, n);
      const mid = (left + right) / 2;
      const radius = Math.max((right - left) / 2, 1.15);
      const hue = ((b - a) / n) * 10,
        k = Math.floor(hue),
        f = hue - k;
      const color = colors[k].map(
        (c, i) => (c * (1 - f) + colors[k + 1][i] * f) / 255,
      );
      const strength = Math.pow(count, 0.9);
      red = color[0] * strength;
      green = color[1] * strength;
      blue = color[2] * strength;
      const cutoff = radius / Math.SQRT2;
      for (let xx = Math.ceil(mid - cutoff); xx < mid + cutoff; xx++) {
        const dy = Math.sqrt(radius * radius - (xx - mid) ** 2);
        const yy = base - dy,
          iy = Math.floor(yy),
          i = 3 * (iy * w + xx);
        trace(i, 1 - (yy - iy));
        trace(i + w * 3, yy - iy);
      }
      for (let j = 0; j < cutoff; j++) {
        const dx = Math.sqrt(radius * radius - j * j);
        for (let side = -1; side <= 1; side += 2) {
          const xx = mid + side * dx,
            ix = Math.floor(xx),
            i = 3 * ((base - j) * w + ix);
          trace(i, 1 - (xx - ix));
          trace(i + 3, xx - ix);
        }
      }
    }
    const pixels = new Uint8ClampedArray(w * h * 4);
    const gain = Math.min(
      3,
      0.009 *
        (w / 1800) ** 0.68 *
        Math.sqrt(data.count / Math.max(1, selection.length)) *
        (selection.length < 1500 ? 3.5 : 1),
    );
    for (let p = 0, i = 0; p < pixels.length; p += 4, i += 3) {
      const peak = Math.max(energy[i], energy[i + 1], energy[i + 2]);
      const low = Math.min(energy[i], energy[i + 1], energy[i + 2]);
      const alpha = peak
        ? (244 * (1 - Math.exp(-peak * gain))) / (peak - low * 0.51)
        : 0;
      pixels[p] = 6 + (energy[i] - low * 0.51) * alpha;
      pixels[p + 1] = 10 + (energy[i + 1] - low * 0.51) * alpha;
      pixels[p + 2] = 20 + (energy[i + 2] - low * 0.51) * alpha;
      pixels[p + 3] = 255;
    }
    const max = Math.max(...lengths);
    lengths.forEach((len, ch) => {
      const start = Math.round(w * x(ch - 0.5, n)),
        end = Math.round(w * x(ch + 0.5, n));
      const tone =
        chapters[ch] === 0 || chapters[ch] === 39
          ? 255
          : chapters[ch] % 2
            ? 156
            : 214;
      const size = Math.max(1, Math.round((len / max) * w * 0.06));
      for (let y = 0; y < size; y++)
        for (let xx = start; xx < end; xx++) {
          const p = 4 * ((base + y) * w + xx);
          pixels[p] = tone;
          pixels[p + 1] = tone + 3;
          pixels[p + 2] = tone + 10;
        }
    });
    return pixels;
  }
  return { paint, unpack, x, height, baseline };
})();
if (typeof module !== "undefined") module.exports = BabelArcs;
