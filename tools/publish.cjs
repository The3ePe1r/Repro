// Explicitly invoked by the project owner. Never runs as an install step.
const fs = require("node:fs"),
  path = require("node:path");
const { execFileSync } = require("node:child_process");
process.chdir(path.join(__dirname, ".."));
const run = (bin, ...args) => execFileSync(bin, args, { stdio: "inherit" });
const owner = "The3ePe1r",
  repo = owner + "/Repro";
if (
  execFileSync("gh", ["api", "user", "--jq", ".login"], {
    encoding: "utf8",
  }).trim() !== owner
)
  throw Error("Use gh auth login for " + owner);
if (fs.existsSync(".git"))
  throw Error("Already initialized. Check git status and existing remote.");
if (!fs.existsSync("package-lock.json"))
  throw Error("Install dependencies first.");
run("git", "init", "-b", "main");
run(
  "git",
  "add",
  "--",
  "src",
  "desktop",
  "tests",
  "tools",
  "extension",
  ".github",
  "README.md",
  "LICENSE",
  ".gitignore",
  "package.json",
  "package-lock.json",
  "index.html",
  "tsconfig.json",
  "docs",
);
run(
  "git",
  "commit",
  "-m",
  "Release Repro desktop candidate with browser tests and CI",
);
run(
  "gh",
  "repo",
  "create",
  repo,
  "--public",
  "--source=.",
  "--remote=origin",
  "--push",
);
const tag = "v" + require("../package.json").version;
run("git", "tag", tag);
run("git", "push", "origin", tag);
