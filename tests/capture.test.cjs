const test = require("node:test"),
  assert = require("node:assert/strict");
const { readFileSync } = require("node:fs"),
  vm = require("node:vm");
const { decodeCapture } = require("../desktop/capture.cjs");
test("extension builds a reviewable profile with no query, fragment, form values or cookies", async () => {
  const url = new URL("https://example.test/product?token=private#secret"),
    controls = {};
  const context = vm.createContext({
    URL,
    Intl,
    matchMedia: () => ({ matches: false }),
    location: url,
    innerWidth: 390,
    innerHeight: 844,
    scrollY: 422,
    devicePixelRatio: 2,
    navigator: {
      userAgent: "Firefox/139",
      language: "fa-IR",
      maxTouchPoints: 1,
    },
    document: {
      documentElement: { scrollWidth: 460, scrollHeight: 1688 },
      cookie: "sensitive",
      querySelector: (k) => (controls[k] ??= {}),
    },
    browser: {
      tabs: { query: async () => [{ url: url.href, id: 1 }] },
      scripting: { executeScript: async ({ func }) => [{ result: func() }] },
    },
  });
  await vm.runInContext(readFileSync("extension/popup.js", "utf8"), context);
  const link = new URL(controls["#open"].href);
  assert.equal(link.hostname, "capture");
  assert.doesNotMatch(link.href, /private|secret|sensitive/);
  const { cfg, overflow } = decodeCapture(link.searchParams.get("data"));
  assert.equal(cfg.url, "https://example.test/product");
  assert.equal(cfg.views[0].engine, "firefox");
  assert.equal(cfg.steps[0].amount, 0.5);
  assert.equal(overflow, 70);
});

test("source hints stay within visible project files and old editor links expire", async (t) => {
  const { Sources } = require("../desktop/source.cjs");
  const fs = require("node:fs/promises"),
    path = require("node:path");
  const base = await fs.mkdtemp(
    path.join(require("node:os").tmpdir(), "repro-hints-"),
  );
  t.after(() => fs.rm(base, { recursive: true, force: true }));
  const root = path.join(base, "project");
  await fs.mkdir(root);
  for (const file of ["../outside.ts", ".hidden.ts", "view.tsx"])
    await fs.writeFile(path.join(root, file), "// file");
  const sources = new Sources(),
    info = {
      tag: "button",
      classes: [],
      fields: ["../outside.ts:1", ".hidden.ts:1", "view.tsx:1:2"],
    };
  const { results } = await sources.scan(root, info);
  assert.deepEqual(
    results.map((x) => x.relative),
    ["view.tsx"],
  );
  assert.match(await sources.editor(results[0].id), /view\.tsx:1:2$/);
  sources.clear();
  await assert.rejects(sources.editor(results[0].id));
});
