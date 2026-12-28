const test = require("node:test");
const assert = require("node:assert/strict");
const { Discovery } = require("../desktop/discovery.cjs");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const http = require("node:http");
const run = promisify(execFile);
const options = {
  range: { from: 374, to: 413, step: 1 },
  engines: ["chromium", "firefox", "webkit"],
  locales: ["en-US", "fa-IR"],
};
test("isolates the Persian Firefox control and rechecks the reported width", async () => {
  const d = new Discovery();
  const result = await d.run("demo", options);
  assert.equal(result.done, 240, JSON.stringify(result.coverage));
  const clipped = result.rows.filter(
    (r) => r.issue.selector === "button#read-journal",
  );
  assert.deepEqual(
    clipped.map((r) => [
      r.profile.engine,
      r.profile.locale,
      r.start,
      r.end,
      r.count,
    ]),
    [["firefox", "fa-IR", 375, 412, 38]],
  );
  const finding = clipped[0];
  assert.deepEqual([finding.affected, finding.checked], [1, 6]);
  assert.equal(finding.issue.elementLanguage, "fa");
  const evidence = await d.replay(finding.id, 390, true);
  assert.ok(evidence.image.startsWith("iVBOR"));
  assert.equal(evidence.reproduced, true);
  assert.equal(evidence.metrics.direction, "rtl");
  await assert.rejects(d.replay(finding.id, 374, true), /sampled width/);
  d.reset();
  assert.throws(() => d.test(finding.id), /new scan/);
});
test("generated standalone check fails before the fix and passes after it", async (t) => {
  let broken = true;
  const server = http.createServer((req, res) => {
    res.setHeader("Content-Type", "text/html");
    if (req.url === "/failed") {
      res.writeHead(503);
      res.end();
      return;
    }
    res.end(
      "<!doctype html><style>body{margin:0}#wide{height:20px;width:" +
        (broken ? "450px" : "100%") +
        '}</style><div id="wide"></div>',
    );
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port;
  const d = new Discovery();
  const conf = {
    engines: ["chromium"],
    locales: ["fa-IR"],
    range: { from: 350, to: 360, step: 5 },
  };
  const result = await d.run(url + "/?secret=private", conf);
  const row = result.rows[0];
  assert.equal(row.count, 3);
  const script = d.test(row.id);
  assert.ok(!script.includes("secret=private"));
  // Use stdin so long generated programs work on Windows too.
  function execute() {
    const command = run(process.execPath, ["-"], {
      env: { ...process.env, REPRO_URL: url },
    });
    command.child.stdin.end(script);
    return command;
  }
  await assert.rejects(
    execute(),
    (e) => e.code === 1 && e.stderr.includes("Page overflow"),
  );
  broken = false;
  assert.match((await execute()).stdout, /Passed/);
  assert.equal((await d.replay(row.id, 355, false)).reproduced, false);
  const failed = await d.run(url + "/failed", conf);
  assert.equal(failed.done, 0);
  assert.match(failed.coverage[0].error, /503/);
});
