const test = require("node:test");
const assert = require("node:assert/strict");
const { ticket, submit, remote } = require("../desktop/connect.cjs");
const { render, exportTest } = require("../desktop/report.cjs");
const { recipe, defaults } = require("../desktop/schema.cjs");
const { Lab } = require("../desktop/lab.cjs");
for (const provider of ["GitHub", "GitLab", "Jira", "Linear"])
  test(provider + " issue request uses only fixed provider host", async () => {
    const input = {
      provider,
      project: "company/TEST",
      title: "Layout",
      body: "Checked",
      user: "test",
      token: "example",
    };
    const res = await submit(input, async (url, opts) => {
      assert.ok(
        [
          "api.github.com",
          "gitlab.com",
          "api.linear.app",
          "company.atlassian.net",
        ].includes(new URL(url).hostname),
      );
      assert.equal(opts.redirect, "error");
      assert.ok(opts.body.includes(input.body));
      assert.ok(!opts.body.includes("example"));
      return { ok: true, json: async () => ({ key: "OK" }) };
    });
    assert.equal(res, "OK");
    await assert.rejects(
      submit(input, async () => ({ ok: false, status: 403 })),
    );
  });
test("reject unknown adapters and insecure site aliases", () => {
  assert.throws(() =>
    ticket({
      provider: "Jira",
      token: "t",
      project: "domain.example/X",
      title: "Test",
      user: "u",
    }),
  );
  assert.throws(() =>
    ticket({ provider: "Other", token: "t", project: "ABC", title: "Test" }),
  );
  assert.equal(
    new URL(remote("test", "token")).hostname,
    "cdp.browserstack.com",
  );
});
test("redact confidential parts of a shared scenario", () => {
  const lab = new Lab();
  lab.cfg = recipe.parse({
    ...defaults,
    url: "https://example.com/a?token=hidden#other",
  });
  lab.steps = [{ type: "input", selector: "input", value: "written" }];
  const data = lab.dna();
  assert.equal(data.url, "https://example.com/a");
  assert.equal(data.steps[0].value, "");
  assert.ok(!exportTest(data).includes("written"));
});
test("safely encode report markup", () => {
  const html = render(
    { origin: "<img>", time: "now", views: [], events: [] },
    "html",
  );
  assert.ok(!html.includes("<img>"));
});
test("validate environment and limit workload", () => {
  for (const views of [
    [],
    Array(9).fill(defaults.views[0]),
    [{ ...defaults.views[0], width: 0 }],
  ])
    assert.throws(() => recipe.parse({ ...defaults, views }));
});
