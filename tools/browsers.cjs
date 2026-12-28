const path = require("node:path");
const { execFileSync } = require("node:child_process");
execFileSync(
  process.execPath,
  [
    path.join(
      path.dirname(require.resolve("playwright/package.json")),
      "cli.js",
    ),
    "install",
    "--only-shell",
    "chromium",
    "firefox",
    "webkit",
  ],
  {
    stdio: "inherit",
    env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: path.resolve("browsers") },
  },
);
