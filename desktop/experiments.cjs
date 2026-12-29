const { z } = require("zod");
const { firefox } = require("playwright");
const { target } = require("./rules.cjs");
const rule = z.object({
  method: z.enum(["GET", "POST", "PUT", "PATCH", "DELETE"]),
  path: z
    .string()
    .max(512)
    .regex(/^\/(?!\/)[^?#\\\s]*$/),
  status: z.int().min(200).max(599),
  body: z.string().max(65536),
  delay: z.int().min(0).max(5000),
});
function mock(s, input) {
  if (input === null) {
    s.mock = null;
    return null;
  }
  const data = rule.parse(input);
  if (new URL(data.path, s.origin).pathname !== data.path)
    throw Error("Use an exact encoded path");
  s.mock = { ...data, hits: 0 };
  return s.mock;
}
async function intercept(s, route, u, type) {
  const m = s.mock;
  if (
    !m ||
    !["xhr", "fetch"].includes(type) ||
    u.origin !== s.origin ||
    u.pathname !== m.path ||
    route.request().method() !== m.method
  )
    return false;
  m.hits++;
  if (m.delay) await new Promise((r) => setTimeout(r, m.delay));
  await route.fulfill({
    status: m.status,
    contentType: "application/json",
    body: [204, 205, 304].includes(m.status) ? "" : m.body,
  });
  return true;
}
async function memory(page, data) {
  const { selector, iterations } = z
    .object({
      selector: z.string().trim().min(1).max(300),
      iterations: z.int().min(3).max(20),
    })
    .parse(data);
  const loc = page.locator("css=" + selector);
  let session;
  if (page.context().browser().browserType().name() === "chromium") {
    session = await page.context().newCDPSession(page);
    await session.send("Performance.enable");
  }
  const samples = [];
  try {
    for (let i = 0; i <= iterations; i++) {
      if (i) {
        if (
          (await loc.count()) !== 1 ||
          (await loc.evaluate(
            (el) =>
              !!el.closest(
                "a,form,[contenteditable],input,textarea,select,[download]",
              ) ||
              !el.matches("button,[role=button],summary") ||
              /delete|pay|submit|remove|logout|حذف|خرید/i.test(el.innerText),
          ))
        )
          throw Error("Choose a unique non-form test button or summary");
        const url = page.url(),
          mark = await page.evaluateHandle(() => document);
        try {
          await loc.click({ timeout: 3000 });
          await page.waitForTimeout(180);
          if (
            page.url() !== url ||
            !(await page.evaluate((doc) => document === doc, mark))
          )
            throw Error("Choose a control that stays on this document");
        } finally {
          await mark.dispose().catch(() => {});
        }
      }
      let heap = null,
        listeners = null,
        dom = null;
      if (session) {
        await session.send("HeapProfiler.collectGarbage");
        const { metrics } = await session.send("Performance.getMetrics");
        const get = (n) => metrics.find((m) => m.name === n)?.value ?? null;
        heap = get("JSHeapUsedSize");
        listeners = get("JSEventListeners");
        dom = get("Nodes");
      }
      samples.push({
        i,
        heap,
        listeners,
        dom,
        elements: await page.evaluate(
          () => document.getElementsByTagName("*").length,
        ),
      });
    }
    return { samples };
  } finally {
    await session?.detach().catch(() => {});
  }
}
class Roles {
  constructor(launch = () => firefox.launch({ headless: false })) {
    this.launch = launch;
    this.roles = new Map();
    this.generation = 0;
  }
  async close() {
    this.generation++;
    const b = this.browser;
    this.browser = null;
    this.roles.clear();
    await b?.close().catch(() => {});
  }
  async open(s, role) {
    if (!["A", "B"].includes(role)) throw Error("Invalid role");
    const generation = this.generation;
    if (!this.browser?.isConnected()) {
      const browser = await this.launch();
      if (generation !== this.generation) {
        await browser.close();
        throw Error("Closed");
      }
      this.browser = browser;
      browser.on("disconnected", () => {
        if (browser === this.browser) this.roles.clear();
      });
    }
    const prev = this.roles.get(role);
    if (prev && !prev.isClosed()) {
      await prev.bringToFront();
      return;
    }
    const ctx = await this.browser.newContext({
      viewport: { width: s.v.width, height: s.v.height },
      locale: s.v.locale,
      acceptDownloads: false,
      serviceWorkers: "block",
    });
    const p = await ctx.newPage();
    ctx.on("page", (other) => {
      if (other !== p) other.close().catch(() => {});
    });
    p.on("close", () => {
      if (this.roles.get(role) === p) this.roles.delete(role);
      ctx.close().catch(() => {});
    });
    await ctx.route("**/*", (route) => {
      const req = route.request();
      if (req.isNavigationRequest() && new URL(req.url()).origin !== s.origin)
        return route.abort();
      return route.continue();
    });
    p.on("framenavigated", (frame) => {
      if (frame === p.mainFrame() && !p.url().startsWith(s.origin + "/"))
        p.close().catch(() => {});
    });
    try {
      await p.goto(s.url, { waitUntil: "domcontentloaded", timeout: 20000 });
      if (generation !== this.generation || target(p.url()).origin !== s.origin)
        throw Error();
      this.roles.set(role, p);
    } catch {
      await ctx.close().catch(() => {});
      throw Error("Use a reachable same-origin login page");
    }
  }
  async compare(s, path, selector, shot, lightweight) {
    const url = path ? target(new URL(path, s.origin).href) : null;
    if (
      url &&
      (url.origin !== s.origin ||
        url.search ||
        url.hash ||
        !path.startsWith("/"))
    )
      throw Error("Use a same-origin path without parameters");
    if (typeof selector !== "string" || selector.length > 300)
      throw Error("Invalid selector");
    return Promise.all(
      ["A", "B"].map(async (role) => {
        const p = this.roles.get(role);
        if (!p || target(p.url()).origin !== s.origin)
          throw Error("Open both test sessions first");
        if (url) await p.goto(url.href, { waitUntil: "load", timeout: 16000 });
        if (target(p.url()).origin !== s.origin) throw Error("Outside project");
        const visible = selector
          ? await p
              .locator("css=" + selector)
              .first()
              .isVisible()
          : null;
        return {
          role,
          route: target(p.url()).pathname,
          visible,
          issues: await p.evaluate(lightweight),
          image: await shot(p),
        };
      }),
    );
  }
}
module.exports = { Roles, memory, mock, intercept };
