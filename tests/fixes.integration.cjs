const test = require("node:test");
const assert = require("node:assert/strict");
const { Sandbox } = require("../desktop/detective.cjs");
const { readFileSync } = require("node:fs");
const http = require("node:http");
test("CSS Detective finds the demo Firefox rule and compares all three browsers without editing the project", async () => {
  const sandbox = new Sandbox();
  const html = readFileSync("desktop/demo.html", "utf8");
  const data = await sandbox.inspect({
    selector: "button#read-journal",
    width: 375,
    url: "https://folio.invalid/",
    html,
    profile: { engine: "firefox", locale: "fa-IR", height: 844 },
  });
  const rule = data.rows.find((r) => r.property === "width");
  assert.ok(rule.gain > 0);
  assert.equal(rule.value, "96px");
  const input = {
    session: data.id,
    key: rule.key,
    value: "auto",
    path: rule.file,
  };
  const result = await sandbox.compare(input);
  assert.equal(result.length, 3);
  for (const r of result) {
    assert.equal(r.error, undefined);
    assert.equal(r.after.clip, 0);
    assert.ok(r.image.length > 100);
    assert.equal(r.applied, r.engine === "firefox");
  }
  assert.ok(result[1].before.clip > 0);
  assert.match(sandbox.patch(input), /\+ +width: auto/);
  assert.equal(readFileSync("desktop/demo.html", "utf8"), html);
  sandbox.reset();
  assert.throws(() => sandbox.patch(input));
});
test("same-origin external CSS, inactive media, safe markup and temporary styles", async (t) => {
  const server = http.createServer((req, res) => {
    if (req.url === "/main.css?v=123") {
      res.setHeader("Content-Type", "text/css");
      return res.end(
        "@media(max-width:300px){#a{width: 30px}}\n#a {width: 70px;overflow: hidden;white-space: nowrap;}",
      );
    }
    res.setHeader("Content-Type", "text/html");
    res.end(
      '<link rel="stylesheet" href="/main.css?v=123"><button id="a">An extremely long label that cannot fit</button>',
    );
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  const s = new Sandbox();
  const data = await s.inspect({
    selector: "#a",
    width: 390,
    url: "http://127.0.0.1:" + server.address().port + "/",
    profile: { engine: "chromium", locale: "en-US", height: 844 },
  });
  const w = data.rows.filter((r) => r.property === "width");
  assert.equal(w.length, 1);
  assert.equal(w[0].file, "main.css");
  assert.equal(w[0].line, 2);
  const results = await s.compare({
    session: data.id,
    property: "width",
    value: "110px",
    html: "<b>Buy</b>",
  });
  for (const r of results) {
    assert.equal(r.error, undefined);
    assert.equal(r.after.width, 110);
    assert.equal(r.after.clip, 0);
  }
});
