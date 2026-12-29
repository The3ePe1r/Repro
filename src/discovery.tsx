import React, { useEffect, useState, useRef } from "react";
import {
  Bug,
  X,
  ArrowLeft,
  Download,
  ScanSearch,
  RotateCcw,
  Focus,
} from "lucide-react";
import { Fixes, HistoryTools } from "./fixes";
import { api } from "./types";
type Profile = {
  engine: string;
  locale: string;
  step: number;
  version: string;
  height: number;
};
type Finding = {
  id: string;
  affected: number;
  checked: number;
  profile: Profile;
  start: number;
  end: number;
  count: number;
  issue: {
    selector: string;
    kind: string;
    direction: string;
    language: string;
    elementLanguage: string;
    elementDirection: string;
    excess: number;
    parent: number;
    box: number;
  };
};
type Result = {
  rows: Finding[];
  coverage: { profile: Profile; count: number; error?: string }[];
  done: number;
  total: number;
  canceled: boolean;
};
type Evidence = {
  reproduced: boolean;
  image: string;
  metrics: Record<string, string | number> | null;
};
type Progress = {
  done: number;
  total: number;
  profile: Profile;
  width: number;
};
const engines = ["chromium", "firefox", "webkit"],
  locales = ["en-US", "fa-IR"];
function toggle(items: string[], name: string) {
  return items.includes(name)
    ? items.filter((item) => item !== name)
    : [...items, name];
}
export function Discovery({
  id,
  locked,
  fa,
  name,
  onOpenChange,
}: {
  id: number;
  locked: boolean;
  fa: boolean;
  name: string;
  onOpenChange: (busy: boolean) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [browsers, setBrowsers] = useState(engines),
    [langs, setLangs] = useState(locales);
  const [range, configure] = useState({ from: 320, to: 520, step: 1 });
  const [busy, task] = useState(""),
    [progress, update] = useState<Progress>(),
    [result, report] = useState<Result>();
  const [message, note] = useState(""),
    [selected, select] = useState<Finding>(),
    [capture, render] = useState<Evidence>(),
    [width, resize] = useState(0);
  const t = (en: string, ir: string) => (fa ? ir : en);
  const issueName = (kind: string) =>
    kind === "Clipped control"
      ? t(kind, "بریدگی متن دکمه یا لینک")
      : t(kind, "بیرون‌زدگی صفحه");
  useEffect(() => {
    report(undefined);
    note("");
  }, [range, browsers, langs]);
  const expected = Math.floor((range.to - range.from) / range.step) + 1;
  const valid =
    expected > 0 &&
    expected <= 600 &&
    range.from >= 280 &&
    range.to <= 3840 &&
    range.step >= 1 &&
    range.step <= 500 &&
    Object.values(range).every(Number.isInteger) &&
    langs.length > 0 &&
    browsers.length > 0;
  useEffect(
    () =>
      api.on((kind, data) => {
        if (kind === "discovery") update(data as unknown as Progress);
      }),
    [],
  );
  async function run(label: string, fn: () => Promise<void>) {
    note("");
    task(label);

    try {
      await fn();
    } catch (e) {
      note(String(e).slice(0, 220));
    } finally {
      task("");
    }
  }
  function scan() {
    report(undefined);
    update(undefined);
    select(undefined);
    return run("scan", async () =>
      report(
        await api.call<Result>("discover", {
          id,
          engines: browsers,
          locales: langs,
          range,
        }),
      ),
    );
  }
  function replay(row: Finding, w: number, inspect: boolean) {
    select(row);
    render(undefined);
    resize(w);
    return run("replay", async () =>
      render(
        await api.call<Evidence>("discover-replay", {
          finding: row.id,
          width: w,
          inspect,
        }),
      ),
    );
  }
  function generate(row: Finding) {
    return run("save", async () =>
      note(await api.call<string>("discover-test", { finding: row.id })),
    );
  }
  const incomplete =
    result && (result.done !== result.total || result.canceled);
  const actions = (r: Finding, w: number) => (
    <section className="hunt-actions">
      <button disabled={!!busy} onClick={() => replay(r, w, false)}>
        <RotateCcw />
        {t("Reproduce bug", "بازتولید باگ")}
      </button>
      <button disabled={!!busy} onClick={() => replay(r, w, true)}>
        <Focus />
        {t("Inspect element", "بررسی عنصر")}
      </button>
      <button disabled={!!busy} onClick={() => generate(r)}>
        <Download />
        {t("Generate test", "ساخت تست")}
      </button>
    </section>
  );
  return (
    <>
      <button
        disabled={locked}
        onClick={() => {
          dialog.current?.showModal();
          onOpenChange(true);
        }}
        className="find-trigger"
      >
        <Bug />
        {t("Find bugs", "کشف باگ")}
      </button>
      <dialog
        ref={dialog}
        aria-label={t("Find bugs", "کشف باگ")}
        className="finder"
        onClose={() => onOpenChange(false)}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onKeyDown={(e) => e.stopPropagation()}
      >
        <section className="hunt-heading">
          {selected ? (
            <button
              disabled={!!busy}
              onClick={() => {
                select(undefined);
                note("");
              }}
            >
              <ArrowLeft />
              {t("Results", "نتایج")}
            </button>
          ) : (
            <Bug />
          )}
          <h2>
            {selected
              ? issueName(selected.issue.kind)
              : t("Find layout bugs", "کشف مشکلات چیدمان")}
          </h2>
          <span />
          {busy && busy !== "save" ? (
            <button
              className="danger"
              onClick={() => api.call("discover-stop")}
            >
              {t("Stop", "توقف")}
            </button>
          ) : (
            <button
              aria-label={t("Close finder", "بستن")}
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
          )}
        </section>
        {message && <p role="status">{message}</p>}
        {selected ? (
          <div className="evidence">
            <div>
              <strong>
                {selected.profile.engine} · {selected.profile.locale}
              </strong>
              <p>
                {selected.profile.version} · {width} × {selected.profile.height}
              </p>
              <code dir="ltr">{selected.issue.selector}</code>
              <p>
                {t(
                  `At ${selected.start}px · ${selected.issue.excess}px overflow · element ${selected.issue.box}px · parent ${selected.issue.parent}px`,
                  `در عرض ${selected.start} پیکسل · بیرون‌زدگی ${selected.issue.excess} · عرض عنصر ${selected.issue.box} · عرض والد ${selected.issue.parent} پیکسل`,
                )}
              </p>
              {selected.count > 1 && (
                <label>
                  {t("Width", "عرض")}
                  <input
                    type="range"
                    min={selected.start}
                    max={selected.end}
                    step={selected.profile.step}
                    value={width}
                    disabled={!!busy}
                    onChange={(e) => {
                      resize(+e.target.value);
                      render(undefined);
                    }}
                  />
                  {width}px
                </label>
              )}
              {actions(selected, width)}
              {capture && (
                <>
                  <section>
                    <Fixes
                      fa={fa}
                      finding={selected.id}
                      width={width}
                      selector={selected.issue.selector}
                    />
                  </section>
                  <HistoryTools
                    key={selected.id}
                    fa={fa}
                    finding={selected.id}
                  />
                </>
              )}
              {capture && (
                <>
                  <h3>
                    {capture.reproduced
                      ? t("Reproduced", "بازتولید شد")
                      : t(
                          "Not reproduced on this load",
                          "در بارگذاری جدید تکرار نشد",
                        )}
                  </h3>
                  {capture.metrics ? (
                    <dl dir="ltr">
                      {Object.entries(capture.metrics).map(([k, v]) => (
                        <div key={k}>
                          <dt>{k}</dt>
                          <dd>{v}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : (
                    <p>
                      {t(
                        "Element not found on this load.",
                        "عنصر در بارگذاری جدید پیدا نشد.",
                      )}
                    </p>
                  )}
                </>
              )}
              <p>
                {t(
                  "Generated checks cover all sampled widths in this group. Run with Node and Playwright. Private query strings require REPRO_URL.",
                  "تست ساخته‌شده همهٔ عرض‌های نمونه‌گیری‌شدهٔ این گروه را با Node و Playwright بررسی می‌کند. برای آدرس دارای پارامتر، REPRO_URL را تنظیم کنید.",
                )}
              </p>
            </div>
            <div className="proof">
              {capture ? (
                <img
                  alt="Reproduced viewport"
                  src={"data:image/png;base64," + capture.image}
                />
              ) : (
                <p>
                  {busy
                    ? t(
                        "Reopening in a clean browser…",
                        "باز کردن در مرورگر تازه…",
                      )
                    : t(
                        "Select Reproduce or Inspect to sample this width.",
                        "برای بررسی این عرض، بازتولید باگ یا بررسی عنصر را بزنید.",
                      )}
                </p>
              )}
            </div>
          </div>
        ) : (
          <>
            <p>
              {t("Scan the entry URL of", "آدرس اولیهٔ نما برای اسکن")}{" "}
              <b>{name}</b> ·{" "}
              {t(
                "Fresh sessions, 844px tall. No clicks, saved logins or automatic translation.",
                "نشست تازه با ارتفاع ۸۴۴ پیکسل، بدون کلیک، ورود یا ترجمهٔ خودکار.",
              )}
            </p>
            <fieldset disabled={!!busy}>
              <section>
                {engines.map((x) => (
                  <button
                    key={x}
                    aria-pressed={browsers.includes(x)}
                    onClick={() => setBrowsers(toggle(browsers, x))}
                  >
                    {x}
                  </button>
                ))}
                <span />
                {locales.map((x) => (
                  <button
                    key={x}
                    aria-pressed={langs.includes(x)}
                    onClick={() => setLangs(toggle(langs, x))}
                  >
                    {x}
                  </button>
                ))}
              </section>
              <section dir="ltr">
                {(["from", "to", "step"] as const).map((k) => (
                  <label key={k}>
                    {fa ? { from: "از", to: "تا", step: "گام" }[k] : k}
                    <input
                      type="number"
                      min={k === "step" ? 1 : 280}
                      max={k === "step" ? 500 : 3840}
                      value={range[k]}
                      onChange={(e) =>
                        configure({ ...range, [k]: Number(e.target.value) })
                      }
                    />
                  </label>
                ))}
                <span />
                <button className="primary" disabled={!valid} onClick={scan}>
                  <ScanSearch />
                  {t("Run scan", "شروع اسکن")}
                </button>
              </section>
            </fieldset>
            {!valid && (
              <p>
                {t(
                  "Choose at least one browser and locale, 280–3840px, up to 600 samples per environment.",
                  "حداقل یک مرورگر و زبان را انتخاب کنید. عرض بین ۲۸۰ تا ۳۸۴۰ پیکسل و حداکثر ۶۰۰ نمونه برای هر ترکیب مجاز است.",
                )}
              </p>
            )}
            {busy === "scan" ? (
              <div role="status">
                <div
                  role="progressbar"
                  aria-label={t("Scan progress", "پیشرفت اسکن")}
                  aria-valuemin={0}
                  aria-valuenow={progress?.done}
                  aria-valuemax={progress?.total || 1}
                  className="hunt-meter"
                >
                  <div
                    style={{
                      transform:
                        "scaleX(" +
                        (progress ? progress.done / progress.total : 0) +
                        ")",
                    }}
                  />
                </div>
                <p className="hunt-status">
                  <span
                    style={{ flex: "none" }}
                    className="spinner"
                    aria-hidden="true"
                  />
                  {progress
                    ? progress.done +
                      " / " +
                      progress.total +
                      " · " +
                      progress.profile.engine +
                      " · " +
                      progress.profile.locale +
                      " · " +
                      progress.width +
                      "px"
                    : t("Starting local browsers…", "اجرای مرورگرها…")}
                </p>
              </div>
            ) : result ? (
              <>
                <section className="hunt-summary">
                  <b>
                    {result.rows.length} {t("groups", "گروه")}
                  </b>
                  <span />
                  {result.done}/{result.total} {t("samples", "نمونه")}{" "}
                  {incomplete && <b>· {t("Incomplete", "ناقص")}</b>}
                </section>
                {result.coverage.map(
                  (s) =>
                    s.error && (
                      <p key={s.profile.engine + s.profile.locale} role="alert">
                        {s.profile.engine} · {s.profile.locale} · {s.error}
                      </p>
                    ),
                )}
                {!result.rows.length && (
                  <p>
                    {incomplete
                      ? t(
                          "Coverage incomplete. No conclusion for missing samples.",
                          "اسکن ناقص بود. وضعیت نمونه‌های بررسی‌نشده مشخص نیست.",
                        )
                      : t(
                          "No overflow or clipped controls found in these samples.",
                          "در نمونه‌های بررسی‌شده، بیرون‌زدگی صفحه یا بریدگی دکمه و لینک دیده نشد.",
                        )}
                  </p>
                )}
                {result.rows.map((r) => (
                  <section key={r.id} className="hunt-row">
                    <div>
                      <section>
                        <b>{issueName(r.issue.kind)}</b>
                        <code dir="ltr">{r.issue.selector}</code>
                      </section>
                      <p dir="ltr">
                        {r.profile.engine} · {r.profile.locale} · {r.start}
                        {r.end !== r.start ? "–" + r.end : ""}px · {r.count}{" "}
                        samples · step {r.profile.step}px
                      </p>
                      <small dir="ltr">
                        {r.affected}/{r.checked} profiles at {r.start}px · page{" "}
                        {r.issue.language}/{r.issue.direction} · element{" "}
                        {r.issue.elementLanguage}/{r.issue.elementDirection}
                      </small>
                    </div>
                    {actions(r, r.start)}
                  </section>
                ))}
              </>
            ) : (
              <p>
                {t(
                  "Checks page overflow and clipped buttons or links. Widths between samples are unknown. Reported elements are suspects until inspected.",
                  "بیرون‌زدگی صفحه و بریدگی متن دکمه‌ها و لینک‌ها بررسی می‌شود. عرض‌های بین نمونه‌ها نامشخص‌اند. هر مورد را برای تأیید بررسی کنید.",
                )}
              </p>
            )}
          </>
        )}
      </dialog>
    </>
  );
}
