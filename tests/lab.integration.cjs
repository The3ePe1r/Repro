const { Lab, diff } = require("../desktop/lab.cjs");
const { defaults } = require("../desktop/schema.cjs");
const test = require("node:test"),
  assert = require("node:assert/strict");
test("cross-engine runtime, scanning, replay, visual and accessibility checks", async (t) => {
  const lab = new Lab();
  t.after(() => lab.close());
  const state = await lab.open(structuredClone(defaults));
  assert.deepEqual(
    state.map((s) => s.ready),
    [true, true, true],
  );
  assert.deepEqual(
    state.map((s) => s.issues.length),
    [1, 0, 0],
  );
  assert.match(state[0].issues[0].selector, /journal/);
  for (const s of lab.slots) {
    const snap = await lab.frame(s.id, true);
    assert.equal((await diff(snap, snap)).changed, 0);
    const issues = await lab.check(s.id);
    assert.equal(issues.filter((i) => i.kind === "Coverage").length, 0);
  }
  const r = await lab.scan(0, { from: 350, to: 425, step: 1 });
  assert.deepEqual(
    r.rows.map((x) => [x.start, x.end]),
    [[360, 414]],
  );
  assert.equal(lab.slots[0].page.viewportSize().width, 390);
  lab.record = true;
  await lab.action(0, { type: "click", selector: "main button" }, true);
  assert.equal(lab.steps.length, 1);
  assert.equal((await lab.replay(1, lab.steps)).ok, true);
  assert.equal(
    (await lab.replay(2, [{ type: "click", selector: ".absent" }])).failed,
    1,
  );
  await lab.stress(0, "rtl");
  assert.equal(
    await lab
      .slot(0)
      .page.evaluate(() => getComputedStyle(document.body).direction),
    "rtl",
  );
  await lab.stress(0, "reset");
  await lab.simulate(0, { mode: "500" });
  assert.equal(
    await lab.slot(0).page.evaluate(async () => (await fetch("/api")).status),
    500,
  );
  await lab.simulate(0, { mode: "normal" });
});
