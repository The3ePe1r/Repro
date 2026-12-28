const test = require("node:test"),
  assert = require("node:assert/strict");
const { defaults } = require("../desktop/schema.cjs");
const { Lab } = require("../desktop/lab.cjs");
test("same-engine isolation, portable simulation and cancellation", async (t) => {
  const lab = new Lab();
  t.after(() => lab.close());
  await lab.open({
    ...defaults,
    views: [defaults.views[0], defaults.views[0]],
  });
  const a = lab.slot(0).page,
    b = lab.slot(1).page;
  await a.evaluate(() => localStorage.setItem("test", "a"));
  assert.equal(await b.evaluate(() => localStorage.getItem("test")), null);
  await lab.stress(0, "rtl");
  await lab.simulate(0, { mode: "429", filter: "/api" });
  const dna = lab.dna();
  assert.equal(dna.views[0].changes[0], "rtl");
  await lab.open(dna);
  const p = lab.slot(0).page;
  assert.equal(
    await p.evaluate(() => getComputedStyle(document.body).direction),
    "rtl",
  );
  assert.equal(await p.evaluate(async () => (await fetch("/api")).status), 429);
  lab.emit = (k, d) => {
    if (k === "progress" && d.width === 321) lab.stop = true;
  };
  const r = await lab.scan(0, { from: 320, to: 380, step: 1 });
  assert.ok(r.stopped);
  assert.equal(r.count, 2);
  assert.equal(p.viewportSize().width, 390);
});
