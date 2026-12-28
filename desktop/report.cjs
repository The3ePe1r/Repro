const escape = (s) =>
  String(s).replace(/[&<>"']/g, (x) => "&#" + x.charCodeAt(0) + ";");
function summary(lab) {
  return {
    version: 1,
    time: new Date().toISOString(),
    origin: lab.cfg.url === "demo" ? "demo" : new URL(lab.cfg.url).origin,
    views: lab
      .state()
      .map(({ name, engine, version, width, height, ready, issues }) => ({
        name,
        engine,
        version,
        width,
        height,
        ready,
        issues,
      })),
    events: lab.logs
      .filter((x) =>
        [
          "Failure",
          "Error",
          "Load error",
          "Mismatch",
          "Step failed",
          "Crash",
        ].includes(x.kind),
      )
      .map(({ id, ms, kind }) => ({ id, ms, kind })),
  };
}
function render(data, format) {
  if (format === "json") return JSON.stringify(data, null, 2);
  const lines = ["# Repro · " + data.origin, data.time];
  for (const v of data.views) {
    lines.push(
      "## " +
        v.name +
        " · " +
        v.engine +
        " " +
        (v.version || "") +
        " · " +
        v.width +
        " × " +
        v.height,
    );
    lines.push(v.ready ? v.issues.length + " findings" : "Unavailable");
    for (const i of v.issues)
      lines.push(
        "- " +
          i.kind +
          " (" +
          i.confidence +
          ") · " +
          i.selector +
          " — " +
          i.detail,
      );
  }
  for (const x of data.events)
    lines.push("- View " + (x.id + 1) + " · " + x.ms + "ms · " + x.kind);
  if (format === "md")
    return lines.map((l) => l.replace(/[<>\[\]\\]/g, "")).join("\n\n");
  return (
    '<!doctype html><meta charset="utf-8"><title>Repro report</title><style>body{font:16px/1.6 system-ui;max-width:820px;margin:6vw auto;color:#192725;overflow-wrap:anywhere}h2{border-top:1px solid #ccc;padding-top:24px;color:#106854}</style>' +
    lines
      .map((l) =>
        l.startsWith("## ")
          ? "<h2>" + escape(l.slice(3)) + "</h2>"
          : l.startsWith("# ")
            ? "<h1>" + escape(l.slice(2)) + "</h1>"
            : "<p>" + escape(l) + "</p>",
      )
      .join("")
  );
}
function exportTest(cfg) {
  const lines = [
    "import {test, expect} from '@playwright/test';",
    "test('Repro scenario', async ({page}) => {",
    "  await page.goto(" +
      JSON.stringify(cfg.url === "demo" ? "http://localhost:3000" : cfg.url) +
      ");",
  ];
  for (const a of cfg.steps) {
    const locator =
      "page.locator(" + JSON.stringify("css=" + (a.selector || "")) + ")";
    const value = JSON.stringify(a.value || "");
    const code = {
      click: locator + ".click()",
      double: locator + ".dblclick()",
      hover: locator + ".hover()",
      assert: "expect(" + locator + ").toBeVisible()",
      input: locator + ".fill(" + value + ")",
      key: locator + ".press(" + value + ")",
      select: locator + ".selectOption(" + value + ")",
      wait: "page.waitForTimeout(" + (a.amount || 250) + ")",
      reload: "page.reload()",
      back: "page.goBack()",
      forward: "page.goForward()",
      scroll:
        "page.evaluate(()=>scrollTo(0,(document.documentElement.scrollHeight-innerHeight)*" +
        (a.amount || 0) +
        "))",
    };
    lines.push("  await " + code[a.type] + ";");
  }
  return lines.join("\n") + "\n});\n";
}
module.exports = { summary, render, exportTest };
