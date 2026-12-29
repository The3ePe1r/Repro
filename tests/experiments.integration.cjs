const test = require("node:test"),
  assert = require("node:assert/strict"),
  http = require("node:http"),
  fs = require("node:fs/promises"),
  os = require("node:os"),
  path = require("node:path");
const { Lab } = require("../desktop/lab.cjs"),
  { defaults } = require("../desktop/schema.cjs");
const { mock, Roles } = require("../desktop/experiments.cjs");
const { Sources, identify } = require("../desktop/source.cjs");
const { shot, lightweight } = require("../desktop/studio.cjs");
const { decodeCapture } = require("../desktop/capture.cjs");
const { firefox } = require("playwright");
test("Capture strips unsupported settings and validates origin", () => {
  const c = {
    version: 1,
    url: "https://example.test/",
    width: 414,
    height: 850,
    dpr: 2,
    engine: "firefox",
    locale: "fa-IR",
    timezone: "Asia/Tehran",
    touch: true,
    reduced: true,
    theme: "dark",
    overflow: 20,
    scroll: 0.75,
  };
  const { cfg } = decodeCapture(JSON.stringify(c));
  assert.equal(cfg.views[0].width, 414);
  assert.equal(cfg.steps[0].amount, 0.75);
  for (const v of [
    { url: "file:///tmp/test" },
    { url: "https://example.test/?secret=abc" },
    { cookie: "private" },
    { width: 99999 },
  ])
    assert.throws(() => decodeCapture(JSON.stringify({ ...c, ...v })));
});
test("API mocks, source lookup, role isolation and repeated memory measurements", async (t) => {
  let real = 0;
  const server = http.createServer((req, res) => {
    if (req.url.startsWith("/api")) {
      real++;
      res.end("live");
      return;
    }
    res.setHeader("Content-Type", "text/html");
    res.end(
      `<button id="grow" data-source="view.tsx:2:3" onclick="document.body.append(document.createElement('div'))">Grow</button><button id="other">Other</button><script>if(localStorage.role==="A")document.body.append(Object.assign(document.createElement('div'),{id:"admin",textContent:"Admin tools"}))</script>`,
    );
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const lab = new Lab(),
    roles = new Roles(() =>
      firefox.launch({ headless: !process.env.REPRO_TEST_HEADED }),
    );
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "repro-src-"));
  t.after(async () => {
    await roles.close();
    await lab.close();
    server.close();
    await fs.rm(dir, { recursive: true, force: true });
  });
  await lab.open({
    ...defaults,
    url: "http://127.0.0.1:" + server.address().port + "/",
    views: [defaults.views[0]],
  });
  const s = lab.slot(0),
    fetchAPI = () =>
      s.page.evaluate(async () => {
        const r = await fetch("/api?q=1");
        return [r.status, await r.text()];
      });
  mock(s, { path: "/api", method: "GET", status: 500, delay: 0, body: "{" });
  assert.deepEqual(await fetchAPI(), [500, "{"]);
  assert.equal(real, 0);
  mock(s, { path: "/api", method: "GET", status: 200, delay: 0, body: "" });
  assert.deepEqual(await fetchAPI(), [200, ""]);
  assert.equal(s.mock.hits, 1);
  mock(s, null);
  assert.deepEqual(await fetchAPI(), [200, "live"]);
  const sources = new Sources(),
    info = await s.page.locator("#grow").evaluate(identify);
  await fs.writeFile(
    path.join(dir, "view.tsx"),
    '// demo\n  <button id="grow"/>',
  );
  const { results } = await sources.scan(dir, info);
  assert.equal(results[0].reason, "Source metadata");
  assert.match(await sources.editor(results[0].id), /view.tsx:2:3$/);
  await assert.rejects(sources.editor("../../x"));
  await fs.unlink(path.join(dir, "view.tsx"));
  await assert.rejects(sources.editor(results[0].id));
  const { samples } = await lab.studio.run({
    tool: "memory",
    id: 0,
    iterations: 3,
    selector: "#grow",
  });
  assert.equal(samples.length, 4);
  assert.ok(samples[0].heap > 0);
  assert.equal(samples[3].elements - samples[0].elements, 3);
  assert.equal(await s.page.locator("div").count(), 0);
  await roles.open(s, "A");
  await roles.open(s, "B");
  await roles.roles.get("A").evaluate(() => (localStorage.role = "A"));
  const resultsAB = await roles.compare(s, "/", "#admin", shot, lightweight);
  assert.deepEqual(
    resultsAB.map((r) => r.visible),
    [true, false],
  );
  assert.ok(resultsAB.every((r) => r.image));
  await assert.rejects(
    roles.compare(s, "//other.invalid/", "", shot, lightweight),
  );
  await roles.close();
  assert.equal(roles.roles.size, 0);
});
