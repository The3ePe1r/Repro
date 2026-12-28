// The same code runs on the developer's machine and in the generated workflow.
// Keep this function self-contained. No GitHub credentials are passed to it.
async function sample(chromium, config, token, size, hosted, signal) {
  const viewport =
    size === "phone"
      ? { width: 390, height: 844 }
      : { width: 1366, height: 768 };
  const started = Date.now();
  const dest = new URL(config.url);
  const args = [];
  if (config.kind === "https") {
    const { BlockList } = require("node:net");
    const reserved = new BlockList();
    for (const [ip, prefix] of [
      ["0.0.0.0", 8],
      ["10.0.0.0", 8],
      ["100.64.0.0", 10],
      ["127.0.0.0", 8],
      ["169.254.0.0", 16],
      ["172.16.0.0", 12],
      ["192.0.0.0", 24],
      ["192.0.2.0", 24],
      ["192.88.99.0", 24],
      ["192.168.0.0", 16],
      ["198.18.0.0", 15],
      ["198.51.100.0", 24],
      ["203.0.113.0", 24],
      ["224.0.0.0", 3],
      ["168.63.129.16", 32],
    ])
      reserved.addSubnet(ip, prefix);
    const addresses = await require("node:dns").promises.resolve4(
      dest.hostname,
    );
    if (!addresses.length || addresses.some((ip) => reserved.check(ip)))
      throw Error("A public IPv4 destination is required");
    args.push(
      "--no-proxy-server",
      "--host-resolver-rules=MAP " +
        dest.hostname +
        " " +
        addresses[0] +
        ", MAP * ~NOTFOUND",
    );
  }
  signal?.throwIfAborted();
  const browser = await chromium.launch({
    headless: true,
    ...(hosted ? { channel: "chrome" } : {}),
    args,
    timeout: 30000,
  });
  const cancel = () => void browser.close().catch(() => {});
  signal?.addEventListener("abort", cancel, { once: true });
  try {
    signal?.throwIfAborted();
    const ctx = await browser.newContext({
      viewport,
      locale: "en-US",
      timezoneId: "UTC",
      deviceScaleFactor: 1,
      serviceWorkers: "block",
      acceptDownloads: false,
      reducedMotion: "reduce",
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(10000);
    let blocked = 0,
      errors = 0,
      failed = 0;
    ctx.on("page", (other) => {
      if (other !== page) void other.close().catch(() => {});
    });
    await ctx.routeWebSocket("**/*", (ws) => {
      blocked++;
      void ws.close();
    });
    await ctx.route("**/*", async (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (
        url.origin !== dest.origin ||
        url.username ||
        url.password ||
        !["GET", "HEAD", "OPTIONS"].includes(req.method())
      ) {
        blocked++;
        return route.abort();
      }
      if (config.kind === "demo") {
        if (req.url() === config.url)
          return route.fulfill({ contentType: "text/html", body: config.html });
        return route.fulfill({ status: 204, body: "" });
      }
      return route.continue();
    });
    // Playwright routing alone cannot intercept every HTTP redirect.
    const session = await ctx.newCDPSession(page);
    await session.send("Network.enable");
    await session.send("Network.setBlockedURLs", {
      urlPatterns: [
        { urlPattern: dest.origin + "/*", block: false },
        { urlPattern: "http://*:*/*", block: true },
        { urlPattern: "https://*:*/*", block: true },
      ],
    });
    page.on("pageerror", () => errors++);
    page.on("response", (r) => {
      if (r.status() >= 400) failed++;
    });
    page.on("requestfailed", () => failed++);
    const res = await page.goto(config.url, {
      waitUntil: "load",
      timeout: 25000,
    });
    if (!res || new URL(page.url()).origin !== dest.origin)
      throw Error("Entry page unavailable or redirected outside scope");
    await page.evaluate(() =>
      Promise.race([
        document.fonts.ready.then(() => true),
        new Promise((r) => setTimeout(r, 1500)),
      ]),
    );
    await page.waitForTimeout(250);
    const metrics = await page.evaluate(() => {
      const root = document.documentElement;
      let clipped = 0;
      for (const el of document.querySelectorAll(
        "button,a[href],[role=button]",
      )) {
        const css = getComputedStyle(el);
        if (
          el.clientWidth &&
          el.textContent.trim() &&
          css.visibility !== "hidden" &&
          css.textOverflow !== "ellipsis" &&
          ["hidden", "clip"].includes(css.overflowX) &&
          el.scrollWidth > el.clientWidth + 1
        )
          clipped++;
      }
      return {
        overflow: Math.max(0, root.scrollWidth - root.clientWidth),
        clipped,
        empty:
          !document.body?.innerText.trim() &&
          !document.querySelector("img,svg,canvas,video"),
      };
    });
    const image = await page.screenshot({
      type: "jpeg",
      quality: 83,
      scale: "css",
      animations: "disabled",
    });
    return {
      token,
      size,
      platform: process.platform,
      version: browser.version(),
      status: res.status(),
      blocked,
      failed,
      errors,
      ...metrics,
      ms: Date.now() - started,
      image: image.toString("base64"),
    };
  } finally {
    signal?.removeEventListener("abort", cancel);
    await browser.close().catch(() => {});
  }
}
module.exports = { sample };
