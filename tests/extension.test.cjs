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

const {
  browserPage,
  launchSetup,
  launchOptions,
} = require("../desktop/extension-launch.cjs");
const { fileURLToPath } = require("node:url");

test("browser launch is restricted to fixed programs and argument arrays", () => {
  for (const bad of [
    "__proto__",
    "explorer.exe",
    "toString",
    ["chrome"],
    null,
  ]) {
    assert.throws(() => browserPage(bad));
    assert.throws(() => launchOptions(bad, "x"));
  }
  const win = launchOptions("edge", "file:///guide", "win32", {
    ProgramFiles: "C:\\Program Files",
    LOCALAPPDATA: "relative",
  });
  assert.deepEqual(win, [
    [
      "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
      ["file:///guide"],
    ],
  ]);
  assert.deepEqual(launchOptions("chrome", "file:///test", "darwin"), [
    ["/usr/bin/open", ["-b", "com.google.Chrome", "file:///test"]],
  ]);
  assert.deepEqual(
    launchOptions("firefox", browserPage("firefox"), "linux")[0],
    ["/usr/bin/firefox", ["-url", "about:debugging#/runtime/this-firefox"]],
  );
});
test("guided setup copies only the local path and retains a manual fallback", async (t) => {
  const appRoot = await fs.mkdtemp(path.join(os.tmpdir(), "repro guide #"));
  t.after(() => fs.rm(appRoot, { force: true, recursive: true }));
  await fs.mkdir(path.join(appRoot, "desktop"));
  await fs.copyFile(
    path.resolve(__dirname, "../desktop/extension-guide.html"),
    path.join(appRoot, "desktop", "extension-guide.html"),
  );
  for (const variant of ["chrome", "firefox"]) {
    const dir = path.join(appRoot, "dist", "extensions", variant);
    await fs.mkdir(dir, { recursive: true });
    for (const name of ["manifest.json", "popup.js", "popup.html"])
      await fs.writeFile(path.join(dir, name), "test");
  }
  for (const browser of ["chrome", "edge", "firefox"]) {
    let copied, target;
    const opts = {
      appRoot,
      userData: appRoot,
      browser,
      fa: browser === "edge",
      clipboard: {
        writeText(v) {
          copied = v;
        },
      },
    };
    const res = await launchSetup(opts, (bin, args) => {
      target = args.at(-1);
      return true;
    });
    assert.equal(res.launched, true);
    assert.equal(copied, res.address);
    if (browser === "firefox") {
      assert.equal(target, "about:debugging#/runtime/this-firefox");
      assert.equal(path.basename(copied), "manifest.json");
    } else {
      const guide = await fs.readFile(fileURLToPath(target), "utf8");
      assert.ok(guide.includes(browserPage(browser)));
      assert.ok(
        guide.includes(opts.fa ? 'lang="fa" dir="rtl"' : 'lang="en" dir="ltr"'),
      );
      assert.doesNotMatch(guide, /BROWSER_NAME|BROWSER_URL|<script/);
      assert.ok(!guide.includes(appRoot));
    }
    const missing = await launchSetup(
      {
        ...opts,
        clipboard: {
          writeText() {
            throw Error("Unavailable");
          },
        },
      },
      () => false,
    );
    assert.equal(missing.launched, false);
    assert.equal(missing.copied, false);
    assert.equal(missing.address, copied);
  }
});
