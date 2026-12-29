const test = require("node:test"),
  assert = require("node:assert/strict");
const { routeKey, diffTree } = require("../desktop/studio.cjs");
test("Explorer limits discovered links to safe paths on the selected origin", () => {
  const origin = "https://example.test";
  assert.equal(
    routeKey(origin + "/docs/index.html#title", origin),
    "/docs/index.html",
  );
  for (const path of [
    "/%6Cogout",
    "/admin/tools",
    "/delete-me",
    "/pay",
    "/file.zip",
    "/a?b",
    "//outside.test",
    "/a%2fcheckout",
    "/%256Cogout",
  ])
    assert.equal(routeKey(origin + path, origin), undefined, path);
  for (const url of [
    "data:image/png",
    "https://user@example.test/",
    "https://example.test:8080/",
    "http://example.test",
    "https://elsewhere.test",
  ])
    assert.equal(routeKey(url, origin), undefined);
});
test("DOM diff separates structure, geometry and computed styles", () => {
  const e = { key: "#a", styles: { color: "red" }, x: 1 };
  const rows = diffTree(
    { entries: [e, { key: "#b" }] },
    { entries: [{ ...e, x: 3, styles: { color: "green" } }, { key: "#c" }] },
  );
  assert.deepEqual(
    rows.map((r) => r.kind),
    ["changed", "removed", "added"],
  );
  assert.deepEqual(rows[0].changes, [
    ["x", 1, 3],
    ["color", "red", "green"],
  ]);
});
