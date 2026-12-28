const test = require("node:test"),
  assert = require("node:assert/strict");
const fs = require("node:fs"),
  crypto = require("node:crypto"),
  Zip = require("adm-zip");
const { project, workflow } = require("../desktop/fresh-workflow.cjs");
const { remote, requestSchema, unpack } = require("../desktop/fresh.cjs");
const nonce = "d".repeat(32);
const form = {
  repo: "owner/repo",
  key: "fake_test_credential",
  approved: true,
  raw: "demo",
  machine: "linux",
  size: "phone",
};
const report = {
  token: nonce,
  platform: "linux",
  version: "1",
  size: "phone",
  status: 200,
  blocked: 0,
  failed: 0,
  errors: 0,
  overflow: 70,
  clipped: 0,
  empty: false,
  ms: 125,
  image: "/9j/AA==",
};
function artifact(data) {
  const z = new Zip();
  z.addFile("fresh.json", Buffer.from(JSON.stringify(data)));
  const bytes = z.toBuffer();
  return {
    bytes,
    digest: "sha256:" + crypto.createHash("sha256").update(bytes).digest("hex"),
  };
}
test("workflows fix the page, restrict the runner and do not pass user credentials", () => {
  assert.equal(
    workflow("demo"),
    fs
      .readFileSync(".github/workflows/repro-fresh.yml", "utf8")
      .replace(/\r\n/g, "\n"),
  );
  const app = workflow("http://localhost:5173/app");
  assert.match(app, /persist-credentials: false/);
  assert.match(app, /repro:serve/);
  const site = workflow("https://example.org/page");
  assert.doesNotMatch(
    site,
    /actions\/checkout|repro:serve|secrets\.|inputs.url/,
  );
  assert.match(site, /permissions: \{\}/);
  for (const raw of [
    "https://user:pass@example.org/",
    "https://example.org/?key=abc",
    "https://example.org/#token",
    "file:///tmp",
    "https://192.168.1.100/",
    "http://intranet",
    "http://localhost:22",
    "https://localhost:8443",
    "https://[::1]/",
  ])
    assert.throws(() => project(raw));
  for (const change of [
    { repo: "x/../y" },
    { approved: false },
    { machine: "self-hosted" },
    { size: "20000" },
  ])
    assert.equal(
      requestSchema.safeParse({ ...form, ...change }).success,
      false,
    );
});
test("bind report to the current operation, OS, viewport and digest", () => {
  const a = artifact(report);
  assert.deepEqual(unpack(a.bytes, a.digest, report), report);
  assert.throws(() => unpack(a.bytes, "bad", report));
  for (const x of [
    { token: "0".repeat(32) },
    { platform: "darwin" },
    { size: "desktop" },
  ])
    assert.throws(() => unpack(a.bytes, a.digest, { ...report, ...x }));
});
function github({
  source = workflow("demo"),
  location = "https://example.blob.core.windows.net/result",
  running = false,
} = {}) {
  const calls = [],
    a = artifact(report);
  const run = {
    display_title: "Fresh " + nonce,
    id: 7,
    status: running ? "in_progress" : "completed",
    conclusion: "success",
    created_at: "2026-01-01T00:00:00Z",
    head_sha: "aaaaaaaaa",
  };
  const request = async (url, opt) => {
    calls.push([url, opt.method]);
    if (url === location) {
      assert.equal(opt.headers, undefined);
      return new Response(a.bytes);
    }
    assert.equal(opt.headers.Authorization, "Bearer " + form.key);
    assert.ok(url.startsWith("https://api.github.com/repos/owner/repo"));
    if (url.endsWith("/repo")) return Response.json({ default_branch: "main" });
    if (url.includes("/contents/"))
      return Response.json({ content: Buffer.from(source).toString("base64") });
    if (url.endsWith("/dispatches")) {
      assert.deepEqual(JSON.parse(opt.body), {
        ref: "main",
        inputs: { machine: "linux", request: nonce, size: "phone" },
      });
      return new Response(null, { status: 204 });
    }
    if (url.includes("/runs?"))
      return Response.json({
        workflow_runs: [{ ...run, id: 9, display_title: "Fresh other" }, run],
      });
    if (url.endsWith("/7/jobs"))
      return Response.json({ jobs: [{ started_at: "2026-01-01T00:00:03Z" }] });
    if (url.endsWith("/7/artifacts"))
      return Response.json({
        artifacts: [{ name: "fresh", id: 8, digest: a.digest }],
      });
    if (url.endsWith("/8/zip"))
      return new Response(null, { status: 302, headers: { location } });
    if (url.endsWith("/7/cancel")) return new Response(null, { status: 202 });
    throw Error("Unexpected request");
  };
  return { request, calls };
}
test("finds only this run, measures queue and strips credentials on redirect", async () => {
  const { request } = github();
  const r = await remote(
    form,
    nonce,
    new AbortController().signal,
    () => {},
    request,
    async () => {},
  );
  assert.equal(r.queue, 3000);
  assert.equal(r.runId, 7);
  assert.equal(r.report.overflow, 70);
});
test("different configuration blocks dispatch and unexpected redirect is refused", async () => {
  const mock = github({ source: "unrelated" });
  const execute = (request) =>
    remote(
      form,
      nonce,
      new AbortController().signal,
      () => {},
      request,
      async () => {},
    );
  await assert.rejects(execute(mock.request), /target differ/);
  assert.equal(mock.calls.length, 2);
  await assert.rejects(
    execute(github({ location: "http://localhost:3000" }).request),
    /download address/,
  );
});
test("stop requests cancellation only for the correlated active run", async () => {
  const { request, calls } = github({ running: true }),
    ctl = new AbortController();
  await assert.rejects(
    remote(
      form,
      nonce,
      ctl.signal,
      (e) => {
        if (e.runId) ctl.abort();
      },
      request,
      async () => ctl.signal.throwIfAborted(),
    ),
  );
  assert.ok(calls.at(-1)[0].endsWith("/7/cancel"));
});
