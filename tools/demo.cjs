const { execFileSync } = require("node:child_process");
const files = ["welcome", "workspace", "breakpoints", "reports"];
execFileSync(
  "ffmpeg",
  [
    "-v",
    "error",
    "-y",
    ...files.flatMap((n) => [
      "-loop",
      "1",
      "-t",
      "4",
      "-i",
      "release/" + n + ".png",
    ]),
    "-filter_complex",
    files
      .map(
        (_, i) =>
          "[" +
          i +
          ":v]scale=1280:810:force_original_aspect_ratio=decrease,pad=1280:810:(ow-iw)/2:(oh-ih)/2,setsar=1,format=yuv420p[v" +
          i +
          "]",
      )
      .join(";") + ";[v0][v1][v2][v3]concat=n=4:v=1:a=0[v]",
    "-map",
    "[v]",
    "-an",
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-movflags",
    "+faststart",
    "release/Repro-demo.mp4",
  ],
  { stdio: "inherit" },
);
