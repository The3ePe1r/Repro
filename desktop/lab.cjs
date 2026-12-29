const { intercept } = require("./experiments.cjs");
const { Studio } = require("./studio.cjs");
const pw = require("playwright");
const { PNG } = require("pngjs");
const fs = require("node:fs"),
  path = require("node:path");
const { target, inspect, ranges } = require("./rules.cjs");
const { audit, stress, hitTest } = require("./inspect.cjs");
const schema = require("./schema.cjs");
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const clean = (value) =>
  String(value)
    .replace(/(https?:\/\/[^\s?#]+)[?#][^\s]*/g, "$1")
    .replace(
      /(bearer|password|token|key|cookie|secret)\s*[:= ]\s*\S+/gi,
      "$1 [hidden]",
    )
    .replace(/[\w.+-]+@[\w.-]+/g, "[email]")
    .slice(0, 240);
const metadata = (headers) =>
  Object.fromEntries(
    Object.entries(headers)
      .filter(([key]) =>
        [
          "accept",
          "content-type",
          "content-length",
          "cache-control",
          "content-encoding",
          "accept-language",
          "vary",
        ].includes(key.toLowerCase()),
      )
      .map(([key, v]) => [key, clean(v)]),
  );
const site = (url) =>
  url === "demo" ? "https://folio.invalid/" : target(url).href;
const safeURL = (url) =>
  url === "demo" ? url : target(url).origin + target(url).pathname;
class Lab {
  constructor(emit = () => {}) {
    this.emit = emit;
    this.studio = new Studio(this);
    this.slots = [];
    this.pool = new Map();
    this.logs = [];
    this.steps = [];
    this.busy = false;
    this.frames = new Set();
    this.started = Date.now();
  }
  event(id, kind, detail, extra = {}) {
    const row = {
      id,
      kind,
      detail: clean(detail),
      ms: Date.now() - this.started,
      ...extra,
    };
    this.studio.observe(row);
    this.logs.unshift(row);
    this.logs.length = Math.min(500, this.logs.length);
    this.emit("log", row);
  }
  async close() {
    this.studio.reset();
    this.stop = true;
    const pool = Array.from(this.pool.values());
    this.pool.clear();
    this.slots = [];
    await Promise.allSettled(pool.map(async (b) => (await b).close()));
  }
  async open(data, remote) {
    const cfg = schema.recipe.parse(data);
    for (const v of cfg.views) site(v.url || cfg.url);
    await this.close();
    this.cfg = cfg;
    this.remote = !!remote;
    this.started = Date.now();
    this.logs = [];
    this.steps = cfg.steps;
    this.stop = false;
    this.record = false;
    const results = await Promise.allSettled(
      cfg.views.map((v, id) => this.create(v, id, remote)),
    );
    results.forEach((r, id) => {
      if (r.status === "rejected")
        this.event(
          id,
          "Unavailable",
          remote ? "Remote connection failed" : r.reason.message,
        );
    });
    if (results.every((r) => r.status === "rejected"))
      throw Error(this.logs[0].detail);
    return this.state();
  }
  state() {
    return this.cfg.views.map((v, id) => ({
      id,
      ...v,
      ready: !!this.slots[id],
      version: this.slots[id]?.version,
      issues: this.slots[id]?.issues || [],
      chaos: this.slots[id]?.chaos.mode,
    }));
  }
  slot(id) {
    const s = this.slots[id];
    if (!s) throw Error("View unavailable. Check timeline.");
    return s;
  }
  async create(v, id, remote) {
    const raw = v.url || this.cfg.url,
      url = site(raw),
      origin = new URL(url).origin;
    if (!this.pool.has(v.engine))
      this.pool.set(
        v.engine,
        remote
          ? pw.chromium.connect(remote)
          : pw[v.engine].launch({ headless: true }),
      );
    const b = await this.pool.get(v.engine);
    const [latitude, longitude] = v.geo.split(",").map(Number);
    const ctx = await b.newContext({
      viewport: { width: v.width, height: v.height },
      deviceScaleFactor: v.dpr,
      hasTouch: v.touch,
      isMobile: false,
      colorScheme: v.theme,
      reducedMotion: v.reduced ? "reduce" : "no-preference",
      locale: v.locale,
      timezoneId: v.timezone,
      javaScriptEnabled: v.js,
      userAgent: v.ua || undefined,
      geolocation: v.geo ? { latitude, longitude } : undefined,
      acceptDownloads: false,
      serviceWorkers: "block",
    });
    for (const perm of v.permissions)
      await ctx
        .grantPermissions([perm], { origin })
        .catch(() =>
          this.event(id, "Coverage", "Permission unsupported: " + perm),
        );
    const page = await ctx.newPage();
    const s = {
      id,
      page,
      ctx,
      v,
      url,
      origin,
      version: b.version(),
      issues: [],
      chaos: { mode: "normal" },
      replaying: false,
    };
    page.setDefaultTimeout(3000);
    ctx.on("page", (p) => {
      if (p !== page) p.close().catch(() => {});
    });
    page.on("pageerror", (e) => this.event(id, "Error", e.message));
    page.on("console", (m) => {
      if (["warning", "error", "log"].includes(m.type()))
        this.event(id, "Console", m.type() + ": " + m.text());
    });
    page.on("framenavigated", (frame) => {
      if (frame === page.mainFrame() && frame.url() !== "about:blank") {
        let ok = false;
        try {
          ok = new URL(frame.url()).origin === origin;
        } catch {}
        if (!ok) {
          this.event(id, "Blocked", "Redirect left project origin");
          page.close().catch(() => {});
        }
      }
    });
    page.on("close", () => {
      if (this.slots[id] === s) delete this.slots[id];
    });
    page.on("crash", () => {
      delete this.slots[id];
      this.event(id, "Crash", "Run again to restore this session.");
    });
    page.on("dialog", (d) => d.dismiss().catch(() => {}));
    const started = new WeakMap();
    page.on("request", (req) => started.set(req, Date.now()));
    page.on("response", (resp) => {
      const r = resp.request(),
        ms = Date.now() - (started.get(r) || Date.now());
      this.event(
        id,
        "Network",
        r.method() +
          " " +
          resp.status() +
          " " +
          r.resourceType() +
          " " +
          new URL(resp.url()).hostname,
        {
          status: resp.status(),
          duration: ms,
          request: metadata(r.headers()),
          response: metadata(resp.headers()),
        },
      );
      if (ms >= 2000)
        this.event(id, "Slow response", r.resourceType() + " · " + ms + " ms");
    });
    page.on("requestfailed", (r) =>
      this.event(
        id,
        "Failure",
        r.resourceType() + " " + r.failure()?.errorText,
      ),
    );
    await ctx.addInitScript(() => {
      try {
        if (!PerformanceObserver.supportedEntryTypes.includes("layout-shift"))
          return;
        window.__reproShifts = 0;
        new PerformanceObserver((list) => {
          for (const entry of list.getEntries())
            if (!entry.hadRecentInput) window.__reproShifts += entry.value;
        }).observe({ type: "layout-shift", buffered: true });
      } catch {}
    });
    await ctx.route("**/*", async (route) => {
      const req = route.request(),
        u = new URL(req.url()),
        type = req.resourceType();
      try {
        if (req.isNavigationRequest() && u.origin !== origin) {
          this.event(id, "Blocked", "Outside navigation scope");
          return await route.abort();
        }
        if (
          (s.replaying || Date.now() < (s.safeUntil || 0)) &&
          !["HEAD", "GET", "OPTIONS"].includes(req.method())
        )
          return await route.abort();
        if (s.mock && (await intercept(s, route, u, type))) {
          if (s.mock) this.emit("mock-hits", { id, hits: s.mock.hits });
          return;
        }
        if (raw === "demo" && u.origin === origin && type === "document")
          return await route.fulfill({
            contentType: "text/html",
            body: fs.readFileSync(path.join(__dirname, "demo.html"), "utf8"),
          });
        const { mode, filter, delay } = s.chaos;
        if (v.network === "slow") await wait(600);
        if (!filter || u.pathname.includes(filter)) {
          if (
            (mode === "images" && type === "image") ||
            (mode === "fonts" && type === "font")
          )
            return await route.abort();
          if (["xhr", "fetch"].includes(type)) {
            if (mode === "delay") await wait(delay);
            if (mode === "random" && Math.random() < 0.3)
              return await route.abort();
            if (mode === "empty" || /^\d{3}$/.test(mode))
              return await route.fulfill({
                status: mode === "empty" ? 200 : Number(mode),
                json: mode === "empty" ? [] : { error: "Simulated failure" },
              });
          }
        }
        await route.continue();
      } catch {
        await route.abort().catch(() => {});
      }
    });
    if (v.cpu > 1 || v.network === "3g") {
      if (v.engine === "chromium") {
        const cdp = await ctx.newCDPSession(page);
        await cdp.send("Emulation.setCPUThrottlingRate", { rate: v.cpu });
        if (v.network === "3g")
          await cdp.send("Network.emulateNetworkConditions", {
            offline: false,
            latency: 400,
            downloadThroughput: 90000,
            uploadThroughput: 40000,
          });
      } else
        this.event(id, "Coverage", "CPU and 3G throttling require Chromium");
    }
    this.slots[id] = s;
    await page
      .goto(url, { waitUntil: "domcontentloaded", timeout: 15000 })
      .catch((e) => this.event(id, "Load error", e.message));
    if (v.simulation && v.simulation.mode !== "normal")
      await this.simulate(id, v.simulation);
    else if (v.network === "offline" && !v.simulation)
      await this.simulate(id, { mode: "offline" });
    for (const mode of v.changes) await page.evaluate(stress, mode);
    await this.check(id, false).catch((e) =>
      this.event(id, "Coverage", e.message),
    );
  }
  async check(id, deep = true) {
    const s = this.slot(id);
    const { issues, width } = await audit(s.page, this.cfg.rules, deep);
    s.issues = issues.map((i) => ({
      ...i,
      selector: i.selector?.slice(0, 500),
      id,
      confidence: i.confidence || "High",
      severity: i.severity || "medium",
      width,
    }));
    this.emit("audit", { id, issues: s.issues, width });
    return s.issues;
  }
  async scan(id, params) {
    if (this.busy) throw Error("Already scanning");
    const { from, to, step } = schema.scan.parse(params),
      s = this.slot(id),
      p = s.page,
      before = p.viewportSize(),
      samples = [];
    this.busy = true;
    this.stop = this.paused = false;
    try {
      // A screenshot can restore Chromium's previous mobile viewport on completion.
      // Drain in-flight previews before changing device metrics.
      await Promise.allSettled([...this.frames]);
      for (let w = from; w <= to && !this.stop; w += step) {
        while (this.paused && !this.stop) await wait(120);
        if (this.stop) break;
        await p.setViewportSize({ ...before, width: w });
        await p.evaluate(
          () =>
            new Promise((done) =>
              requestAnimationFrame(() => requestAnimationFrame(() => done())),
            ),
        );
        let { width, issues } = await p.evaluate(inspect);
        if (width !== w) {
          // Give asynchronous mobile resizes time to settle. Always validate the
          // resulting CSS width, including pages with a fixed viewport meta tag.
          await p
            .waitForFunction((expected) => innerWidth === expected, w, {
              polling: 40,
              timeout: 1500,
            })
            .catch((error) => {
              if (error.name !== "TimeoutError") throw error;
            });
          ({ width, issues } = await p.evaluate(inspect));
        }
        if (width !== w)
          throw Error(
            "Page reports " +
              width +
              "px instead of " +
              w +
              "px. Turn touch emulation off or check viewport metadata.",
          );
        const issue = issues.find((i) => i.kind === "Overflow");
        samples.push({ width, issue });
        this.emit("progress", { width, failed: !!issue });
      }
      return {
        rows: ranges(samples),
        count: samples.length,
        stopped: this.stop,
      };
    } finally {
      await p.setViewportSize(before).catch(() => {});
      this.busy = false;
    }
  }
  async simulate(id, data) {
    const s = this.slot(id),
      last = s.chaos.mode;
    s.chaos = schema.chaos.parse(data);
    s.v.simulation = s.chaos;
    await s.ctx.setOffline(data.mode === "offline");
    if (last === "storage" || data.mode === "normal") {
      s.v.changes = [];
      await s.page.reload({ waitUntil: "domcontentloaded" });
    }
    if (data.mode === "storage")
      await s.page.evaluate(() => {
        for (const name of ["localStorage", "sessionStorage"])
          Object.defineProperty(window, name, {
            get() {
              throw new DOMException("Simulated", "SecurityError");
            },
            configurable: true,
          });
      });
    this.event(id, "Simulation", data.mode);
  }
  async stress(id, mode) {
    const p = this.slot(id).page;
    const v = this.slot(id).v;
    if (schema.stress.parse(mode) === "reset") {
      await p.reload({ waitUntil: "domcontentloaded" });
      v.changes = [];
    } else {
      if (v.changes.length >= 15)
        throw Error("Reset the page before more changes");
      await p.evaluate(stress, mode);
      v.changes.push(mode);
    }
    return this.check(id, false);
  }
  async frame(id, full = false) {
    const s = this.slot(id);
    if (this.busy) throw Error("Preview paused during scan");
    const pending = s.page.screenshot({
      type: full ? "png" : "jpeg",
      quality: full ? undefined : 68,
      scale: "css",
      animations: full ? "disabled" : "allow",
      timeout: 5000,
    });
    this.frames.add(pending);
    try {
      return await pending;
    } finally {
      this.frames.delete(pending);
    }
  }
  async click(id, x, y, mirror, kind = "click") {
    const s = this.slot(id),
      p = s.page,
      hit = await p.evaluate(hitTest, { x, y });
    if (hit?.blocked || !hit || kind === "direct") {
      await p.mouse.click(x, y);
      await this.studio.capture(id, "click");
      if (this.record || mirror)
        this.event(
          id,
          "Local only",
          "Form, sensitive or unmatched action omitted",
        );
      return;
    }
    const { selector, role, label } = hit;
    await this.action(id, { type: kind, selector, role, label }, mirror);
  }
  async perform(s, a, safe) {
    const p = s.page;
    if (a.type === "wait")
      return wait(Math.min(5000, Math.abs(a.amount || 250)));
    if (a.type === "scroll")
      return p.evaluate(
        (n) =>
          scrollTo(
            0,
            n *
              Math.max(0, document.documentElement.scrollHeight - innerHeight),
          ),
        a.amount,
      );
    if (["back", "forward", "reload"].includes(a.type))
      return p[
        { back: "goBack", forward: "goForward", reload: "reload" }[a.type]
      ]({ waitUntil: "domcontentloaded" });
    if (!a.selector) throw Error("Missing target selector");
    let loc = p.locator("css=" + a.selector);
    if (a.role && a.label) {
      const byRole = p.getByRole(a.role, { name: a.label, exact: true });
      if ((await byRole.count()) === 1) loc = byRole;
      else if (s.replaying) throw Error("Target label or role differs");
    }
    if (a.type === "assert") return loc.waitFor({ state: "visible" });
    if ((await loc.count()) !== 1) throw Error("No unique target");
    if (safe) {
      const block = await loc.evaluate(
        (el) =>
          !!el.closest("form,[contenteditable],a[download]") ||
          el.matches("textarea,input:not([type=search]):not([type=text])") ||
          /pass|secret|card|token|pay|email|address|delete|submit|checkout|remove|خرید|پرداخت|حذف/i.test(
            [el.name, el.id, el.innerText, el.autocomplete].join(" "),
          ),
      );
      if (block) throw Error("Protected action skipped");
    }
    if (a.type === "input") return loc.fill(a.value || "");
    if (a.type === "select") return loc.selectOption(a.value);
    if (a.type === "key") return loc.press(a.value);
    return loc[
      { click: "click", double: "dblclick", hover: "hover" }[a.type]
    ]();
  }
  async action(id, input, mirror) {
    const a = schema.step.parse(input);
    await this.perform(this.slot(id), a, true);
    if (this.record) {
      if (a.type === "scroll" && this.steps.at(-1)?.type === "scroll")
        this.steps[this.steps.length - 1] = a;
      else if (this.steps.length < 200) this.steps.push(a);
      else this.event(id, "Limit", "Recording limit: 200 steps");
    }
    if (mirror)
      await Promise.all(
        this.slots.map(async (s) => {
          if (s.id === id) return;
          s.replaying = true;
          try {
            await this.perform(s, a, true);
          } catch (e) {
            this.event(s.id, "Mismatch", e.message);
          } finally {
            s.replaying = false;
            s.safeUntil = Date.now() + 1000;
          }
        }),
      );
    await this.studio.capture(mirror ? (this.studio.record ?? id) : id, a.type);
    return this.steps;
  }
  async replay(id, steps) {
    const s = this.slot(id);
    s.replaying = true;
    try {
      for (const [i, item] of steps.entries()) {
        if (this.stop) break;
        try {
          await this.perform(s, schema.step.parse(item), true);
          await this.studio.capture(id, item.type);
        } catch (e) {
          this.event(id, "Step failed", "Step " + (i + 1) + " · " + e.message);
          return {
            id,
            failed: i + 1,
            image: (await this.frame(id)).toString("base64"),
          };
        }
      }
      return { id, ok: !this.stop };
    } finally {
      s.replaying = false;
      s.safeUntil = Date.now() + 1000;
    }
  }
  dna() {
    return {
      ...this.cfg,
      evidence: this.state().map((s) => ({
        engine: s.engine,
        version: s.version,
        issues: s.issues.map((i) => ({
          kind: i.kind,
          selector: i.selector,
          width: i.width,
        })),
      })),
      url: safeURL(this.cfg.url),
      views: this.cfg.views.map((v) => ({
        ...v,
        url: v.url ? safeURL(v.url) : "",
      })),
      steps: this.steps.map((a) =>
        ["input", "select", "key"].includes(a.type) ? { ...a, value: "" } : a,
      ),
    };
  }
}
async function diff(a, b, threshold = 0.1) {
  const { default: match } = await import("pixelmatch");
  const images = [a, b].map((x) => PNG.sync.read(x)),
    width = Math.max(...images.map((i) => i.width)),
    height = Math.max(...images.map((i) => i.height));
  const [x, y] = images.map((i) => {
    const out = new PNG({ width, height });
    PNG.bitblt(i, out, 0, 0, i.width, i.height, 0, 0);
    return out;
  });
  const out = new PNG({ width, height });
  const changed = match(x.data, y.data, out.data, width, height, { threshold });
  return {
    image: PNG.sync.write(out).toString("base64"),
    changed,
    percent: ((changed * 100) / (width * height)).toFixed(2),
  };
}
module.exports = { Lab, diff, clean, safeURL };
