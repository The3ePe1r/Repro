import React, { useEffect, useRef, useState } from "react";
import {
  Monitor,
  Cloud,
  Download,
  ExternalLink,
  ArrowRight,
  Layers,
  X,
} from "lucide-react";
import { api, local } from "./types";
import "./fresh.css";
type Sample = {
  status: number;
  version: string;
  ms: number;
  platform: string;
  image: string;
  overflow: number;
  clipped: number;
  errors: number;
  failed: number;
  blocked: number;
  empty: boolean;
};
type Comparison = {
  local: Sample | null;
  report?: Sample;
  queue?: number | null;
  commit?: string;
  runId?: number;
};
type Stage = "verify" | "queued" | "running" | "download" | "preview";
type Progress = { stage?: Stage; local?: Sample; runId?: number };
const machines = { linux: "Linux", windows: "Windows", macos: "macOS" };
const names: Record<string, string> = {
  linux: "Linux",
  win32: "Windows",
  darwin: "macOS",
};
const sec = (ms: number) => Number((ms / 1000).toFixed(1)) + " s";
function Card({
  data,
  cloud,
  fa,
}: {
  data: Sample;
  cloud: boolean;
  fa: boolean;
}) {
  const rows = [
    [fa ? "بیرون‌زدگی" : "Overflow", data.overflow ? data.overflow + " px" : 0],
    [fa ? "متن بریده" : "Clipped controls", data.clipped],
    [fa ? "خطای جاوااسکریپت" : "JS errors", data.errors],
    [fa ? "درخواست ناموفق" : "Failed requests", data.failed],
    [fa ? "درخواست مسدود" : "Blocked by policy", data.blocked],
  ];
  return (
    <div className="fm-card">
      <section>
        {cloud ? <Cloud /> : <Monitor />}
        <b>
          {cloud
            ? fa
              ? "فِرِش ماشین"
              : "Fresh machine"
            : fa
              ? "این دستگاه"
              : "This computer"}
        </b>
        <span />
        <code>{sec(data.ms)}</code>
      </section>
      <small dir="ltr">
        {names[data.platform]} · {cloud ? "Chrome" : "Chromium"} {data.version}{" "}
        · HTTP {data.status}
      </small>
      <div className="fm-shot">
        <img
          alt={cloud ? "Remote capture" : "Local capture"}
          src={"data:image/jpeg;base64," + data.image}
        />
      </div>
      {rows.map(([name, n]) => (
        <section key={name}>
          <small>{name}</small>
          <span />
          <b className={n ? "fm-warn" : ""}>{n}</b>
        </section>
      ))}
      {data.status >= 400 || data.failed || data.blocked || data.empty ? (
        <p className="fm-warn">
          {fa
            ? "پوشش ناقص است. تصویر و درخواست‌ها را بررسی کن."
            : "Partial coverage. Check the page and network."}
        </p>
      ) : null}
    </div>
  );
}
export function FreshMachine({
  entry,
  locked,
  fa,
}: {
  entry: string;
  locked: boolean;
  fa: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [raw, url] = useState(""),
    [repo, repository] = useState(local("fresh-repo", "")),
    [key, token] = useState("");
  const [machine, os] = useState<keyof typeof machines>("linux"),
    [size, viewport] = useState("phone");
  const [approved, approve] = useState(false),
    [stage, phase] = useState<Stage>(),
    [msg, note] = useState("");
  const [result, set] = useState<Comparison>(),
    [runId, run] = useState<number>(),
    [seconds, tick] = useState(0);
  const t = (en: string, ir: string) => (fa ? ir : en);
  const steps: Record<Stage, string> = {
    verify: t("Checking workflow", "بررسی تنظیمات"),
    queued: t("Waiting for GitHub", "در صف گیت‌هاب"),
    running: t("Running on a fresh machine", "اجرای تست روی فِرِش ماشین"),
    download: t("Verifying report", "بررسی گزارش"),
    preview: t("Opening clean browser", "اجرای مرورگر تازه"),
  };
  const localPage = /^http:\/\/(localhost|127\.0\.0\.1):/i.test(raw);
  useEffect(
    () =>
      api.on((kind, event) => {
        if (kind !== "fresh") return;
        const v = event as unknown as Progress;
        if (v.stage) phase(v.stage);
        if (v.runId) run(v.runId);
        if (v.local) set({ local: v.local });
      }),
    [],
  );
  const busy = !!stage;
  useEffect(() => {
    if (!busy) return;
    const start = Date.now();
    const id = setInterval(
      () => tick(Math.floor((Date.now() - start) / 1000)),
      1000,
    );
    return () => clearInterval(id);
  }, [busy]);
  function reset() {
    note("");
    set(undefined);
    run(undefined);
    tick(0);
  }
  function open() {
    reset();
    url(entry.trim() || "demo");
    approve(false);
    dialog.current?.showModal();
  }
  async function install() {
    try {
      const saved = await api.call<string>("fresh-workflow", { raw });
      note(
        saved === "Saved"
          ? t(
              "Commit repro-fresh.yml under .github/workflows/ on your default branch.",
              "فایل repro-fresh.yml را در پوشهٔ .github/workflows/ شاخهٔ پیش‌فرض ثبت کن.",
            )
          : "",
      );
    } catch (e) {
      note(String(e).slice(0, 250));
    }
  }
  async function start(cloud: boolean) {
    reset();
    phase(cloud ? "verify" : "preview");
    try {
      if (cloud) {
        localStorage.setItem("repro-fresh-repo", repo);
        const request = api.call<Comparison>("fresh-start", {
          raw,
          key,
          repo,
          machine,
          size,
          approved,
        });
        token("");
        const response = await request;
        run(response.runId);
        set(response);
      } else
        set({ local: await api.call<Sample>("fresh-local", { raw, size }) });
    } catch (e) {
      note(
        String(e)
          .replace(/^.*?Error: /, "")
          .slice(0, 280),
      );
    } finally {
      phase(undefined);
    }
  }
  const a = result?.local,
    b = result?.report;
  const changed =
    a &&
    b &&
    (
      [
        "status",
        "overflow",
        "clipped",
        "failed",
        "errors",
        "blocked",
        "empty",
      ] as const
    ).some((k) => a[k] !== b[k]);
  return (
    <>
      <button disabled={locked} className="fm-trigger" onClick={open}>
        <Layers />
        {t("Fresh Machine", "فِرِش ماشین")}
      </button>
      <dialog
        className="finder fm"
        ref={dialog}
        aria-label={t("Fresh Machine", "فِرِش ماشین")}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => {
          token("");
          approve(false);
          reset();
        }}
      >
        <section className="hunt-heading">
          <Layers />
          <h2>{t("Fresh Machine", "فِرِش ماشین")}</h2>
          <span />
          {runId && (
            <button onClick={() => api.call("fresh-link", { repo, runId })}>
              <ExternalLink />
              GitHub
            </button>
          )}
          {busy ? (
            <button className="danger" onClick={() => api.call("fresh-stop")}>
              {t("Stop", "توقف")}
            </button>
          ) : (
            <button
              aria-label="Close machine"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          )}
        </section>
        {busy && (
          <div role="status" className="fm-status">
            <div className="spinner" />
            {steps[stage]} · {seconds}s
          </div>
        )}
        {msg && <p role="status">{msg}</p>}
        {!result && !busy && (
          <div className="fm-setup">
            <p>
              {t(
                "Compare one clean local page with Chrome on a disposable GitHub runner. No VM installed here.",
                "صفحه را در مرورگر تازهٔ این دستگاه و Chrome روی ماشین موقت گیت‌هاب مقایسه کن. ماشین مجازی روی دستگاهت نصب نمی‌شود.",
              )}
            </p>
            <label>
              {t("Entry page", "آدرس صفحه")}
              <input
                dir="ltr"
                aria-label="Entry page"
                value={raw}
                onChange={(e) => {
                  url(e.target.value.trim());
                  approve(false);
                  note("");
                  run(undefined);
                }}
              />
            </label>
            <section className="fm-options">
              {(Object.keys(machines) as (keyof typeof machines)[]).map((m) => (
                <button
                  key={m}
                  aria-pressed={machine === m}
                  onClick={() => os(m)}
                >
                  {machines[m]}
                </button>
              ))}
              <span />
              <select
                aria-label="Viewport"
                value={size}
                onChange={(e) => viewport(e.target.value)}
              >
                <option value="phone">390 × 844</option>
                <option value="desktop">1366 × 768</option>
              </select>
            </section>
            <details>
              <summary>
                {t("Set up your repository once", "راه‌اندازی اولیهٔ مخزن")}
              </summary>
              <p>
                {t(
                  "Save this workflow for the exact URL. Commit it as .github/workflows/repro-fresh.yml on the default branch of a repository you control. Enable Actions.",
                  "فایل این آدرس را با نام .github/workflows/repro-fresh.yml در شاخهٔ پیش‌فرض مخزن خودت ثبت و Actions را فعال کن.",
                )}
              </p>
              {raw === "demo" && (
                <p>
                  {t(
                    "A fork of Repro already includes the demo workflow.",
                    "فورک Repro از قبل فایل دموی آماده را دارد.",
                  )}
                </p>
              )}
              <button onClick={install}>
                <Download />
                {t("Save workflow", "ذخیرهٔ فایل راه‌اندازی")}
              </button>
            </details>
            {localPage && (
              <p>
                {t(
                  "Localhost uses the committed npm project remotely. Include package-lock.json and a repro:serve script on the same port. Uncommitted changes stay here.",
                  "برای لوکال، آخرین نسخهٔ مخزن باید package-lock.json و اسکریپت repro:serve روی همان پورت داشته باشد. تغییرات ثبت‌نشده روی دستگاه می‌مانند.",
                )}
              </p>
            )}
            <div className="fm-fields">
              <label>
                {t("GitHub repository", "مخزن گیت‌هاب")}
                <input
                  dir="ltr"
                  placeholder="owner/repository"
                  value={repo}
                  onChange={(e) => {
                    repository(e.target.value.trim());
                    approve(false);
                    run(undefined);
                  }}
                />
              </label>
              <label>
                {t("Fine-grained token", "توکن محدود گیت‌هاب")}
                <input
                  type="password"
                  dir="ltr"
                  autoComplete="off"
                  value={key}
                  placeholder="Actions write · Contents read"
                  onChange={(e) => token(e.target.value.trim())}
                />
              </label>
            </div>
            <small>
              {t(
                "Token stays in memory only. Same-origin reads only. GitHub usage limits may apply.",
                "توکن روی دیسک ذخیره نمی‌شود. فقط درخواست‌های خواندنی هم‌مبدأ مجازند. سهمیهٔ گیت‌هاب ممکن است مصرف شود.",
              )}
            </small>
            <label className="fm-consent">
              <input
                type="checkbox"
                checked={approved}
                onChange={(e) => approve(e.target.checked)}
              />
              {t(
                "I control this project and approve sending the remote screenshot and metrics to GitHub for one day. Public repositories expose the report.",
                "اجازهٔ تست این پروژه را دارم و با ذخیرهٔ تصویر و آمار اجرای دوم برای یک روز در گیت‌هاب موافقم. گزارش مخزن عمومی قابل مشاهده است.",
              )}
            </label>
            <section>
              <button onClick={() => start(false)} disabled={!raw}>
                <Monitor />
                {t("Preview here", "پیش‌نمایش محلی")}
              </button>
              <span />
              <button
                className="primary"
                disabled={!approved || !repo || !key || !raw}
                onClick={() => start(true)}
              >
                {t("Compare on GitHub", "مقایسه روی گیت‌هاب")}
                <ArrowRight />
              </button>
            </section>
          </div>
        )}
        {result && (
          <>
            {b && (
              <p>
                {!a
                  ? t("Local capture unavailable", "اجرای محلی ناموفق بود")
                  : changed
                    ? t(
                        "Measured differences found",
                        "تفاوت در نتایج اندازه‌گیری شد",
                      )
                    : t(
                        "Measured counts match. Check the screenshots too.",
                        "آمار یکسان است. تصاویر را هم بررسی کن.",
                      )}{" "}
                · {t("Queue", "صف")}{" "}
                {result.queue == null ? "—" : sec(result.queue)} ·{" "}
                {result.commit?.slice(0, 7)}
              </p>
            )}
            <div className="fm-grid">
              {a && <Card data={a} cloud={false} fa={fa} />}
              {b ? (
                <Card data={b} cloud fa={fa} />
              ) : (
                <div className="fm-empty">
                  <Cloud />
                  <b>{machines[machine]}</b>
                  <p>
                    {busy
                      ? steps[stage]
                      : t(
                          "No remote sample. Local preview uses this computer's OS.",
                          "نمونهٔ ابری نداریم. پیش‌نمایش محلی از سیستم‌عامل همین دستگاه استفاده می‌کند.",
                        )}
                  </p>
                </div>
              )}
            </div>
            {!busy && (
              <section className="fm-again">
                <small>
                  {t(
                    "One sample per environment. Fonts, browser version and content can differ.",
                    "هر محیط یک نمونه دارد. فونت، نسخهٔ مرورگر و محتوا ممکن است متفاوت باشند.",
                  )}
                </small>
                <span />
                <button onClick={reset}>
                  {t("Back to setup", "بازگشت به تنظیمات")}
                </button>
              </section>
            )}
          </>
        )}
      </dialog>
    </>
  );
}
