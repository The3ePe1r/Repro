const Zip = require("adm-zip"),
  fs = require("node:fs");
fs.mkdirSync("release", { recursive: true });
for (const browser of ["chrome", "firefox"]) {
  const config = {
    manifest_version: 3,
    name: "Repro Bug Capture",
    description: "Send the current site to your desktop test workspace.",
    version: "1.1.0",
    permissions: ["activeTab", "scripting"],
    action: { default_popup: "popup.html" },
  };
  if (browser === "firefox")
    config.browser_specific_settings = {
      gecko: {
        id: "repro@the3epe1r.github.io",
        data_collection_permissions: { required: ["none"] },
      },
    };
  const zip = new Zip();
  zip.addFile("manifest.json", Buffer.from(JSON.stringify(config, null, 2)));
  for (const f of ["popup.html", "popup.js"])
    zip.addLocalFile("extension/" + f);
  zip.writeZip("release/Repro-" + browser + ".zip");
}
