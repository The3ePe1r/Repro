const Zip = require("adm-zip"),
  fs = require("node:fs"),
  { PNG } = require("pngjs");
require("./assets.cjs");
const logo = PNG.sync.read(fs.readFileSync("assets/icon.png"));
function icon(size) {
  const out = new PNG({ width: size, height: size });
  const step = logo.width / size;
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const sums = [0, 0, 0, 0];
      for (let j = y * step; j < (y + 1) * step; j++)
        for (let i = x * step; i < (x + 1) * step; i++) {
          const pos = 4 * (j * logo.width + i);
          for (let c = 0; c < 4; c++) sums[c] += logo.data[pos + c];
        }
      out.data.set(
        sums.map((v) => Math.round(v / step ** 2)),
        4 * (y * size + x),
      );
    }
  return PNG.sync.write(out);
}
const sizes = [16, 32, 48, 64, 128];
const icons = Object.fromEntries(sizes.map((s) => [s, "icon-" + s + ".png"]));
const bundle = process.argv.includes("--bundle");
if (!bundle) fs.mkdirSync("release", { recursive: true });
for (const browser of ["chrome", "firefox"]) {
  const config = {
    manifest_version: 3,
    name: "Repro Bug Capture",
    description:
      "Capture a page’s viewport, scroll position and browser settings to help reproduce layout bugs in Repro.",
    version: "1.1.1",
    icons,
    permissions: ["activeTab", "scripting"],
    action: {
      default_title: "Repro Bug Capture",
      default_icon: icons,
      default_popup: "popup.html",
    },
    commands: {
      _execute_action: { suggested_key: { default: "Alt+Shift+U" } },
    },
  };
  if (browser === "firefox")
    config.browser_specific_settings = {
      gecko: {
        id: "repro@the3epe1r.github.io",
        strict_min_version: "142.0",
        data_collection_permissions: {
          required: ["browsingActivity", "websiteActivity"],
        },
      },
    };
  const zip = new Zip();
  zip.addFile("manifest.json", Buffer.from(JSON.stringify(config, null, 2)));
  for (const s of sizes) zip.addFile(icons[s], icon(s));
  for (const f of ["popup.html", "popup.js"])
    zip.addLocalFile("extension/" + f);
  if (bundle) zip.extractAllTo("dist/extensions/" + browser, true);
  else zip.writeZip("release/Repro-" + browser + ".zip");
}
