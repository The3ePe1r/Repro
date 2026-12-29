const { memory } = require("./experiments.cjs");
const pw = require("playwright");
const { z } = require("zod");
const fs = require("node:fs"),
  path = require("node:path");
const { audit, stress } = require("./inspect.cjs");
const { target } = require("./rules.cjs");
const engines = ["chromium", "firefox", "webkit"];
const args = z.object({
  id: z.int().min(0).max(7),
  tool: z.enum([
    "compare",
    "states",
    "stress",
    "performance",
    "explore",
    "memory",
  ]),
  engine: z.enum(engines).default("firefox"),
  selector: z.string().trim().min(1).max(500).default("button"),
  state: z.enum(["hover", "focus", "active", "disabled"]).default("hover"),
  mode: z
    .enum([
      "long",
      "empty",
      "translated",
      "large",
      "rtl",
      "broken",
      "serif",
      "mono",
    ])
    .default("long"),
  limit: z.int().min(1).max(20).default(5),
  depth: z.int().min(0).max(3).default(2),
  iterations: z.int().min(3).max(20).default(5),
  runs: z.union([z.literal(1), z.literal(3)]).default(1),
});
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const demo = () => fs.readFileSync(path.join(__dirname, "demo.html"), "utf8");
function routeKey(href, origin) {
  try {
    const u = target(href);
    if (
      u.origin !== origin ||
      u.search ||
      u.pathname.length > 500 ||
      u.pathname.startsWith("//")
    )
      return;
    const decoded = decodeURIComponent(u.pathname);
    if (
      /[%;\\\x00-\x1f]/.test(decoded) ||
      /(?:^|[\W_])(log[ -]?out|sign[ -]?out|delete|remove|checkout|pay|purchase|unsubscribe|action|confirm|reset|revoke|destroy|cart|auth|api|admin|download)(?:[\W_]|$)/i.test(
        decoded,
      ) ||
      (/\.[a-z0-9]{1,8}$/i.test(decoded) &&
        !/\.(?:html?|php|aspx?)$/i.test(decoded))
    )
      return;
    return u.pathname;
  } catch {
    return;
  }
}
async function shot(p) {
  const image = await p.screenshot({
    scale: "css",
    type: "jpeg",
    quality: 82,
    timeout: 6000,
    mask: [p.locator("input,textarea,[contenteditable],[data-repro-mask]")],
    maskColor: "#747984",
  });
  if (image.length > 4000000) throw Error("Reduce viewport size");
  return image.toString("base64");
}
// Browser-side snapshot. No text nodes, values, raw attributes or markup leave the page.
function tree() {
  const entries = [],
    keys = new WeakMap();
  const props =
    "display position boxSizing overflowX overflowY flexDirection justifyContent alignItems gridTemplateColumns gridTemplateRows rowGap columnGap margin padding borderRadius fontSize lineHeight fontWeight color backgroundColor opacity visibility transform".split(
      " ",
    );
  const round = (n) => Math.round(n * 10) / 10;
  const walk = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_ELEMENT,
  );
  let el = walk.currentNode;
  for (; el && entries.length < 700; el = walk.nextNode()) {
    if (el.matches("script,meta,style,link,noscript,template")) continue;
    const parent = keys.get(el.parentElement) || "";
    let index = 1;
    for (let p = el.previousElementSibling; p; p = p.previousElementSibling)
      index++;
    const key =
      el.id && el.id.length < 90 && document.getElementById(el.id) === el
        ? "#" + CSS.escape(el.id)
        : parent
          ? parent + ">" + el.localName + ":nth-child(" + index + ")"
          : "body";
    if (key.length > 500 || (!parent && el !== document.body)) continue;
    keys.set(el, key);
    const s = getComputedStyle(el),
      r = el.getBoundingClientRect();
    const styles = Object.fromEntries(
      props.map((k) => [k, s[k].slice(0, 180)]),
    );
    const inset = (prefix) =>
      ["Top", "Right", "Bottom", "Left"].map((d) =>
        round(parseFloat(s[prefix + d]) || 0),
      );
    entries.push({
      key,
      parent,
      index,
      tag: el.localName,
      styles,
      x: round(r.x),
      y: round(r.y),
      w: round(r.width),
      h: round(r.height),
      padding: inset("padding"),
      margin: inset("margin"),
    });
  }
  return { entries, partial: !!el, viewport: [innerWidth, innerHeight] };
}
function diffTree(a, b) {
  const left = new Map(a.entries.map((n) => [n.key, n])),
    right = new Map(b.entries.map((n) => [n.key, n]));
  const rows = [];
  for (const [key, n] of left) {
    const m = right.get(key);
    if (!m) {
      rows.push({ key, kind: "removed", changes: [] });
      continue;
    }
    const changes = [];
    for (const p of ["tag", "parent", "index", "x", "y", "w", "h"])
      if (n[p] !== m[p]) changes.push([p, n[p], m[p]]);
    for (const p of Object.keys(n.styles))
      if (n.styles[p] !== m.styles[p])
        changes.push([p, n.styles[p], m.styles[p]]);
    if (changes.length) rows.push({ key, kind: "changed", changes });
  }
  for (const key of right.keys())
    if (!left.has(key)) rows.push({ key, kind: "added", changes: [] });
  return rows;
}
function lightweight() {
  const issues = [];
  const sel = (el) =>
    el.id
      ? "#" + CSS.escape(el.id)
      : el.localName +
        Array.from(el.classList)
          .slice(0, 2)
          .map((c) => "." + CSS.escape(c))
          .join("");
  if (document.documentElement.scrollWidth > innerWidth + 1)
    issues.push({
      kind: "Overflow",
      selector: "html",
      detail: document.documentElement.scrollWidth - innerWidth + "px",
    });
  for (const el of Array.from(
    document.querySelectorAll(
      "button,a,input,label,[role=button],p,h1,h2,h3,img,[style]",
    ),
  ).slice(0, 800)) {
    const s = getComputedStyle(el);
    if (
      el.tagName === "IMG" &&
      el.currentSrc &&
      el.complete &&
      !el.naturalWidth
    )
      issues.push({
        kind: "Image",
        selector: sel(el),
        detail: "Failed to load",
      });
    if (
      el.clientWidth &&
      el.scrollWidth > el.clientWidth + 2 &&
      ["hidden", "clip"].includes(s.overflowX)
    )
      issues.push({
        kind: "Clipping",
        selector: sel(el),
        detail: el.scrollWidth - el.clientWidth + "px",
      });
    if (issues.length >= 30) break;
  }
  return issues;
}
function sampledStyles(el) {
  const s = getComputedStyle(el);
  return Object.fromEntries(
    "color backgroundColor outline boxShadow borderColor cursor opacity transform width height display pointerEvents"
      .split(" ")
      .map((k) => [k, s[k].slice(0, 160)]),
  );
}
async function statePreview(p, a) {
  const loc = p.locator("css=" + a.selector);
  if ((await loc.count()) !== 1) throw Error("Choose one unique CSS selector");
  await loc.scrollIntoViewIfNeeded();
  const before = await loc.evaluate(sampledStyles),
    original = await shot(p);
  if (a.state === "disabled") {
    await loc.evaluate((el) => {
      if (!("disabled" in el)) throw Error("Choose a native form control");
      el.disabled = true;
    });
  } else if (a.state === "focus") await loc.focus();
  else {
    await loc.hover();
    if (a.state === "active") await p.mouse.down();
  }
  // Close the isolated context with the button held, never complete a click.
  await wait(240);
  const applies = await loc.evaluate(
    (el, state) => el.matches(":" + state),
    a.state,
  );
  const after = await loc.evaluate(sampledStyles);
  const changes = Object.keys(before)
    .filter((k) => before[k] !== after[k])
    .map((k) => [k, before[k], after[k]]);
  return { before: original, after: await shot(p), changes, applies };
}
async function stressPreview(p, a) {
  const original = await shot(p),
    before = await p.evaluate(lightweight);
  if (a.mode === "broken")
    await p.evaluate(() => {
      document
        .querySelectorAll("picture source")
        .forEach((s) => s.removeAttribute("srcset"));
      for (const img of document.images) {
        img.loading = "eager";
        img.removeAttribute("srcset");
        img.src = "data:image/png;base64,YQ==";
      }
    });
  else if (["serif", "mono"].includes(a.mode))
    await p.evaluate(
      (f) => {
        for (const el of Array.from(
          document.querySelectorAll("body,body *"),
        ).slice(0, 3000))
          el.style.setProperty("font-family", f, "important");
      },
      a.mode === "mono" ? "monospace" : "serif",
    );
  else await p.evaluate(stress, a.mode);
  await wait(150);
  const issues = await p.evaluate(lightweight);
  return { before: original, after: await shot(p), issues, prior: before };
}
async function perf() {
  const n = performance.getEntriesByType("navigation")[0],
    resources = performance.getEntriesByType("resource");
  const entries = n ? [n, ...resources] : resources;
  const bytes = entries.reduce((v, r) => v + (r.transferSize || 0), 0);
  const deltas = [];
  const start = performance.now();
  await new Promise((resolve) => {
    let prev;
    const timer = setTimeout(() => {
      cancelAnimationFrame(id);
      resolve();
    }, 2400);
    function sample(t) {
      if (prev !== undefined) deltas.push(t - prev);
      prev = t;
      const ratio = Math.min(1, (t - start) / 1100);
      window.scrollTo(
        0,
        Math.max(0, document.documentElement.scrollHeight - innerHeight) *
          ratio,
      );
      if (ratio < 1) id = requestAnimationFrame(sample);
      else {
        clearTimeout(timer);
        resolve();
      }
    }
    let id = requestAnimationFrame(sample);
  });
  const total = deltas.reduce((s, v) => s + v, 0);
  const ms = (v) => (v > 0 ? Math.round(v) : null);
  return {
    load: ms(n?.loadEventEnd),
    dom: ms(n?.domContentLoadedEventEnd),
    ttfb: ms(n?.responseStart),
    fps:
      total && deltas.length >= 5
        ? Math.round((1000 * deltas.length) / total)
        : null,
    slow: deltas.length >= 5 ? deltas.filter((d) => d > 33.34).length : null,
    worst: deltas.length >= 5 ? Math.round(Math.max(...deltas)) : null,
    kb: bytes ? Math.round((bytes / 1024) * 10) / 10 : null,
    resources: resources.length,
    nodes: document.getElementsByTagName("*").length,
  };
}
class Studio {
  constructor(lab) {
    this.lab = lab;
    this.reset();
  }
  reset() {
    this.cancel();
    this.clear();
  }
  clear() {
    this.tape = [];
    this.record = null;
    this.bytes = 0;
    this.pendingEvents = [];
    this.seq = 0;
    this.generation = (this.generation || 0) + 1;
  }
  cancel() {
    this.controller?.abort();
  }
  async start(id) {
    this.lab.slot(id);
    this.clear();
    this.record = id;
    this.startTime = Date.now();
    await this.capture(id, "Start");
    if (!this.tape.length) {
      this.clear();
      throw Error("Cannot capture this view");
    }
  }
  info() {
    return {
      record: this.record,
      frames: this.tape.map(({ image, ...meta }) => meta),
    };
  }
  observe(row) {
    if (row.id !== this.record || this.pendingEvents.length >= 12) return;
    const httpError = row.kind === "Network" && row.status >= 400;
    if (!httpError && !["Error", "Failure"].includes(row.kind)) return;
    this.pendingEvents.push({
      kind: httpError
        ? "HTTP " + row.status
        : row.kind === "Error"
          ? "JavaScript"
          : "Request failed",
      selector: "—",
      detail: row.detail.slice(0, 180),
    });
  }
  async capture(id, action) {
    if (id !== this.record) return;
    const generation = this.generation;
    const task = async () => {
      if (this.generation !== generation || this.record !== id) return;
      try {
        const p = this.lab.slot(id).page;
        await wait(70);
        const issues = await p.evaluate(lightweight);
        const image = await shot(p);
        if (this.generation !== generation || this.record !== id) return;
        issues.push(...this.pendingEvents.splice(0));
        const prev = this.tape.at(-1);
        const newIssues = prev
          ? issues.filter(
              (i) =>
                !prev.issues.some(
                  (r) =>
                    r.kind === i.kind &&
                    r.selector === i.selector &&
                    r.detail === i.detail,
                ),
            )
          : [];
        const frame = {
          seq: this.seq++,
          ms: Date.now() - this.startTime,
          action,
          issues,
          newIssues,
          image,
        };
        this.tape.push(frame);
        this.bytes += image.length;
        while (this.tape.length > 60 || this.bytes > 24 * 1024 * 1024)
          this.bytes -= this.tape.shift().image.length;
      } catch {
        if (this.generation === generation)
          this.lab.event(id, "Coverage", "Time Travel frame unavailable");
      }
    };
    this.queue = (this.queue || Promise.resolve()).then(task, task);
    await this.queue;
  }
  async run(data) {
    if (this.controller) throw Error("Wait for the current test");
    const a = args.parse(data),
      s = this.lab.slot(a.id);
    const controller = (this.controller = new AbortController()),
      signal = controller.signal;
    const timer = setTimeout(() => controller.abort(), 150000);
    const progress = (label) => this.lab.emit("studio", { label });
    const profile = s.v,
      entry = target(s.url),
      isDemo = (profile.url || this.lab.cfg.url) === "demo";
    const slot = async (engine, url, fn) => {
      signal.throwIfAborted();
      let owned, ctx;
      const close = () => ctx?.close().catch(() => {});
      try {
        const browser =
          (!this.lab.remote &&
            (await this.lab.pool.get(engine)?.catch(() => null))) ||
          (owned = await pw[engine].launch({ timeout: 25000 }));
        signal.throwIfAborted();
        ctx = await browser.newContext({
          viewport: { width: profile.width, height: profile.height },
          locale: profile.locale,
          timezoneId: profile.timezone,
          colorScheme: profile.theme,
          reducedMotion: profile.reduced ? "reduce" : "no-preference",
          acceptDownloads: false,
          serviceWorkers: "block",
        });
        signal.addEventListener("abort", close, { once: true });
        signal.throwIfAborted();
        const p = await ctx.newPage();
        p.setDefaultTimeout(4000);
        ctx.on("page", (q) => {
          if (q !== p) q.close().catch(() => {});
        });
        await ctx.routeWebSocket("**/*", (ws) => ws.close());
        let count = 0,
          blocked = 0;
        const explorer = a.tool === "explore";
        let loaded = false;
        await ctx.route("**/*", async (route) => {
          const req = route.request();
          try {
            const u = target(req.url());
            if (
              (a.tool === "memory" &&
                (u.origin !== entry.origin ||
                  (loaded && req.isNavigationRequest()))) ||
              !["GET", "HEAD", "OPTIONS"].includes(req.method()) ||
              (u.origin !== entry.origin &&
                (req.isNavigationRequest() || explorer)) ||
              (explorer &&
                ((req.isNavigationRequest() &&
                  (req.url() !== url || req.frame() !== p.mainFrame())) ||
                  req.resourceType() === "ping"))
            ) {
              blocked++;
              return await route.abort();
            }
            if (isDemo && req.resourceType() === "document")
              return await route.fulfill({
                contentType: "text/html",
                body: demo(),
              });
            if (explorer) {
              if (++count > 150) {
                blocked++;
                return await route.abort();
              }
              const r = await route.fetch({ maxRedirects: 0, timeout: 9000 });
              if (r.status() >= 300 && r.status() < 400) {
                blocked++;
                return await route.abort();
              }
              return await route.fulfill({ response: r });
            }
            return await route.continue();
          } catch {
            await route.abort().catch(() => {});
          }
        });
        const resp = await p.goto(url, { waitUntil: "load", timeout: 15000 });
        if (
          !resp?.ok() ||
          target(p.url()).origin !== entry.origin ||
          !resp.headers()["content-type"]?.includes("html")
        )
          throw Error("HTML unavailable · HTTP " + (resp?.status() || "—"));
        await p.evaluate(() =>
          Promise.race([
            document.fonts.ready.then(() => true),
            new Promise((r) => setTimeout(r, 1000)),
          ]),
        );
        signal.throwIfAborted();
        loaded = true;
        const value = await fn(p);
        signal.throwIfAborted();
        return { ...value, blocked };
      } finally {
        signal.removeEventListener("abort", close);
        await close();
        await owned?.close().catch(() => {});
      }
    };
    try {
      if (a.tool === "explore") {
        const first = routeKey(entry.href, entry.origin);
        if (!first) throw Error("Use a safe page without query parameters");
        const queue = [{ route: first, depth: 0 }],
          seen = new Set([first]),
          pages = [];
        for (const item of queue) {
          signal.throwIfAborted();
          progress(item.route);
          try {
            const result = await slot(
              profile.engine,
              entry.origin + item.route,
              async (p) => {
                const { issues } = await audit(p, this.lab.cfg.rules, true);
                const links = await p.evaluate(() =>
                  Array.from(
                    document.querySelectorAll("a[href]:not([download])"),
                  )
                    .slice(0, 500)
                    .map((a) => a.href)
                    .filter((u) => typeof u === "string" && u.length <= 2048),
                );
                return { issues: issues.slice(0, 60), links };
              },
            );
            const { links, ...metrics } = result;
            pages.push({ ...item, ...metrics });
            if (item.depth < a.depth)
              for (const href of links) {
                const route = routeKey(href, entry.origin);
                if (route && !seen.has(route)) {
                  seen.add(route);
                  if (queue.length < a.limit)
                    queue.push({ route, depth: item.depth + 1 });
                }
              }
          } catch {
            pages.push({ ...item, error: "Incomplete", issues: [] });
          }
          if (pages.length < queue.length) await wait(400);
        }
        signal.throwIfAborted();
        return { pages, limited: seen.size > queue.length };
      }
      if (a.tool === "memory")
        return await slot(profile.engine, entry.href, (p) => memory(p, a));
      if (a.tool === "performance") {
        const samples = [];
        for (let i = 0; i < a.runs; i++)
          for (const engine of engines) {
            signal.throwIfAborted();
            progress(engine + " · " + (i + 1) + "/" + a.runs);
            try {
              samples.push({
                engine,
                ...(await slot(engine, entry.href, (p) => p.evaluate(perf))),
              });
            } catch {
              samples.push({ engine, error: "Incomplete" });
            }
          }
        signal.throwIfAborted();
        return { samples };
      }
      if (a.tool === "compare") {
        if (a.engine === profile.engine) throw Error("Choose another engine");
        const captures = [];
        for (const engine of [profile.engine, a.engine]) {
          progress(engine);
          captures.push(
            await slot(engine, entry.href, async (p) => ({
              engine,
              ...(await p.evaluate(tree)),
              image: await shot(p),
            })),
          );
        }
        return { captures, rows: diffTree(...captures) };
      }
      return await slot(profile.engine, entry.href, (p) =>
        a.tool === "stress" ? stressPreview(p, a) : statePreview(p, a),
      );
    } finally {
      clearTimeout(timer);
      this.controller = null;
    }
  }
}
module.exports = { Studio, routeKey, diffTree, shot, lightweight };
