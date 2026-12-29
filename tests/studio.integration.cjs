const test = require("node:test"),
  assert = require("node:assert/strict"),
  http = require("node:http");
const { Lab } = require("../desktop/lab.cjs");
const { defaults } = require("../desktop/schema.cjs");
test("Studio compares isolated browser layouts, exercises pseudo states, stress and scroll metrics", async (t) => {
  const lab = new Lab();
  t.after(() => lab.close());
  await lab.open({
    ...defaults,
    views: defaults.views.map((v) => ({ ...v, width: 390, locale: "fa-IR" })),
  });
  const run = (tool, x = {}) => lab.studio.run({ tool, id: 0, ...x });
  const { captures, rows } = await run("compare");
  assert.equal(captures.length, 2);
  assert.ok(captures.every((c) => c.image && c.viewport[0] === 390));
  assert.ok(
    rows.some(
      (r) =>
        r.key === "#read-journal" && r.changes.some(([name]) => name === "w"),
    ),
  );
  assert.ok(captures[0].entries.some((n) => n.styles.display === "flex"));
  for (const state of ["hover", "focus", "active", "disabled"]) {
    const r = await run("states", { state, selector: "main button" });
    assert.equal(r.applies, true, state);
  }
  await assert.rejects(run("states", { selector: "button" }), /unique/);
  const changed = await run("stress", { mode: "long" });
  assert.notEqual(changed.before, changed.after);
  assert.equal(
    await lab.slot(0).page.locator("main button").isDisabled(),
    false,
  );
  const perf = await run("performance");
  assert.equal(perf.samples.length, 3);
  for (const s of perf.samples) {
    assert.ok(!s.error, s.engine);
    assert.ok(s.nodes > 1);
    assert.ok(s.resources >= 0);
  }
  await lab.studio.start(0);
  await lab.action(0, { type: "click", selector: "main button" }, false);
  assert.equal(lab.studio.info().frames.length, 2);
  assert.ok(!JSON.stringify(lab.studio.info()).includes("image"));
  assert.notEqual(lab.studio.tape[0].image, lab.studio.tape[1].image);
  await lab.action(0, { type: "click", selector: "footer button" }, false);
  assert.ok(
    lab.studio.info().frames[2].newIssues.some((i) => i.kind === "JavaScript"),
  );
  await lab.close();
  assert.equal(lab.studio.tape.length, 0);
});
test("Explorer follows bounded page links, detects issues and never requests blocked destinations", async (t) => {
  const seen = [],
    lab = new Lab();
  const server = http.createServer((req, res) => {
    seen.push(req.method + " " + req.url);
    res.setHeader("Content-Type", "text/html");
    if (req.url === "/redirect") {
      res.writeHead(302, { Location: "/escaped" });
      return res.end();
    }
    if (req.url === "/two")
      return res.end(
        '<a href="/deep">Deep</a><div style="width:900px">Huge</div>',
      );
    res.end(
      `<a href="/two">test</a><a href="/two#duplicate">same</a><a href="/redirect">redirect</a><a href="/logout">exit</a><a href="/order?session=secret">no</a><a href="https://outside.invalid/">other</a><button id="grow" onclick="document.body.style.width='3000px'">Grow</button><input value="private">`,
    );
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(async () => {
    await lab.close();
    server.close();
  });
  await lab.open({
    ...defaults,
    url: "http://127.0.0.1:" + server.address().port + "/",
    views: [defaults.views[0]],
  });
  const a = { tool: "explore", id: 0, limit: 4, depth: 1 };
  const { pages } = await lab.studio.run(a);
  assert.deepEqual(
    pages.map((p) => p.route),
    ["/", "/two", "/redirect"],
  );
  assert.ok(pages[1].issues.some((i) => i.kind === "Overflow"));
  assert.ok(pages[2].error);
  assert.ok(!seen.some((u) => /escaped|logout|deep|order/.test(u)));
  assert.equal((await lab.studio.run({ ...a, limit: 1 })).limited, true);
  await lab.studio.start(0);
  await lab.action(0, { type: "click", selector: "#grow" }, false);
  assert.ok(
    lab.studio.info().frames[1].newIssues.some((i) => i.kind === "Overflow"),
  );
  const pending = lab.studio.run(a);
  lab.studio.cancel();
  await assert.rejects(pending);
  assert.equal(lab.studio.controller, null);
});
