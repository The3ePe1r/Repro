const { test } = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const { Fresh } = require("../desktop/fresh.cjs");
test("a new process forgets previous storage and only loads the approved origin", async (t) => {
  let otherHits = 0;
  const listen = async (fn) => {
    const server = http.createServer(fn);
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    t.after(() => server.close());
    return "http://127.0.0.1:" + server.address().port;
  };
  const other = await listen((req, res) => {
    otherHits++;
    res.end("outside");
  });
  const raw = await listen((req, res) => {
    if (req.url === "/redirect") {
      res.writeHead(302, { Location: other });
      res.end();
      return;
    }
    res.setHeader("Content-Type", "text/html");
    res.end(
      '<!doctype html><body style="margin:0"><div id="box" style="height:50px;width:460px">Hello</div><script>if(localStorage.seen||document.cookie)box.style.width="10px";localStorage.seen="yes";document.cookie="demo=1";</script><img src="' +
        other +
        '/image"><img src="/redirect"></body>',
    );
  });
  const fresh = new Fresh(() => {});
  for (let i = 0; i < 2; i++) {
    const r = await fresh.preview({ raw, size: "phone" });
    assert.equal(r.overflow, 70);
    assert.equal(r.status, 200);
    assert.ok(r.failed > 0);
    assert.equal(otherHits, 0);
  }
});
