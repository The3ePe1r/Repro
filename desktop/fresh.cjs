const { z } = require("zod");
const { randomBytes, createHash } = require("node:crypto");
const { inflateRawSync } = require("node:zlib");
const { setTimeout: wait } = require("node:timers/promises");
const { project, workflow } = require("./fresh-workflow.cjs");
const { sample } = require("./fresh-probe.cjs");

const platforms = { linux: "linux", windows: "win32", macos: "darwin" };
const requestSchema = z.object({
  repo: z
    .string()
    .regex(/^[a-z0-9][a-z0-9-]{0,38}\/[a-z0-9_-][a-z0-9_.-]{0,99}$/i),
  key: z
    .string()
    .min(1)
    .max(512)
    .regex(/^[a-zA-Z0-9_.-]+$/),
  raw: z.string().min(1).max(1024),
  machine: z.enum(["linux", "windows", "macos"]),
  size: z.enum(["phone", "desktop"]),
  approved: z.literal(true),
});
const count = z.number().int().nonnegative();
const record = z.object({
  token: z.string().regex(/^[a-f0-9]{32}$/),
  size: z.enum(["phone", "desktop"]),
  platform: z.enum(["win32", "linux", "darwin"]),
  version: z.string().max(100),
  status: count.max(599),
  blocked: count,
  failed: count,
  errors: count,
  overflow: count,
  clipped: count,
  empty: z.boolean(),
  ms: count,
  image: z
    .string()
    .max(3000000)
    .regex(/^\/9j\/[a-zA-Z0-9+/=]+$/),
});
const max = 3500000;
async function readLimited(res) {
  const chunks = [];
  let length = 0;
  for await (const chunk of res.body) {
    length += chunk.length;
    if (length > max) throw Error("Report is too large");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
function unpack(bytes, digest, expected) {
  if (
    bytes.length > max ||
    "sha256:" + createHash("sha256").update(bytes).digest("hex") !== digest
  )
    throw Error("Unexpected report digest");
  const Zip = require("adm-zip");
  const zip = new Zip(bytes);
  if (zip.getEntryCount() !== 1) throw Error("Unexpected file count");
  const entry = zip.getEntry("fresh.json");
  if (
    !entry ||
    entry.header.size > max ||
    ![0, 8].includes(entry.header.method)
  )
    throw Error("Unexpected report file");
  const compressed = entry.getCompressedData();
  const raw =
    entry.header.method === 0
      ? compressed
      : inflateRawSync(compressed, { maxOutputLength: max });
  const parsed = record.safeParse(JSON.parse(raw.toString("utf8")));
  if (
    !parsed.success ||
    !["size", "platform", "token"].every((k) => parsed.data[k] === expected[k])
  )
    throw Error("Result does not match this request");
  return parsed.data;
}
function positive(id) {
  if (!Number.isSafeInteger(id) || id < 1) throw Error("Invalid GitHub ID");
  return id;
}
function client({ repo, key }, request, signal) {
  const base = "https://api.github.com/repos/" + repo;
  return async (path, body, archive = false, stop = false) => {
    const timeout = AbortSignal.timeout(25000);
    const timer = stop ? timeout : AbortSignal.any([signal, timeout]);
    let res = await request(base + path, {
      method: body ? "POST" : "GET",
      redirect: "manual",
      signal: timer,
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: "Bearer " + key,
        "User-Agent": "Repro-Desktop",
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (archive && res.status === 302) {
      const u = new URL(res.headers.get("location"));
      if (
        u.protocol !== "https:" ||
        u.username ||
        u.password ||
        u.port ||
        ![
          ".blob.core.windows.net",
          ".githubusercontent.com",
          ".actions.githubusercontent.com",
        ].some((s) => u.hostname.endsWith(s))
      )
        throw Error("Unrecognized GitHub download address");
      // Never forward Authorization or accept a second redirect.
      res = await request(u.href, { redirect: "error", signal: timer });
    }
    if (!res.ok)
      throw Error(
        "GitHub " +
          res.status +
          (res.status === 404
            ? " · Check repository access and install repro-fresh.yml on the default branch."
            : res.status === 403
              ? " · Check Actions write and Contents read permissions or usage limits."
              : " · Check your workflow and credentials."),
      );
    if (archive) return readLimited(res);
    if (res.status === 204 || stop) return null;
    return res.json();
  };
}
const workflowPath = "/actions/workflows/repro-fresh.yml";
async function remote(
  input,
  nonce,
  signal,
  emit,
  request = fetch,
  delay = wait,
) {
  const api = client(input, request, signal);
  const info = await api("");
  if (!info.default_branch)
    throw Error("Use a repository where you can run Actions.");
  const installed = await api(
    "/contents/.github/workflows/repro-fresh.yml?ref=" +
      encodeURIComponent(info.default_branch),
  );
  const source = Buffer.from(installed.content || "", "base64")
    .toString()
    .replace(/\r\n/g, "\n");
  if (source.trim() !== workflow(input.raw).trim())
    throw Error(
      "Workflow and target differ. Save the setup file again and commit it to the default branch.",
    );
  const inputs = { request: nonce, machine: input.machine, size: input.size };
  let runId,
    completed = false;
  try {
    const receipt = await api(workflowPath + "/dispatches", {
      ref: info.default_branch,
      inputs,
    });
    if (receipt?.workflow_run_id) runId = positive(receipt.workflow_run_id);
    emit({ stage: "queued" });
    let run;
    for (let i = 0; i < 240; i++) {
      await delay(i < 10 ? 2500 : 5000, null, { signal });
      if (!runId) {
        const list = await api(
          workflowPath + "/runs?event=workflow_dispatch&per_page=50",
        );
        run = list.workflow_runs.find(
          (r) => r.display_title === "Fresh " + nonce,
        );
        if (!run) continue;
        runId = positive(run.id);
      } else run = await api("/actions/runs/" + runId);
      if (run.display_title !== "Fresh " + nonce)
        throw Error("Run identity changed");
      if (run.status === "completed") {
        completed = true;
        break;
      }
      emit({
        stage: run.status === "in_progress" ? "running" : "queued",
        runId,
      });
    }
    if (!completed) throw Error("GitHub timed out. Check the run in Actions.");
    if (run.conclusion !== "success")
      throw Error(
        "Remote run " + run.conclusion + ". See the Actions log. No verdict.",
      );
    emit({ stage: "download", runId });
    const base = "/actions/runs/" + runId;
    const [jobs, files] = await Promise.all([
      api(base + "/jobs"),
      api(base + "/artifacts"),
    ]);
    const artifact = files.artifacts.find(
      (a) => a.name === "fresh" && !a.expired,
    );
    if (!artifact) throw Error("No report in the completed run");
    const bytes = await api(
      "/actions/artifacts/" + positive(artifact.id) + "/zip",
      null,
      true,
    );
    const report = unpack(bytes, artifact.digest, {
      token: nonce,
      size: input.size,
      platform: platforms[input.machine],
    });
    const queue =
      Date.parse(jobs.jobs[0]?.started_at) - Date.parse(run.created_at);
    return {
      runId,
      report,
      queue: Number.isFinite(queue) && queue >= 0 ? queue : null,
      commit: run.head_sha,
    };
  } catch (error) {
    if (!completed && runId && signal.aborted) {
      await api("/actions/runs/" + runId + "/cancel", {}, false, true).catch(
        () => {},
      );
    }
    throw error;
  }
}
class Fresh {
  constructor(send) {
    this.send = send;
  }
  stop() {
    this.controller?.abort();
  }
  async preview({ raw, size }) {
    if (this.controller) throw Error("Fresh Machine is already running");
    const config = project(raw);
    const controller = (this.controller = new AbortController());
    try {
      return await sample(
        require("playwright").chromium,
        config,
        randomBytes(16).toString("hex"),
        size,
        false,
        controller.signal,
      );
    } catch {
      throw Error(
        controller.signal.aborted
          ? "Stopped"
          : "No local sample. Check the entry page, redirects and server.",
      );
    } finally {
      this.controller = null;
    }
  }
  async run(raw) {
    if (this.controller) throw Error("Fresh Machine is already running");
    const parsed = requestSchema.safeParse(raw);
    if (!parsed.success)
      throw Error(
        "Check the repository, access token and permission checkbox.",
      );
    const input = parsed.data,
      config = project(input.raw);
    const nonce = randomBytes(16).toString("hex");
    const controller = (this.controller = new AbortController());
    const signal = AbortSignal.any([
      controller.signal,
      AbortSignal.timeout(12 * 60 * 1000),
    ]);
    const emit = (data) => this.send("fresh", data);
    let local;
    try {
      emit({ stage: "verify" });
      const result = await remote(input, nonce, signal, (data) => {
        if (!local && data.stage === "queued") {
          local = sample(
            require("playwright").chromium,
            config,
            nonce,
            input.size,
            false,
            signal,
          )
            .then((report) => {
              emit({ local: report });
              return report;
            })
            .catch(() => null);
        }
        emit(data);
      });
      const baseline = await local;
      signal.throwIfAborted();
      return { ...result, local: baseline };
    } catch (e) {
      if (signal.aborted)
        throw Error("Stopped. Check GitHub Actions for any job still running.");
      if (
        e.message.startsWith("GitHub ") ||
        /^(Remote run|Workflow and|Use a repository|No report|Result does|Unexpected report)/.test(
          e.message,
        )
      )
        throw e;
      throw Error(
        "Could not verify the GitHub run. Check the connection and Actions tab.",
      );
    } finally {
      controller.abort();
      this.controller = null;
    }
  }
}
module.exports = { Fresh, remote, unpack, requestSchema };
