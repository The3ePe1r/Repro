const { generateTest } = require("./discovery.cjs");

// Embedded verbatim in the workflow. A failed build, missing element or timeout
// cannot establish a boundary. Verify both endpoints before narrowing the range.
async function locate(commits, check) {
  if (commits.length < 2) throw Error("Choose different good and bad commits");
  let lo = 0,
    hi = commits.length - 1;
  const tested = new Map();
  async function fails(i) {
    if (!tested.has(i)) {
      const code = await check(commits[i]);
      if (code !== 0 && code !== 1)
        throw Error("Inconclusive at " + commits[i]);
      tested.set(i, code);
    }
    return tested.get(i) === 1;
  }
  if (await fails(lo)) throw Error("Expected the good revision to pass");
  if (!(await fails(hi))) throw Error("Expected the bad revision to fail");
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (await fails(mid)) hi = mid;
    else lo = mid;
  }
  return { firstBad: commits[hi], lastGood: commits[lo], tests: tested.size };
}
async function status(head, parent, check) {
  const now = await check(head);
  if (now === 0) return "clear";
  if (now !== 1 || !parent) return "incomplete";
  const before = await check(parent);
  return before === 0 ? "new" : before === 1 ? "existing" : "incomplete";
}
async function driver(config, locate, status) {
  const fs = require("node:fs"),
    path = require("node:path"),
    { spawn, execFileSync } = require("node:child_process");
  const root = process.cwd();
  if (
    !fs.statSync("project/.git").isDirectory() ||
    !process.env.GITHUB_STEP_SUMMARY
  )
    throw Error("Run in a disposable Actions checkout");
  const git = (...args) =>
    execFileSync("git", args, {
      cwd: "project",
      encoding: "utf8",
      timeout: 30000,
      maxBuffer: 16000000,
    }).trim();
  const write = (text) => {
    console.log(text);
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + "\n\n");
  };
  const sha = (raw) => {
    if (!/^[a-f0-9]{7,40}$/i.test(raw))
      throw Error("Expected a Git commit SHA");
    return git("rev-parse", "--verify", raw + "^{commit}");
  };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const check = async (rev) => {
    let server;
    const url = "http://127.0.0.1:4173" + config.pathname;
    function stop(child) {
      if (child?.pid)
        try {
          process.kill(-child.pid, "SIGKILL");
        } catch {}
    }
    const command = (name, args) =>
      spawn(name, args, {
        cwd: "project",
        detached: true,
        stdio: "inherit",
        env: { ...process.env, PORT: "4173", REPRO_URL: url },
      });
    const run = (child, ms) =>
      new Promise((res, rej) => {
        const timer = setTimeout(() => {
          stop(child);
          rej(Error("Command timed out"));
        }, ms);
        child.once("error", (e) => {
          clearTimeout(timer);
          rej(e);
        });
        child.once("exit", (code, signal) => {
          clearTimeout(timer);
          stop(child);
          res(signal ? 2 : code);
        });
      });
    try {
      // This checkout is disposable and belongs to the Actions job.
      git("checkout", "--detach", "--force", rev);
      git("clean", "-ffdx");
      if (config.demo) {
        const page = fs.readFileSync("project/desktop/demo.html");
        const http = require("node:http");
        server = http.createServer((req, res) => {
          res.setHeader("Content-Type", "text/html; charset=utf-8");
          res.end(page);
        });
        await new Promise((ok, fail) =>
          server.once("error", fail).listen(4173, "127.0.0.1", ok),
        );
      } else {
        if (
          (await run(
            command("npm", ["ci", "--no-audit", "--no-fund"]),
            180000,
          )) !== 0
        )
          throw Error("npm ci failed");
        server = command("npm", ["run", "repro:serve"]);
      }
      let ready = false;
      for (let i = 0; i < 60; i++) {
        if (server.exitCode != null) throw Error("Local server stopped");
        try {
          const r = await fetch(url, {
            redirect: "error",
            signal: AbortSignal.timeout(1000),
          });
          await r.body?.cancel();
          if (r.ok) {
            ready = true;
            break;
          }
        } catch {}
        await wait(750);
      }
      if (!ready) throw Error("Local site did not start");
      const code = await run(
        command(process.execPath, [path.join(root, "probe.cjs")]),
        150000,
      );
      write(
        "• " +
          rev +
          " — " +
          (code === 0 ? "Passed" : code === 1 ? "Reproduced" : "Incomplete"),
      );
      return code;
    } finally {
      if (config.demo) server?.close();
      else stop(server);
    }
  };
  const { GOOD, BAD, GITHUB_SHA } = process.env;
  if (GOOD || BAD) {
    const good = sha(GOOD),
      bad = sha(BAD);
    const list = git(
      "rev-list",
      "--first-parent",
      "--max-count=4097",
      bad,
    ).split("\n");
    const n = list.indexOf(good);
    if (n < 1 || n > 4095)
      throw Error("Good must be within 4095 first-parent steps of bad");
    const r = await locate(list.slice(0, n + 1).reverse(), check);
    write(
      "## First failing commit (assuming one transition)\n\n" +
        r.firstBad +
        "\n\nLast passing parent: " +
        r.lastGood +
        "\n\nChecks: " +
        r.tests,
    );
  } else {
    const head = sha(GITHUB_SHA);
    const before = process.env.BEFORE;
    const revisions = [head];
    if (before && !/^0+$/.test(before)) {
      const base = sha(before);
      const history = git(
        "rev-list",
        "--first-parent",
        "--max-count=4097",
        head,
      ).split("\n");
      const n = history.indexOf(base);
      if (n < 1 || n > 4095)
        throw Error("Inconclusive push range. Run Radar manually for the tip.");
      revisions.splice(0, 1, ...history.slice(0, n).reverse());
    }
    const results = new Map();
    const cached = async (rev) => {
      if (!results.has(rev)) results.set(rev, await check(rev));
      return results.get(rev);
    };
    for (const rev of revisions) {
      const parent = git("rev-list", "--parents", "-n", "1", rev).split(" ")[1];
      const verdict = await status(rev, parent, cached);
      write("## Regression Radar — " + verdict + " · " + rev);
      if (verdict === "new") process.exitCode = 1;
      if (verdict === "incomplete" && !process.exitCode) process.exitCode = 2;
    }
  }
}
function historyWorkflow({ row, url, html }) {
  const demo = !!html,
    pathname = demo ? "/" : new URL(url).pathname;
  if (!pathname.startsWith("/") || pathname.startsWith("//"))
    throw Error("Choose a local route");
  const test = generateTest(row, "http://127.0.0.1:4173" + pathname, null);
  const config = { demo, pathname };
  if ((test + pathname).includes("${{"))
    throw Error("Workflow expressions are not allowed in page data");
  const setup = [
    "const config=" + JSON.stringify(config),
    "require('fs').writeFileSync('probe.cjs'," + JSON.stringify(test) + ")",
    locate.toString(),
    status.toString(),
    driver.toString(),
    "driver(config,locate,status).catch(e=>{console.error(e.message);process.exitCode=2})",
  ]
    .join("\n")
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => "          " + line)
    .join("\n");
  return `# Repro checks one finding. Only use in repositories with trusted authors.
name: Repro Regression Radar
on:
  push:
    branches: ['**']
  workflow_dispatch:
    inputs:
      good:
        description: Known passing commit SHA (leave both blank for Radar)
        type: string
      bad:
        description: Known failing commit SHA
        type: string
permissions:
  contents: read
jobs:
  layout:
    runs-on: ubuntu-24.04
    timeout-minutes: 35
    steps:
      - uses: actions/checkout@v4
        with:
          path: project
          fetch-depth: 0
          persist-credentials: false
      - uses: actions/setup-node@v4
        with:
          node-version: 24
      - run: npm install --ignore-scripts --no-audit --no-fund playwright@1.66.1
      - run: npx playwright install --with-deps ${row.profile.engine}
      - name: Check revisions
        env:
          BEFORE: ${"${{ github.event.before }}"}
          GOOD: ${"${{ inputs.good }}"}
          BAD: ${"${{ inputs.bad }}"}
        run: |
          node <<'REPRO_CHECK'
${setup}
          REPRO_CHECK
`;
}
module.exports = { historyWorkflow, driver, locate, status };
