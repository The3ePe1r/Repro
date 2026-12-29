const { _android } = require("playwright");
const { randomUUID } = require("node:crypto");
const { target } = require("./rules.cjs");
const { audit } = require("./inspect.cjs");

// Device handles and serial numbers stay in the bridge process. Do not
// install a driver or start a browser when listing devices.
class DeviceBridge {
  constructor(android = _android) {
    this.android = android;
    this.devices = new Map();
  }
  async close() {
    const devices = [...this.devices.values()];
    this.devices.clear();
    await Promise.allSettled(devices.map((d) => d.close()));
  }
  async list() {
    if (this.busy) throw Error("A phone capture is in progress");
    this.busy = true;
    try {
      await this.close();
      const devices = await this.android.devices({
        host: "127.0.0.1",
        port: 5037,
        omitDriverInstall: true,
      });
      return devices.map((device, i) => {
        const id = randomUUID();
        this.devices.set(id, device);
        return {
          id,
          model: device.model() + " · " + (i + 1),
          emulator: device.serial().startsWith("emulator-"),
        };
      });
    } catch {
      throw Error(
        "Start the Android SDK ADB server, connect your device and authorize USB debugging.",
      );
    } finally {
      this.busy = false;
    }
  }
  async capture({ id, raw, approved }) {
    const device = this.devices.get(id);
    if (this.busy || !device || approved !== true)
      throw Error("Select and approve a connected Android phone");
    const u = target(raw);
    if (u.search || u.hash)
      throw Error("Remove query strings and fragments before sharing");
    this.busy = true;
    let context, page;
    try {
      const timer = AbortSignal.timeout(60000);
      const work = async () => {
        context = await device.launchBrowser({
          acceptDownloads: false,
          serviceWorkers: "block",
          viewport: null,
        });
        timer.throwIfAborted();
        page = await context.newPage();
        await page.route("**/*", (route) => {
          const req = route.request();
          if (
            !["GET", "HEAD", "OPTIONS"].includes(req.method()) ||
            new URL(req.url()).origin !== u.origin
          )
            return route.abort();
          return route.continue();
        });
        await page.routeWebSocket("**", (ws) => ws.close());
        const response = await page.goto(u.href, {
          waitUntil: "load",
          timeout: 20000,
        });
        if (!response?.ok() || new URL(page.url()).origin !== u.origin)
          throw Error("Phone could not load the entry page");
        const image = (
          await page.screenshot({ type: "jpeg", quality: 85, timeout: 12000 })
        ).toString("base64");
        const { issues } = await audit(page, [], false);
        const viewport = await page.evaluate(() => [
          innerWidth,
          innerHeight,
          devicePixelRatio,
        ]);
        return {
          image,
          viewport,
          issues: issues.slice(0, 40),
          model: device.model(),
          status: response.status(),
        };
      };
      return await Promise.race([
        work(),
        new Promise((_, reject) =>
          timer.addEventListener(
            "abort",
            () =>
              reject(
                Error("Phone timed out. Check Chrome and USB authorization."),
              ),
            { once: true },
          ),
        ),
      ]);
    } finally {
      await page?.close().catch(() => {});
      await context?.close().catch(() => {});
      await this.close();
      this.busy = false;
    }
  }
}
module.exports = { DeviceBridge };
