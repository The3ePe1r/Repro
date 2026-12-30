const path = require("node:path");
const fs = require("node:fs/promises");
const { pathToFileURL } = require("node:url");
const { spawn } = require("node:child_process");
const { prepareExtension } = require("./extension.cjs");

const pages = {
  chrome: "chrome://extensions",
  edge: "edge://extensions",
  firefox: "about:debugging#/runtime/this-firefox",
};

function browserPage(browser) {
  if (typeof browser !== "string" || !Object.hasOwn(pages, browser))
    throw Error("Unknown browser");
  return pages[browser];
}

// Only use fixed browser installations and argument vectors. Never accept a command from a renderer.
function launchOptions(
  browser,
  target,
  platform = process.platform,
  env = process.env,
) {
  browserPage(browser);
  const args = browser === "firefox" ? ["-url", target] : [target];
  if (platform === "darwin") {
    const id = {
      chrome: "com.google.Chrome",
      edge: "com.microsoft.edgemac",
      firefox: "org.mozilla.firefox",
    }[browser];
    return [["/usr/bin/open", ["-b", id, target]]];
  }
  if (platform === "win32") {
    const exe = {
      chrome: "Google/Chrome/Application/chrome.exe",
      edge: "Microsoft/Edge/Application/msedge.exe",
      firefox: "Mozilla Firefox/firefox.exe",
    }[browser];
    return [
      ...new Set([
        env.ProgramW6432,
        env.ProgramFiles,
        env["ProgramFiles(x86)"],
        env.LOCALAPPDATA,
      ]),
    ]
      .filter((dir) => dir && path.win32.isAbsolute(dir))
      .map((dir) => [path.win32.join(dir, exe), args]);
  }
  const bins = {
    chrome: [
      "/usr/bin/google-chrome",
      "/usr/bin/google-chrome-stable",
      "/opt/google/chrome/google-chrome",
    ],
    edge: [
      "/usr/bin/microsoft-edge",
      "/usr/bin/microsoft-edge-stable",
      "/opt/microsoft/msedge/msedge",
    ],
    firefox: [
      "/usr/bin/firefox",
      "/usr/bin/firefox-esr",
      "/snap/bin/firefox",
      "/opt/firefox/firefox",
    ],
  }[browser];
  return bins.map((bin) => [bin, args]);
}

function start(exe, args) {
  return new Promise((resolve) => {
    const child = spawn(exe, args, {
      stdio: "ignore",
      detached: true,
      shell: false,
    });
    let timer;
    function finish(ok) {
      clearTimeout(timer);
      child.unref();
      resolve(ok);
    }
    child.once("error", () => finish(false));
    child.once("exit", (code) => finish(code === 0));
    child.once("spawn", () => {
      timer = setTimeout(() => finish(true), 700);
    });
  });
}

async function launchSetup(
  { appRoot, userData, browser, fa, clipboard },
  run = start,
) {
  const page = browserPage(browser);
  const folder = await prepareExtension(appRoot, userData, browser);
  const firefox = browser === "firefox";
  const address = firefox ? path.join(folder, "manifest.json") : folder;
  let target = page;
  if (!firefox) {
    // Chromium rejects internal URLs from external apps. Open a self-contained offline guide.
    const html = await fs.readFile(
      path.join(appRoot, "desktop", "extension-guide.html"),
      "utf8",
    );
    const text = html
      .replaceAll("BROWSER_NAME", browser === "edge" ? "Edge" : "Chrome")
      .replaceAll("BROWSER_URL", page)
      .replace(
        'lang="en" dir="ltr"',
        fa ? 'lang="fa" dir="rtl"' : 'lang="en" dir="ltr"',
      );
    const dir = path.dirname(folder);
    const file = path.join(
      dir,
      "setup-" + browser + (fa ? "-fa" : "") + ".html",
    );
    const temp = await fs.mkdtemp(path.join(dir, "guide-"));
    try {
      const draft = path.join(temp, "guide.html");
      await fs.writeFile(draft, text, { flag: "wx", mode: 0o600 });
      await fs.rename(draft, file);
    } finally {
      await fs.rm(temp, { force: true, recursive: true });
    }
    target = pathToFileURL(file).href;
  }
  let copied = false;
  try {
    clipboard.writeText(address);
    copied = true;
  } catch {}
  for (const [bin, args] of launchOptions(browser, target)) {
    if (await run(bin, args)) return { address, launched: true, copied };
  }
  return { address, launched: false, copied };
}
module.exports = { browserPage, launchOptions, launchSetup };
