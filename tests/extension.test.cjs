const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { prepareExtension } = require("../desktop/extension.cjs");

test("setup only exports a selected bundle, survives upgrades and refuses unexpected paths", async (t) => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "repro-bundle-"));
  t.after(() => fs.rm(root, { force: true, recursive: true }));
  const home = path.join(root, "profile");
  await fs.mkdir(home);
  for (const name of ["chrome", "firefox"]) {
    const src = path.join(root, "dist", "extensions", name);
    await fs.mkdir(src, { recursive: true });
    for (const file of [
      "manifest.json",
      "popup.html",
      "popup.js",
      "icon-16.png",
    ])
      await fs.writeFile(path.join(src, file), name);
  }
  for (const browser of ["../", "", null, "__proto__", "safari"])
    await assert.rejects(prepareExtension(root, home, browser));
  assert.deepEqual(await fs.readdir(home), []);
  const folder = await prepareExtension(root, home, "chrome");
  assert.deepEqual(await fs.readdir(path.dirname(folder)), ["chrome"]);
  const manifest = path.join(folder, "manifest.json");
  await fs.writeFile(manifest, "old");
  assert.equal(await prepareExtension(root, home, "edge"), folder);
  assert.equal(await fs.readFile(manifest, "utf8"), "chrome");
  const other = await prepareExtension(root, home, "firefox");
  assert.equal(
    await fs.readFile(path.join(other, "manifest.json"), "utf8"),
    "firefox",
  );
  await fs.writeFile(
    path.join(root, "dist", "extensions", "chrome", "unexpected.txt"),
    "",
  );
  await assert.rejects(prepareExtension(root, home, "chrome"));
  await fs.unlink(
    path.join(root, "dist", "extensions", "chrome", "unexpected.txt"),
  );
  await fs.rm(folder, { recursive: true });
  await fs.symlink(
    other,
    folder,
    process.platform === "win32" ? "junction" : "dir",
  );
  await assert.rejects(
    prepareExtension(root, home, "chrome"),
    /Invalid extension folder|EEXIST/,
  );
});
