#!/usr/bin/env node
const fs = require("node:fs");
const { Lab } = require("./lab.cjs");
const { summary, render } = require("./report.cjs");
const { defaults, recipe } = require("./schema.cjs");
async function run() {
  const [url, ...args] = process.argv.slice(2);
  if (!url || url === "--help") {
    console.log(
      "repro demo | <url> | <recipe.json> [--scan 320:520:4] [--replay] [--format json|md|html] [--fail]",
    );
    return;
  }
  const opt = (key, fallback) =>
    args.includes(key) ? args[args.indexOf(key) + 1] : fallback;
  const cfg = recipe.parse(
    url.endsWith(".json") && !url.includes("://")
      ? JSON.parse(fs.readFileSync(url, "utf8"))
      : { ...defaults, url },
  );
  const lab = new Lab();
  try {
    const state = await lab.open(cfg);
    if (state.some((x) => !x.ready))
      throw Error("Engine unavailable. Run npm run browsers.");
    let replay = [];
    if (args.includes("--replay"))
      replay = await Promise.all(state.map((x) => lab.replay(x.id, cfg.steps)));
    await Promise.all(state.map((x) => lab.check(x.id)));
    const data = summary(lab);
    if (args.includes("--scan")) {
      const [from, to, step] = opt("--scan", "").split(":").map(Number);
      data.scan = await lab.scan(0, { from, to, step });
    }
    data.replay = replay.map(({ id, ok, failed }) => ({ id, ok, failed }));
    console.log(render(data, opt("--format", "json")));
    if (
      data.events.some((x) => x.kind === "Load error") ||
      (args.includes("--fail") &&
        (data.views.some((x) => x.issues.length) ||
          data.scan?.rows.length ||
          data.events.length))
    )
      process.exitCode = 1;
  } finally {
    await lab.close();
  }
}
run().catch((e) => {
  console.error(e.message);
  process.exitCode = 2;
});
