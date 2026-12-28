const fs = require("node:fs"),
  path = require("node:path");
const bin = fs
  .readdirSync("release", { recursive: true })
  .find((f) =>
    /^(win[^/]*-unpacked\/Repro.exe|linux[^/]*-unpacked\/repro|mac[^/]*\/Repro.app\/Contents\/MacOS\/Repro)$/.test(
      f.replaceAll("\\", "/"),
    ),
  );
if (!bin) throw Error("Packaged binary not found");
process.env.REPRO_BINARY = path.resolve("release", bin);
require("./smoke.cjs");
