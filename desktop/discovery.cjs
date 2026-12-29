const { z } = require("zod");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { randomUUID } = require("node:crypto");
const { target } = require("./rules.cjs");
const { scan } = require("./schema.cjs");
const pw = require("playwright");

const parameters = z
  .object({
    range: scan,
    engines: z
      .array(z.enum(["chromium", "firefox", "webkit"]))
      .min(1)
      .max(3),
    locales: z
      .array(z.enum(["en-US", "fa-IR"]))
      .min(1)
      .max(2),
  })
  .refine(
    ({ range }) => Math.floor((range.to - range.from) / range.step) < 600,
    "Use at most 600 widths per environment.",
  );
const demo = () => readFileSync(join(__dirname, "demo.html"), "utf8");

// These functions are self-contained so the exported regression check runs the same probe.
async function openPage(browser, url, html, profile, width, observe) {
  const context = await browser.newContext({
    viewport: { width, height: profile.height },
    locale: profile.locale,
    timezoneId: "UTC",
    reducedMotion: "reduce",
    serviceWorkers: "block",
    acceptDownloads: false,
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    if (observe) observe(page);
    const origin = new URL(url).origin;
    context.on("page", (other) => {
      if (other !== page) other.close().catch(() => {});
    });
    await context.route("**/*", async (route) => {
      const req = route.request();
      if (
        !["GET", "HEAD", "OPTIONS"].includes(req.method()) ||
        (req.isNavigationRequest() && new URL(req.url()).origin !== origin)
      )
        return route.abort();
      if (html && req.isNavigationRequest() && req.url() === url)
        return route.fulfill({ contentType: "text/html", body: html });
      return route.continue();
    });
    const response = await page.goto(url, {
      waitUntil: "load",
      timeout: 15000,
    });
    if (!response?.ok() || new URL(page.url()).origin !== origin)
      throw Error(
        "Expected page did not load. HTTP " + (response?.status() ?? "unknown"),
      );
    if (!/html/i.test(response.headers()["content-type"] || ""))
      throw Error("Expected an HTML page");
    await page.evaluate(() =>
      Promise.race([
        document.fonts.ready.then(() => true),
        new Promise((r) => setTimeout(() => r(false), 1500)),
      ]),
    );
    return page;
  } catch (error) {
    await context.close().catch(() => {});
    throw error;
  }
}
async function measure(expected) {
  await new Promise((resolve) => {
    const id = setTimeout(resolve, 400);
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        clearTimeout(id);
        resolve();
      }),
    );
  });
  const root = document.documentElement;
  if (innerWidth !== expected || !document.body || !root.clientWidth)
    throw Error("Unexpected viewport or missing document");
  const rtl = getComputedStyle(root).direction === "rtl";
  const limit = root.clientWidth;
  const problems = [];
  function path(el) {
    const parts = [];
    while (el && el !== root) {
      if (
        el.id &&
        document.querySelectorAll("#" + CSS.escape(el.id)).length === 1
      ) {
        parts.unshift(el.localName + "#" + CSS.escape(el.id));
        break;
      }
      const index =
        Array.prototype.indexOf.call(el.parentElement.children, el) + 1;
      parts.unshift(el.localName + ":nth-child(" + index + ")");
      el = el.parentElement;
    }
    return parts.join(" > ") || "html";
  }
  const evidence = (kind, el, delta) => {
    const r = el.getBoundingClientRect();
    return {
      kind,
      selector: path(el),
      excess: Math.round(delta),
      box: Math.round(r.width),
      parent: el.parentElement?.clientWidth || limit,
      language: root.lang || "unspecified",
      direction: rtl ? "rtl" : "ltr",
      elementLanguage: el.closest("[lang]")?.lang || "unspecified",
      elementDirection: getComputedStyle(el).direction,
    };
  };
  if (root.scrollWidth > limit + 1) {
    let found = root,
      best = 1;
    for (const el of document.querySelectorAll("body *")) {
      const r = el.getBoundingClientRect();
      const over = rtl ? -(r.left + scrollX) : r.right + scrollX - limit;
      if (
        !r.width ||
        !r.height ||
        over <= best ||
        getComputedStyle(el).position === "fixed"
      )
        continue;
      let p = el.parentElement;
      while (
        p &&
        p !== document.body &&
        getComputedStyle(p).overflowX === "visible"
      )
        p = p.parentElement;
      if (p && p !== document.body) continue;
      best = over;
      found = el;
    }
    problems.push(evidence("Page overflow", found, root.scrollWidth - limit));
  }
  for (const el of document.querySelectorAll("button,a[href],[role=button]")) {
    if (!el.clientWidth || !el.clientHeight || !el.textContent.trim()) continue;
    const css = getComputedStyle(el);
    if (css.visibility === "hidden" || css.textOverflow === "ellipsis")
      continue;
    const cutX = ["hidden", "clip"].includes(css.overflowX)
      ? el.scrollWidth - el.clientWidth
      : 0;
    const cutY = ["hidden", "clip"].includes(css.overflowY)
      ? el.scrollHeight - el.clientHeight
      : 0;
    if (Math.max(cutX, cutY) > 1)
      problems.push(evidence("Clipped control", el, Math.max(cutX, cutY)));
  }
  return problems;
}
async function probe(page, width, profile) {
  await page.setViewportSize({ width, height: profile.height });
  return page.evaluate(measure, width);
}
function collect(rows, current, width, problems, profile) {
  const next = new Map();
  for (const issue of problems) {
    const key = JSON.stringify([
      issue.kind,
      issue.selector,
      issue.direction,
      issue.language,
    ]);
    let row = current.get(key);
    if (!row) {
      row = { profile, issue, start: width, end: width, count: 0 };
      rows.push(row);
    }
    row.end = width;
    row.count++;
    next.set(key, row);
  }
  return next;
}
function generateTest(finding, url, html) {
  const { profile, start, end, issue } = finding;
  const address = new URL(url);
  const clean = !address.search && !address.hash;
  const test = {
    profile,
    start,
    end,
    kind: issue.kind,
    selector: issue.selector,
  };
  return (
    [
      "// Save beside package.json and run with node. Requires playwright and the selected browser.",
      "// Exit 1 = observed regression. Exit 2 = incomplete coverage or setup error.",
      "const { " + profile.engine + ': engine } = require("playwright")',
      "const finding = " + JSON.stringify(test),
      "const html = " + JSON.stringify(html),
      "const url = " +
        (html
          ? JSON.stringify(url)
          : "process.env.REPRO_URL || " + JSON.stringify(clean ? url : "")),
      openPage.toString(),
      measure.toString(),
      probe.toString(),
      regression.toString(),
      "regression(engine,url,html,finding).catch(e=>{console.error(e.message);process.exitCode=2})",
    ].join("\n\n") + "\n"
  );
}
async function regression(
  engine,
  url,
  html,
  { profile, start, end, kind, selector },
) {
  if (!url)
    throw Error(
      "Set REPRO_URL to the authorized page. Private URL parameters were omitted.",
    );
  const target = new URL(url);
  if (
    !["http:", "https:"].includes(target.protocol) ||
    target.username ||
    target.password
  )
    throw Error("Use HTTP(S) without credentials");
  const browser = await engine.launch();
  try {
    const page = await openPage(browser, url, html, profile, start);
    for (let w = start; w <= end; w += profile.step) {
      const issues = await probe(page, w, profile);
      if (
        !(await page.evaluate((sel) => !!document.querySelector(sel), selector))
      )
        throw Error("Expected element missing at " + w + "px");
      if (
        issues.some(
          (i) =>
            i.kind === kind &&
            (kind === "Page overflow" || i.selector === selector),
        )
      ) {
        console.error(
          kind +
            " at " +
            w +
            "px in " +
            profile.engine +
            " / " +
            profile.locale,
        );
        process.exitCode = 1;
        return;
      }
    }
    console.log("Passed: " + kind + " no longer detected at sampled widths");
  } finally {
    await browser.close();
  }
}

class Discovery {
  constructor(emit = () => {}) {
    this.emit = emit;
    this.reset();
  }
  reset() {
    this.cancel();
    this.findings = new Map();
  }
  cancel() {
    this.controller?.abort();
  }
  async run(raw, input) {
    if (this.controller) throw Error("Already scanning");
    const { engines, locales, range } = parameters.parse(input);
    const url = raw === "demo" ? "https://folio.invalid/" : target(raw).href;
    const html = raw === "demo" ? demo() : null;
    const { from, to, step } = range;
    const browsers = [...new Set(engines)],
      languages = [...new Set(locales)];
    const total =
      (Math.floor((to - from) / step) + 1) * browsers.length * languages.length;
    let done = 0;
    const rows = [],
      coverage = [],
      counts = new Map();
    const fingerprint = (w, i) => JSON.stringify([w, i.kind, i.selector]);
    this.reset();
    const controller = (this.controller = new AbortController());
    const { signal } = controller;
    const progress = (profile, width) =>
      this.emit("discovery", { done, total, profile, width });
    try {
      await Promise.all(
        browsers.map(async (engine) => {
          let browser;
          const close = () => browser?.close().catch(() => {});
          signal.addEventListener("abort", close, { once: true });
          try {
            for (const locale of languages) {
              if (signal.aborted) break;
              const profile = { engine, locale, height: 844, step };
              const stats = { profile, count: 0 };
              coverage.push(stats);
              let page;
              try {
                browser ??= await pw[engine].launch();
                if (signal.aborted) break;
                profile.version = browser.version();
                page = await openPage(browser, url, html, profile, from);
                let active = new Map();
                for (let w = from; w <= to && !signal.aborted; w += step) {
                  const issues = await probe(page, w, profile);
                  if (signal.aborted) break;
                  if (issues.length > 100 || rows.length > 3000)
                    throw Error("Too many findings. Narrow the range.");
                  for (const issue of issues) {
                    const key = fingerprint(w, issue);
                    counts.set(key, (counts.get(key) || 0) + 1);
                  }
                  active = collect(rows, active, w, issues, profile);
                  stats.count++;
                  done++;
                  if (done % 4 === 0 || done === total) progress(profile, w);
                }
              } catch (error) {
                if (!signal.aborted)
                  stats.error = error.message
                    .split("\n")[0]
                    .replace(/https?:\/\/\S+/g, "[page]")
                    .slice(0, 150);
              } finally {
                await page
                  ?.context()
                  .close()
                  .catch(() => {});
              }
            }
          } finally {
            signal.removeEventListener("abort", close);
            await close();
          }
        }),
      );
      // Rank failures that distinguish environments first. Exclude unmeasured profiles.
      for (const row of rows) {
        const tested = coverage.filter(
          (s) => s.count > (row.start - from) / step,
        );
        row.checked = tested.length;
        row.affected = counts.get(fingerprint(row.start, row.issue));
      }
      rows.sort(
        (a, b) =>
          a.affected / a.checked - b.affected / b.checked ||
          a.start - b.start ||
          a.profile.engine.localeCompare(b.profile.engine) ||
          a.profile.locale.localeCompare(b.profile.locale),
      );
      for (const row of rows) {
        row.id = randomUUID();
        this.findings.set(row.id, { row, url, html });
      }
      return { rows, coverage, done, total, canceled: signal.aborted };
    } finally {
      this.controller = null;
    }
  }
  lookup(id) {
    const entry = this.findings.get(id);
    if (!entry) throw Error("Run a new scan to inspect this result");
    return entry;
  }
  test(id) {
    const { row, url, html } = this.lookup(id);
    return generateTest(row, url, html);
  }
  async replay(id, width, highlight) {
    if (this.controller) throw Error("Another scan or reproduction is running");
    const { row, url, html } = this.lookup(id);
    const { profile, issue, start, end } = row;
    if (
      !Number.isInteger(width) ||
      width < start ||
      width > end ||
      (width - start) % profile.step
    )
      throw Error("Choose a sampled width");
    const controller = (this.controller = new AbortController());
    let browser;
    try {
      browser = await pw[profile.engine].launch();
      if (controller.signal.aborted) throw Error("Canceled");
      controller.signal.addEventListener(
        "abort",
        () => browser.close().catch(() => {}),
        { once: true },
      );
      const p = await openPage(browser, url, html, profile, width);
      const issues = await probe(p, width, profile);
      const reproduced = issues.find(
        (i) => i.kind === issue.kind && i.selector === issue.selector,
      );
      const metrics = await p.evaluate(
        ({ selector, highlight }) => {
          const el = document.querySelector(selector);
          if (!el) return null;
          el.scrollIntoView({ block: "center", inline: "nearest" });
          const s = getComputedStyle(el);
          const data = {
            width: s.width,
            minWidth: s.minWidth,
            boxSizing: s.boxSizing,
            whiteSpace: s.whiteSpace,
            overflow: s.overflow,
            parentWidth: el.parentElement?.clientWidth,
            direction: s.direction,
          };
          if (highlight)
            el.style.setProperty("outline", "3px solid #f65b33", "important");
          return data;
        },
        { selector: issue.selector, highlight },
      );
      return {
        reproduced: !!reproduced,
        metrics,
        image: (await p.screenshot({ type: "png", scale: "css" })).toString(
          "base64",
        ),
      };
    } finally {
      await browser?.close().catch(() => {});
      this.controller = null;
    }
  }
}
module.exports = { Discovery, collect, parameters, openPage, generateTest };
