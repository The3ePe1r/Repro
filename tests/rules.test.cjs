const test = require("node:test"),
  assert = require("node:assert/strict");
const { ranges, target } = require("../desktop/rules.cjs");
test("reject privileged schemes and credentials", () => {
  for (const s of [
    "file:///tmp/a",
    "javascript:void(0)",
    "https://user:pass@localhost",
    "data:,abc",
  ])
    assert.throws(() => target(s));
  assert.equal(
    target("http://localhost:5173/a").origin,
    "http://localhost:5173",
  );
});
test("split sampled ranges at passes and changed elements", () => {
  const points = ["a", "a", null, "a", "b"].map((selector, width) => ({
    width,
    issue: selector && { selector },
  }));
  assert.deepEqual(
    ranges(points).map((r) => [r.start, r.end]),
    [
      [0, 1],
      [3, 3],
      [4, 4],
    ],
  );
  assert.deepEqual(ranges([]), []);
});
