const test = require("node:test"),
  assert = require("node:assert/strict");
const { collect, parameters } = require("../desktop/discovery.cjs");
test("group simultaneous suspects separately, split on clean samples", () => {
  const rows = [],
    profile = { engine: "webkit", locale: "fa-IR" };
  let active = new Map();
  for (const [n, ids] of [["a", "b"], ["b", "a"], [], ["a"]].entries()) {
    active = collect(
      rows,
      active,
      350 + n * 2,
      ids.map((selector) => ({ kind: "Clipped control", selector })),
      profile,
    );
  }
  assert.deepEqual(
    rows.map((r) => [r.issue.selector, r.start, r.end, r.count]),
    [
      ["a", 350, 352, 2],
      ["b", 350, 352, 2],
      ["a", 356, 356, 1],
    ],
  );
});
test("reject oversized sweeps and empty profiles", () => {
  const input = {
    engines: ["firefox"],
    locales: ["en-US"],
    range: { from: 320, to: 1200, step: 1 },
  };
  assert.throws(() => parameters.parse(input));
  assert.throws(() =>
    parameters.parse({
      ...input,
      engines: [],
      range: { from: 350, to: 370, step: 1 },
    }),
  );
});
