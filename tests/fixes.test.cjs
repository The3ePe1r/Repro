const test = require("node:test");
const assert = require("node:assert/strict");
const {
  catalog,
  sources,
  validateEdit,
  patch,
} = require("../desktop/detective.cjs");
const { historyWorkflow, locate, status } = require("../desktop/history.cjs");
const { DeviceBridge } = require("../desktop/bridge.cjs");
const { SourceMapGenerator } = require("source-map-js");
const { applyPatch } = require("diff");
const { execFileSync } = require("node:child_process");
const {
  readFileSync,
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  rmSync,
} = require("node:fs");
const { join } = require("node:path");
const { tmpdir } = require("node:os");
test("a demo CSS change produces a narrowly scoped, applicable patch", (t) => {
  const html = readFileSync("desktop/demo.html", "utf8");
  const row = catalog(sources(html, "desktop/demo.html", [])).find(
    (r) => r.value === "96px",
  );
  assert.equal(row.line, html.split("width: 96px;")[0].split("\n").length);
  assert.equal(row.selector, "#read-journal:lang(fa)");
  assert.equal(row.contexts.length, 2);
  const diff = patch(row, "auto", row.file);
  assert.equal(
    applyPatch(html, diff),
    html.replace("width: 96px;", "width: auto;"),
  );
  const cwd = mkdtempSync(join(tmpdir(), "repro-patch-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, "desktop"));
  writeFileSync(join(cwd, "desktop/demo.html"), html.replace(/\r\n/g, "\n"));
  execFileSync("git", ["apply", "--check", "-"], {
    cwd,
    input: diff.replace(/\r\n/g, "\n"),
  });
  for (const unsafe of [
    "../out.css",
    "/outside.css",
    "x/../../a.css",
    "demo.css\nother",
    ".git/config",
    "C:\\bad.css",
  ])
    assert.throws(() => patch(row, "auto", unsafe));
});
test("source map location is a hint, patch targets the exact served declaration", () => {
  const map = new SourceMapGenerator({ file: "app.css" });
  map.addMapping({
    source: "src/header.scss",
    generated: { line: 1, column: 3 },
    original: { line: 77, column: 2 },
  });
  const css =
    ".a{width:3px!important}/*# sourceMappingURL=data:application/json;base64," +
    Buffer.from(map.toString()).toString("base64") +
    " */";
  const [row] = catalog(
    sources("", "index.html", [
      { url: "https://site.test/app.css?v=1", text: css },
    ]),
  );
  assert.equal(row.file, "app.css");
  assert.equal(row.original, "src/header.scss:77");
  assert.equal(
    applyPatch(css, patch(row, "auto", row.file)),
    css.replace("3px", "auto"),
  );
});
test("sandbox permits simple content and rejects active HTML and injected declarations", () => {
  validateEdit({ html: "<strong dir='rtl'>ریپرو</strong>" });
  validateEdit({ property: "width", value: "calc(100% - 1rem)" });
  for (const html of [
    "<script>run()</script>",
    "<img src=x>",
    "<span onclick='test()'>go</span>",
    "<iframe></iframe>",
    "<style>div{}</style>",
  ])
    assert.throws(() => validateEdit({ html }));
  for (const value of [
    "auto;display:none",
    "url(test)",
    "</style>",
    "12px\nnew",
  ])
    assert.throws(() => validateEdit({ property: "width", value }));
});
test("bisect verifies boundaries, narrows a monotonic history and stops on unknown", async () => {
  const commits = Array.from({ length: 200 }, (_, i) => i);
  const result = await locate(commits, async (i) => Number(i >= 121));
  assert.equal(result.firstBad, 121);
  assert.equal(result.lastGood, 120);
  assert.ok(result.tests <= 10);
  await assert.rejects(
    locate([0, 2, 1], async (i) => i),
    /Inconclusive/,
  );
  await assert.rejects(
    locate([1, 1], async (i) => i),
    /good revision/,
  );
  await assert.rejects(
    locate([0, 0], async (i) => i),
    /bad revision/,
  );
  for (const [a, b, v] of [
    [0, 0, "clear"],
    [1, 0, "new"],
    [1, 1, "existing"],
    [2, 0, "incomplete"],
    [1, 2, "incomplete"],
  ])
    assert.equal(
      await status("tip", "base", async (c) => (c === "tip" ? a : b)),
      v,
    );
});
test("workflow fixes its check and route and never includes URL parameters", () => {
  const row = {
    issue: { selector: "#buy", kind: "Clipped control" },
    start: 375,
    end: 389,
    profile: { engine: "webkit", locale: "fa-IR", height: 844, step: 1 },
  };
  const yaml = historyWorkflow({
    row,
    url: "https://example.test/shop?token=hidden#sku",
  });
  assert.match(yaml, /persist-credentials: false/);
  assert.match(yaml, /127\.0\.0\.1:4173\/shop/);
  assert.doesNotMatch(yaml, /token=hidden|example\.test|pull_request_target/);
  assert.doesNotThrow(
    () =>
      new Function(
        yaml
          .split("node <<'REPRO_CHECK'\n")[1]
          .split("\n          REPRO_CHECK")[0],
      ),
  );
  row.issue.selector = "${{ secrets.X }}";
  assert.throws(() => historyWorkflow({ row, url: "https://example.test/" }));
});
test("Android bridge requires a listed device and consent, closes only the capture", async () => {
  let launched = 0,
    closed = 0;
  const device = {
    model: () => "Test phone",
    serial: () => "secret",
    close: async () => closed++,
    launchBrowser: async (opts) => {
      assert.equal(opts.viewport, null);
      launched++;
      return {
        close: async () => closed++,
        newPage: async () => ({
          route: async () => {},
          routeWebSocket: async () => {},
          goto: async () => ({ ok: () => true, status: () => 200 }),
          url: () => "https://example.test/",
          screenshot: async () => Buffer.from("img"),
          evaluate: async (f) =>
            f.name === "inspect"
              ? { issues: [] }
              : f.toString().includes("devicePixelRatio")
                ? [393, 850, 3]
                : [],
          close: async () => closed++,
        }),
      };
    },
  };
  const bridge = new DeviceBridge({
    devices: async (options) => {
      assert.equal(options.omitDriverInstall, true);
      return [device];
    },
  });
  const [entry] = await bridge.list();
  assert.ok(!JSON.stringify(entry).includes("secret"));
  const args = { id: entry.id, raw: "https://example.test/" };
  await assert.rejects(bridge.capture(args));
  await assert.rejects(
    bridge.capture({ ...args, approved: true, raw: args.raw + "?token=x" }),
  );
  assert.equal(launched, 0);
  const result = await bridge.capture({ ...args, approved: true });
  assert.equal(launched, 1);
  assert.deepEqual(result.viewport, [393, 850, 3]);
  assert.equal(closed, 3);
  await assert.rejects(bridge.capture({ ...args, approved: true }));
});
