const { PNG } = require("pngjs"),
  fs = require("node:fs");
fs.mkdirSync("assets", { recursive: true });
const png = new PNG({ width: 512, height: 512 });
const edges = [
  [5, 19, 5, 5],
  [5, 5, 19, 5],
  [19, 5, 27, 13],
  [27, 13, 27, 27],
  [27, 27, 13, 27],
  [13, 27, 5, 19],
  [5, 5, 13, 13],
  [13, 13, 27, 13],
  [13, 13, 13, 27],
  [19, 5, 19, 19],
  [19, 19, 5, 19],
];
for (let n = 0; n < 512 * 512; n++) {
  const x = (n % 512) / 16,
    y = Math.floor(n / 512) / 16;
  const hit = edges.some(([a, b, c, d]) => {
    const t = Math.max(
      0,
      Math.min(
        1,
        ((x - a) * (c - a) + (y - b) * (d - b)) / ((c - a) ** 2 + (d - b) ** 2),
      ),
    );
    return Math.hypot(x - a - t * (c - a), y - b - t * (d - b)) < 1.38;
  });
  const inside =
    Math.hypot(
      Math.max(0, Math.abs(16 - x) - 10),
      Math.max(0, Math.abs(16 - y) - 10),
    ) < 6;
  png.data.set(
    hit ? [188, 247, 127, 255] : [16, 18, 21, inside ? 255 : 0],
    n * 4,
  );
}
fs.writeFileSync("assets/icon.png", PNG.sync.write(png));
