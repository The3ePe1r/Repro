const {
  app,
  ipcMain,
  BrowserWindow,
  dialog,
  shell,
  clipboard,
  Menu,
} = require("electron");
const path = require("node:path"),
  fs = require("node:fs"),
  crypto = require("node:crypto");
const { pathToFileURL } = require("node:url");
if (app.isPackaged)
  process.env.PLAYWRIGHT_BROWSERS_PATH = path.join(
    process.resourcesPath,
    "browsers",
  );
const { DatabaseSync } = require("node:sqlite");
const { Lab, diff } = require("./lab.cjs");
const { defaults, recipe, view, step } = require("./schema.cjs");
const { target } = require("./rules.cjs");
const { summary, render, exportTest } = require("./report.cjs");
const { remote, android, submit } = require("./connect.cjs");
const entry = pathToFileURL(path.join(__dirname, "../dist/index.html")).href;
let win,
  db,
  opening = false,
  quitting = false,
  external;
const send = (kind, data) => {
  if (win && !win.isDestroyed()) win.webContents.send("update", kind, data);
};
const lab = new Lab(send);
const { prepareExtension } = require("./extension.cjs");
const { browserPage, launchSetup } = require("./extension-launch.cjs");
const { decodeCapture } = require("./capture.cjs");
const { Roles, mock } = require("./experiments.cjs");
const { Sources, identify } = require("./source.cjs");
const { shot, lightweight } = require("./studio.cjs");
const roles = new Roles(),
  sources = new Sources();
let pendingCapture, roleSource;
async function resetTools() {
  sources.clear();
  roleSource = undefined;
  await roles.close();
}
const { Fresh } = require("./fresh.cjs");
const { workflow } = require("./fresh-workflow.cjs");
const fresh = new Fresh(send);
const { Discovery } = require("./discovery.cjs");
const discovery = new Discovery(send);
const { Sandbox } = require("./detective.cjs");
const { historyWorkflow } = require("./history.cjs");
const { Phone } = require("./phone.cjs");
const sandbox = new Sandbox(),
  bridge = new Phone();
const hash = (v) =>
  crypto.createHash("sha256").update(JSON.stringify(v)).digest("hex");
function saved() {
  return db
    .prepare("select name, updated from workspace order by updated desc")
    .all();
}
function workspace(name) {
  const row = db.prepare("select cfg from workspace where name=?").get(name);
  if (!row) throw Error("Project not found");
  return recipe.parse(JSON.parse(row.cfg));
}
function requested(url) {
  try {
    const u = new URL(url);
    if (u.protocol === "repro:" && u.hostname === "capture") {
      pendingCapture = decodeCapture(u.searchParams.get("data"));
      if (win) {
        send("capture", "");
        win.show();
        win.focus();
      }
      return;
    }
    if (u.protocol === "repro:" && u.hostname === "open") {
      const addr = target(u.searchParams.get("url"));
      external = addr.origin + addr.pathname;
      if (win) {
        send("url", external);
        win.show();
        win.focus();
      }
    }
  } catch {}
}
async function save(name, bytes) {
  const { filePath, canceled } = await dialog.showSaveDialog(win, {
    defaultPath: name,
  });
  if (!canceled) {
    await fs.promises.writeFile(filePath, bytes);
    return "Saved";
  }
  return "Cancelled";
}
async function importFile() {
  const r = await dialog.showOpenDialog(win, {
    properties: ["openFile"],
    filters: [{ name: "Repro recipe", extensions: ["json"] }],
  });
  if (r.canceled) return null;
  if (fs.statSync(r.filePaths[0]).size > 500000)
    throw Error("Recipe exceeds 500 KB");
  return recipe.parse(
    JSON.parse(await fs.promises.readFile(r.filePaths[0], "utf8")),
  );
}
async function pdf(data) {
  const paper = new BrowserWindow({
    show: false,
    webPreferences: { sandbox: true, javaScript: false },
  });
  try {
    await paper.loadURL(
      "data:text/html;charset=utf-8," +
        encodeURIComponent(render(data, "html")),
    );
    return await paper.webContents.printToPDF({ printBackground: true });
  } finally {
    paper.destroy();
  }
}
function history() {
  return db
    .prepare("select id,created,origin,n from runs order by id desc limit 60")
    .all();
}
function getRun(id) {
  const row = db.prepare("select report from runs where id=?").get(id);
  if (!row) throw Error("Run not found");
  return JSON.parse(row.report);
}
async function review() {
  await Promise.all(
    lab.slots.map(async (s) => {
      await lab.check(s.id);
    }),
  );
  const data = summary(lab);
  db.prepare("insert into runs(created,origin,n,report) values(?,?,?,?)").run(
    data.time,
    data.origin,
    data.views.flatMap((v) => v.issues).length,
    JSON.stringify(data),
  );
  db.exec(
    "delete from runs where id not in (select id from runs order by id desc limit 60)",
  );
  return { data, history: history() };
}
async function capture(id, mask) {
  const p = lab.slot(id).page;
  const masks = (mask || "")
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean)
    .map((x) => p.locator("css=" + x));
  return p.screenshot({
    type: "png",
    scale: "css",
    animations: "disabled",
    mask: masks,
    maskColor: "#888888",
  });
}
async function dispatch(e, cmd, args) {
  if (
    e.sender !== win.webContents ||
    e.senderFrame !== win.webContents.mainFrame ||
    e.senderFrame.url !== entry
  )
    throw Error("Forbidden sender");
  const a = args || {},
    id = a.id ?? 0;
  if (opening && cmd !== "initial") throw Error("Loading browsers");
  if (lab.busy && !["pause", "cancel", "frame", "state"].includes(cmd))
    throw Error("Stop the scan first");
  switch (cmd) {
    case "initial":
      return { defaults, saved: saved(), history: history(), external };
    case "load":
      return workspace(a.name);
    case "import":
      return importFile();
    case "fresh-workflow":
      return save("repro-fresh.yml", workflow(a.raw));
    case "fresh-start":
      return fresh.run(a);
    case "fresh-local":
      return fresh.preview(a);
    case "fresh-stop":
      fresh.stop();
      return;
    case "fresh-link":
      if (
        !/^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_-][a-z0-9_.-]{0,99}$/i.test(
          a.repo,
        ) ||
        !Number.isSafeInteger(a.runId) ||
        a.runId < 1
      )
        throw Error("Invalid workflow link");
      return shell.openExternal(
        "https://github.com/" + a.repo + "/actions/runs/" + a.runId,
      );
    case "extension-launch":
      return launchSetup({
        appRoot: app.getAppPath(),
        userData: app.getPath("userData"),
        browser: a.browser,
        fa: a.fa === true,
        clipboard,
      });
    case "extension-setup": {
      const folder = await prepareExtension(
        app.getAppPath(),
        app.getPath("userData"),
        a.browser,
      );
      const address =
        a.browser === "firefox" ? path.join(folder, "manifest.json") : folder;
      return {
        address,
        opened: !(await shell.openPath(folder).catch(() => "failed")),
      };
    }
    case "extension-copy": {
      const page = browserPage(a.browser);
      if (a.path === true) {
        const folder = await prepareExtension(
          app.getAppPath(),
          app.getPath("userData"),
          a.browser,
        );
        clipboard.writeText(
          a.browser === "firefox" ? path.join(folder, "manifest.json") : folder,
        );
      } else clipboard.writeText(page);
      return;
    }
    case "bug-pending": {
      const value = pendingCapture;
      pendingCapture = null;
      return value;
    }
    case "bug-scroll": {
      const p = lab.slot(id).page;
      if (!Number.isFinite(a.amount) || a.amount < 0 || a.amount > 1)
        throw Error("Invalid position");
      await p.waitForLoadState("load", { timeout: 8000 });
      await p.evaluate(() =>
        Promise.race([
          document.fonts.ready.then(() => true),
          new Promise((r) => setTimeout(r, 1500)),
        ]),
      );
      return lab.action(id, { type: "scroll", amount: a.amount }, false);
    }
    case "bug-import":
      return decodeCapture(a.raw);
    case "mock-get":
      return lab.slot(id).mock || null;
    case "mock-set":
      return mock(lab.slot(id), a.rule);
    case "mock-reload": {
      const s = lab.slot(id);
      await s.page.reload({ waitUntil: "load", timeout: 16000 });
      return s.mock || null;
    }
    case "source-pick": {
      const p = lab.slot(id).page;
      return p.evaluate(() =>
        Array.from(document.querySelectorAll("body *"))
          .slice(0, 1500)
          .filter((el) => el.getClientRects().length)
          .map((el) => {
            const path = [];
            while (el && el !== document.body) {
              if (el.id) {
                path.unshift("#" + CSS.escape(el.id));
                break;
              }
              path.unshift(
                el.localName +
                  ":nth-child(" +
                  (Array.prototype.indexOf.call(el.parentElement.children, el) +
                    1) +
                  ")",
              );
              el = el.parentElement;
            }
            return path.join(">");
          })
          .filter((q) => q.length <= 500)
          .slice(0, 250),
      );
    }
    case "source-find": {
      if (typeof a.selector !== "string" || a.selector.length > 500)
        throw Error("Invalid selector");
      const el = lab.slot(id).page.locator("css=" + a.selector);
      if ((await el.count()) !== 1) throw Error("Choose one element");
      const info = await el.evaluate(identify);
      const f = await dialog.showOpenDialog(win, {
        title: "Select your source folder",
        properties: ["openDirectory"],
      });
      if (f.canceled) return null;
      return sources.scan(f.filePaths[0], info);
    }
    case "source-code":
      return shell.openExternal(await sources.editor(a.key));
    case "role-open": {
      const s = lab.slot(id);
      if ((s.v.url || lab.cfg.url) === "demo")
        throw Error("Use a test site with sign-in");
      if (roleSource !== s) {
        await roles.close();
        roleSource = s;
      }
      return roles.open(s, a.role);
    }
    case "role-compare": {
      const s = lab.slot(id);
      if (roleSource !== s) throw Error("Open test sessions for this view");
      return roles.compare(s, a.path, a.selector, shot, lightweight);
    }
    case "role-clear":
      return roles.close();
    case "studio-run":
      return lab.studio.run(a);
    case "studio-cancel":
      return lab.studio.cancel();
    case "studio-tape":
      await lab.studio.queue;
      return lab.studio.info();
    case "studio-start":
      if (a.consent !== true || !Number.isInteger(id))
        throw Error("Confirm recording first");
      await lab.studio.start(id);
      return lab.studio.info();
    case "studio-stop":
      await lab.studio.queue;
      lab.studio.record = null;
      return lab.studio.info();
    case "studio-clear":
      lab.studio.clear();
      return lab.studio.info();
    case "studio-frame":
      return lab.studio.tape.find((f) => f.seq === a.seq)?.image;
    case "bridge-list":
      return bridge.list();
    case "bridge-close":
      return bridge.close();
    case "bridge-capture":
      return bridge.capture(a);
    case "history-workflow":
      return save(
        "repro-radar.yml",
        historyWorkflow(discovery.lookup(a.finding)),
      );
    case "fix-inspect": {
      if (a.finding) {
        const { row, url, html } = discovery.lookup(a.finding);
        if (
          !Number.isInteger(a.width) ||
          a.width < row.start ||
          a.width > row.end ||
          (a.width - row.start) % row.profile.step
        )
          throw Error("Choose a sampled width");
        return sandbox.inspect({
          url,
          html,
          profile: row.profile,
          width: a.width,
          selector: row.issue.selector,
        });
      }
      const s = lab.slot(id);
      if (
        typeof a.selector !== "string" ||
        !a.selector.trim() ||
        a.selector.length > 500
      )
        throw Error("Enter a CSS selector");
      const demo = (s.v.url || lab.cfg.url) === "demo";
      return sandbox.inspect({
        url: s.url,
        html: demo
          ? fs.readFileSync(path.join(__dirname, "demo.html"), "utf8")
          : null,
        profile: s.v,
        width: s.v.width,
        selector: a.selector,
      });
    }
    case "fix-preview":
      return sandbox.compare(a);
    case "fix-stop":
      return sandbox.reset();
    case "fix-patch": {
      const patch = sandbox.patch(a);
      if (!a.save) return patch;
      return save("repro-fix.patch", patch);
    }
    case "discover":
      return discovery.run(lab.slot(id).v.url || lab.cfg.url, a);
    case "discover-stop":
      discovery.cancel();
      return;
    case "discover-replay":
      return discovery.replay(a.finding, a.width, a.inspect);
    case "discover-test":
      return save("repro-regression.cjs", discovery.test(a.finding));
    case "open": {
      await resetTools();
      sandbox.reset();
      discovery.reset();
      opening = true;
      try {
        const cfg = recipe.parse(a.cfg);
        if (a.cloud) {
          if (
            cfg.views.length !== 1 ||
            cfg.views[0].engine !== "chromium" ||
            !cfg.url.startsWith("https://") ||
            cfg.views[0].url
          )
            throw Error("Use a single Chromium view and one public HTTPS URL");
        }
        const result = await lab.open(
          cfg,
          a.cloud ? remote(a.user, a.key) : undefined,
        );
        return result;
      } finally {
        opening = false;
      }
    }
    case "home":
      await resetTools();
      sandbox.reset();
      discovery.reset();
      await lab.close();
      return saved();
    case "save": {
      if (!a.name?.trim()) throw Error("Give the workspace a name");
      db.prepare("insert or replace into workspace values(?,?,?)").run(
        a.name.trim().slice(0, 90),
        JSON.stringify(lab.dna()),
        Date.now(),
      );
      return saved();
    }
    case "remove":
      db.prepare("delete from workspace where name=?").run(a.name);
      return saved();
    case "clear":
      db.exec(
        "delete from workspace;delete from runs;delete from baselines;vacuum",
      );
      return [];
    case "state":
      return lab.state();
    case "frame":
      return (await lab.frame(id)).toString("base64");
    case "shot":
      return save("Repro-" + id + ".png", await lab.frame(id, true));
    case "scan":
      return lab.scan(id, a);
    case "pause":
      lab.paused = !lab.paused;
      return lab.paused;
    case "cancel":
      lab.stop = true;
      return;
    case "resize": {
      const s = lab.slot(id),
        v = view.parse({
          ...s.v,
          width: a.width,
          height: a.height || s.v.height,
        });
      await s.page.setViewportSize({ width: v.width, height: v.height });
      Object.assign(s.v, v);
      await lab.studio.capture(id, "resize");
      await lab.check(id, false);
      return lab.state();
    }
    case "review":
      return review();
    case "snapshot": {
      const p = lab.slot(id).page;
      return p.evaluate(() =>
        Array.from(
          document.querySelectorAll(
            "h1,h2,h3,button,a[href],input,select,img,main,footer,[role]",
          ),
        )
          .slice(0, 200)
          .map((el) => ({
            tag: el.localName,
            id: el.id,
            role: el.getAttribute("role"),
            visible: !!el.getClientRects().length,
            width: Math.round(el.getBoundingClientRect().width),
          })),
      );
    }
    case "click":
      await lab.click(id, a.x, a.y, a.mirror, a.kind);
      return lab.steps;
    case "action":
      return lab.action(id, a.step, a.mirror);
    case "input-sync": {
      const s = lab.slot(id);
      const value = await s.page.evaluate(() => {
        const el = document.activeElement;
        if (
          !el ||
          !el.matches("input[type=search],input[type=text]") ||
          el.closest("form") ||
          !el.id ||
          /token|secret|password|credit|address|phone|otp|email|card|user/i.test(
            [el.name, el.id, el.autocomplete].join(" "),
          )
        )
          return null;
        return { selector: "#" + CSS.escape(el.id), value: el.value };
      });
      if (!value)
        throw Error(
          "Only standalone text/search fields with an ID can be synced",
        );
      return lab.action(id, { ...value, type: "input" }, true);
    }
    case "type": {
      const s = lab.slot(id),
        p = s.page;
      if (a.key.length === 1) await p.keyboard.insertText(a.key);
      else if (
        [
          "Tab",
          "Enter",
          "Escape",
          "Backspace",
          "ArrowDown",
          "ArrowUp",
          "ArrowLeft",
          "ArrowRight",
          "Delete",
          "Space",
        ].includes(a.key)
      )
        await p.keyboard.press(a.key);
      await lab.studio.capture(id, "key");
      return;
    }
    case "wheel": {
      const p = lab.slot(id).page;
      const n = await p.evaluate(
        (delta) =>
          Math.max(
            0,
            Math.min(
              1,
              (scrollY + delta) /
                Math.max(
                  1,
                  document.documentElement.scrollHeight - innerHeight,
                ),
            ),
          ),
        a.dy,
      );
      return lab.action(id, { type: "scroll", amount: n }, a.mirror);
    }
    case "record":
      lab.record = !!a.on;
      return lab.steps;
    case "steps":
      lab.steps = step.array().max(200).parse(a.steps);
      return lab.steps;
    case "replay":
      lab.stop = false;
      lab.record = false;
      return Promise.all(
        lab.slots
          .filter((s) => a.all || s.id === id)
          .map((s) => lab.replay(s.id, lab.steps)),
      );
    case "rules":
      lab.cfg = recipe.parse({
        ...lab.cfg,
        rules: a.rules,
        ignored: a.ignored,
      });
      return lab.cfg;
    case "chaos":
      await Promise.all(
        lab.slots
          .filter((s) => a.all || s.id === id)
          .map((s) => lab.simulate(s.id, a)),
      );
      return lab.state();
    case "stress":
      await Promise.all(
        lab.slots
          .filter((s) => a.all || s.id === id)
          .map((s) => lab.stress(s.id, a.mode)),
      );
      return lab.state();
    case "inspect": {
      const p = lab.slot(id).page;
      return p
        .locator("css=" + a.selector)
        .first()
        .evaluate((el) => {
          el.scrollIntoView({ block: "center" });
          el.animate(
            [
              { outline: "4px solid #ff5938" },
              { outline: "4px solid transparent" },
            ],
            2500,
          );
          const r = el.getBoundingClientRect(),
            css = getComputedStyle(el);
          return {
            tag: el.localName,
            width: Math.round(r.width),
            height: Math.round(r.height),
            parent: el.parentElement?.clientWidth,
            display: css.display,
            position: css.position,
            margin: css.margin,
            padding: css.padding,
            overflow: css.overflow,
            font: css.fontSize,
            color: css.color,
            children: Array.from(el.children)
              .map((c) => c.localName)
              .slice(0, 20),
          };
        });
    }
    case "baseline":
    case "compare": {
      const s = lab.slot(id),
        key = hash([s.url, s.v.engine, s.v.width, s.v.height, s.v.dpr, a.mask]),
        current = await capture(id, a.mask);
      if (cmd === "baseline") {
        db.prepare("insert or replace into baselines values(?,?)").run(
          key,
          current,
        );
        return "Baseline saved";
      }
      const base =
        a.other < 0
          ? db.prepare("select image from baselines where key=?").get(key)
              ?.image
          : await capture(a.other, a.mask);
      if (!base)
        throw Error("Save a baseline with this exact view and mask first.");
      return {
        ...(await diff(Buffer.from(base), current, a.threshold)),
        before: Buffer.from(base).toString("base64"),
        after: current.toString("base64"),
      };
    }
    case "report":
      return a.run ? getRun(a.run) : summary(lab);
    case "export": {
      const info = a.run ? getRun(a.run) : summary(lab);
      if (a.format === "recipe")
        return save("repro.json", JSON.stringify(lab.dna(), null, 2));
      if (a.format === "test")
        return save("repro.spec.ts", exportTest(lab.dna()));
      if (!["pdf", "html", "md", "json"].includes(a.format))
        throw Error("Invalid format");
      return save(
        "report." + a.format,
        a.format === "pdf" ? await pdf(info) : render(info, a.format),
      );
    }
    case "issue":
      return submit({
        provider: a.provider,
        user: a.user,
        project: a.project,
        title: a.title,
        body: a.body,
        token: a.token,
      });
    case "android":
      return android(a.user, a.key, a.model, target(lab.cfg.url).href).catch(
        () => {
          throw Error(
            "Android session failed. Check credentials, device and plan.",
          );
        },
      );
    case "updates":
      return shell.openExternal("https://github.com/The3ePe1r/Repro/releases");
    default:
      throw Error("Unknown command");
  }
}
app.on("open-url", (e, url) => {
  e.preventDefault();
  requested(url);
});
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", (_, argv) => argv.forEach(requested));
  app.whenReady().then(() => {
    process.argv.forEach(requested);
    if (app.isPackaged) app.setAsDefaultProtocolClient("repro");
    db = new DatabaseSync(path.join(app.getPath("userData"), "repro.sqlite"));
    db.exec(
      "create table if not exists workspace(name text primary key,cfg text,updated integer); create table if not exists runs(id integer primary key,created text,origin text,n integer,report text); create table if not exists baselines(key text primary key,image blob)",
    );
    ipcMain.handle("lab", dispatch);
    Menu.setApplicationMenu(null);
    win = new BrowserWindow({
      width: 1480,
      height: 940,
      minWidth: 1060,
      minHeight: 720,
      backgroundColor: "#111316",
      webPreferences: {
        preload: path.join(__dirname, "preload.cjs"),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: true,
      },
    });
    win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    win.webContents.on("will-navigate", (e) => e.preventDefault());
    win.webContents.session.setPermissionRequestHandler((wc, p, cb) =>
      cb(false),
    );
    win.on("close", (e) => {
      if (!quitting) {
        e.preventDefault();
        quitting = true;
        win.hide();
        discovery.cancel();
        fresh.stop();
        sandbox.reset();
        Promise.allSettled([lab.close(), bridge.close(), resetTools()]).finally(
          () => {
            db.close();
            app.quit();
          },
        );
      }
    });
    win.loadURL(entry);
  });
}
