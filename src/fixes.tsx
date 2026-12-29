import React, { useState, useRef } from "react";
import {
  ScanSearch,
  FlaskConical,
  FileDiff,
  X,
  GitBranch,
  Smartphone,
  Download,
  RotateCcw,
  ArrowRight,
} from "lucide-react";
import { api } from "./types";
import "./fixes.css";

type Rule = {
  key: string;
  selector: string;
  property: string;
  value: string;
  file: string;
  line: number;
  column: number;
  original?: string;
  gain: number;
  computed: string;
  changed?: boolean;
  contexts: string[][];
};
type Metrics = {
  width: number;
  clip: number;
  page: number;
  visible: boolean;
  computed: string;
};
type Sample = {
  engine: string;
  error?: string;
  image: string;
  before: Metrics;
  after: Metrics;
  applied: boolean;
};
type Data = {
  id: string;
  rows: Rule[];
  markup: string | null;
  before: Metrics;
};
type Props = {
  fa: boolean;
  id?: number;
  selector: string;
  finding?: string;
  width?: number;
};
const lang = (fa: boolean) => (en: string, ir: string) => (fa ? ir : en);
const message = (e: unknown) =>
  String(e)
    .replace(/^Error: Error invoking remote method 'lab': Error: /, "")
    .slice(0, 320);
export function Fixes({ fa, id, finding, width, selector }: Props) {
  const t = lang(fa),
    dialog = useRef<HTMLDialogElement>(null);
  const [data, setData] = useState<Data>(),
    [rule, select] = useState<Rule>(),
    [prop, custom] = useState("width"),
    [value, edit] = useState(""),
    [html, markup] = useState(""),
    [path, file] = useState(""),
    [result, display] = useState<Sample[]>([]),
    [busy, task] = useState(""),
    [note, say] = useState(""),
    [patch, preview] = useState(""),
    [zoom, focus] = useState("");
  const dirty = !!data && html !== (data.markup ?? "");
  const cssChange = !!value.trim() && value.trim() !== rule?.value;
  const args = {
    session: data?.id,
    key: rule?.key,
    property: rule?.property || prop,
    value: cssChange ? value : undefined,
    html: dirty ? html : undefined,
    path,
  };
  function clear() {
    display([]);
    preview("");
    say("");
    focus("");
  }
  function pick(r?: Rule) {
    clear();
    select(r);
    edit(r?.value || "");
    file(r?.file || "");
  }
  async function run(label: string, fn: () => Promise<void>) {
    say("");
    task(label);
    try {
      await fn();
    } catch (e) {
      say(message(e));
    } finally {
      task("");
    }
  }
  async function start() {
    setData(undefined);
    clear();
    dialog.current?.showModal();
    await run(t("Checking CSS rules…", "بررسی قوانین CSS…"), async () => {
      const data = await api.call<Data>("fix-inspect", {
        id,
        finding,
        width,
        selector,
      });
      setData(data);
      pick(data.rows[0]);
      markup(data.markup || "");
    });
  }
  return (
    <>
      <button className="fix-open" type="button" onClick={start}>
        <ScanSearch /> CSS Detective
      </button>
      <dialog
        aria-label="CSS Detective"
        className="finder fx"
        ref={dialog}
        onKeyDown={(e) => e.stopPropagation()}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => {
          setData(undefined);
          clear();
          void api.call("fix-stop");
        }}
      >
        <section className="hunt-heading">
          <ScanSearch />
          <h2>CSS Detective</h2>
          <code dir="ltr">{selector}</code>
          <span />
          {busy && <small role="status">{busy}</small>}
          <button
            aria-label={t("Close CSS Detective", "بستن بررسی CSS")}
            onClick={() => {
              if (busy) void api.call("fix-stop");
              dialog.current?.close();
            }}
          >
            <X />
          </button>
        </section>
        {note && (
          <p role="status" className="fx-notice">
            {note}
          </p>
        )}
        {data && (
          <>
            <div className="fx-grid">
              <div>
                <h3>
                  {t("Matching rules", "قوانین منطبق")} · {data.rows.length}
                </h3>
                <p>
                  {t(
                    "Ranked by the drop in clipping and page overflow when one declaration is removed.",
                    "رتبه‌بندی براساس کاهش بریدگی و بیرون‌زدگی صفحه با حذف موقت یک ویژگی.",
                  )}
                </p>
                <div className="fx-list">
                  {data.rows.map((r) => (
                    <button
                      dir="ltr"
                      key={r.key}
                      disabled={!!busy}
                      aria-pressed={r === rule}
                      onClick={() => pick(r)}
                    >
                      <section>
                        <code>
                          {r.property}: {r.value}
                        </code>
                        <span />
                        {r.gain > 0 ? (
                          <b>−{r.gain}px</b>
                        ) : (
                          <small>
                            {r.changed === undefined
                              ? "?"
                              : r.changed
                                ? "Δ"
                                : "—"}
                          </small>
                        )}
                      </section>
                      <small>
                        {r.file}:{r.line}:{r.column} · {r.selector}
                      </small>
                      {r.original && <small>↳ {r.original}</small>}
                    </button>
                  ))}
                  <button
                    disabled={!!busy}
                    aria-pressed={!rule}
                    onClick={() => pick()}
                  >
                    {t("Try an element override", "تغییر مستقیم روی عنصر")}
                  </button>
                </div>
                {!data.rows.length && (
                  <p>
                    {t(
                      "No accessible rule found. Try a temporary override.",
                      "قانون قابل دسترسی پیدا نشد. تغییر موقت را امتحان کن.",
                    )}
                  </p>
                )}
              </div>
              <div>
                <h3>
                  <FlaskConical /> Fix Sandbox
                </h3>
                <fieldset disabled={!!busy}>
                  {rule && (
                    <div dir="ltr" className="fx-meta">
                      {rule.contexts.map(([k, v]) => (
                        <small key={k + v}>
                          @{k} {v}{" "}
                        </small>
                      ))}
                      <code>{rule.selector}</code> · {rule.computed}
                    </div>
                  )}
                  <section dir="ltr">
                    {rule ? (
                      <code>{rule.property}</code>
                    ) : (
                      <select
                        aria-label="CSS property"
                        value={prop}
                        onChange={(e) => {
                          custom(e.target.value);
                          clear();
                        }}
                      >
                        {[
                          "width",
                          "max-width",
                          "min-width",
                          "height",
                          "white-space",
                          "padding",
                          "margin",
                          "font-size",
                          "overflow",
                          "box-sizing",
                          "display",
                          "gap",
                          "flex-wrap",
                          "overflow-wrap",
                        ].map((p) => (
                          <option key={p}>{p}</option>
                        ))}
                      </select>
                    )}
                    <input
                      aria-label="CSS value"
                      value={value}
                      placeholder="auto"
                      onChange={(e) => {
                        edit(e.target.value);
                        clear();
                      }}
                    />
                    {rule?.property === "width" && value !== "auto" && (
                      <button
                        onClick={() => {
                          edit("auto");
                          clear();
                        }}
                      >
                        auto
                      </button>
                    )}
                  </section>
                  <details>
                    <summary>
                      {t("Edit inner HTML", "ویرایش HTML داخلی")}
                      {dirty ? " •" : ""}
                    </summary>
                    <p>
                      {t(
                        "Text and simple inline tags only. No scripts, links or event handlers.",
                        "فقط متن و تگ‌های سادهٔ درون‌خطی، بدون اسکریپت، لینک و رویداد.",
                      )}
                    </p>
                    <textarea
                      dir="auto"
                      rows={3}
                      maxLength={4000}
                      aria-label="HTML"
                      value={html}
                      disabled={data.markup === null}
                      onChange={(e) => {
                        markup(e.target.value);
                        clear();
                      }}
                    />
                  </details>
                  <section>
                    <button
                      className="primary"
                      disabled={!dirty && !cssChange}
                      onClick={() =>
                        run(
                          t("Testing three engines…", "آزمون سه مرورگر…"),
                          async () => {
                            display([]);
                            focus("");
                            display(
                              await api.call<Sample[]>("fix-preview", args),
                            );
                          },
                        )
                      }
                    >
                      <FlaskConical />
                      {t("Test in 3 browsers", "تست در ۳ مرورگر")}
                    </button>
                    <button
                      onClick={() => {
                        pick(rule);
                        markup(data.markup || "");
                      }}
                    >
                      <RotateCcw />
                      {t("Reset", "بازنشانی")}
                    </button>
                  </section>
                </fieldset>
                <small>
                  {t(
                    "Temporary fresh sessions. Click a preview to enlarge. Only the selected CSS declaration can be exported.",
                    "تغییرات فقط در نشست‌های موقت‌اند. برای بزرگ‌نمایی روی تصویر بزن. خروجی فقط برای ویژگی CSS انتخابی است.",
                  )}
                </small>
              </div>
            </div>
            {result.length > 0 && (
              <div className="fx-results" dir="ltr">
                {result.map((r) => (
                  <div key={r.engine}>
                    <section>
                      <i className={r.engine} />
                      <strong>{r.engine}</strong>
                      <span />
                      <small>
                        {r.error
                          ? t("Unavailable", "نامشخص")
                          : r.applied
                            ? t("Applied", "اعمال شد")
                            : t("Rule inactive", "قانون غیرفعال")}
                      </small>
                    </section>
                    {r.error ? (
                      <p>{r.error}</p>
                    ) : (
                      <>
                        <div className="fx-metrics">
                          {(["width", "clip", "page"] as const).map((k) => (
                            <React.Fragment key={k}>
                              <small>
                                {
                                  {
                                    width: t("Width", "عرض"),
                                    clip: t("Clipping", "بریدگی"),
                                    page: t("Page overflow", "بیرون‌زدگی"),
                                  }[k]
                                }
                              </small>
                              <b
                                data-worse={
                                  k !== "width" && r.after[k] > r.before[k]
                                }
                              >
                                {r.before[k]} → {r.after[k]}px
                              </b>
                            </React.Fragment>
                          ))}
                        </div>
                        {!r.after.visible && (
                          <b>{t("Element hidden", "عنصر مخفی است")}</b>
                        )}
                        <button
                          onClick={() => {
                            focus(zoom === r.engine ? "" : r.engine);
                            requestAnimationFrame(() =>
                              dialog.current
                                ?.querySelector(".fx-zoom")
                                ?.scrollIntoView({ block: "center" }),
                            );
                          }}
                        >
                          <img
                            alt={r.engine + " preview"}
                            src={"data:image/jpeg;base64," + r.image}
                          />
                        </button>
                      </>
                    )}
                  </div>
                ))}
              </div>
            )}
            {zoom && (
              <button className="fx-zoom" onClick={() => focus("")}>
                <img
                  alt={zoom}
                  src={
                    "data:image/jpeg;base64," +
                    result.find((r) => r.engine === zoom)?.image
                  }
                />
              </button>
            )}
            {rule && cssChange && !dirty && (
              <div className="fx-export">
                <section>
                  <FileDiff />
                  <label>
                    {t("Repository path", "مسیر مخزن")}
                    <input
                      dir="ltr"
                      aria-label="Repository path"
                      value={path}
                      onChange={(e) => {
                        file(e.target.value);
                        preview("");
                      }}
                    />
                  </label>
                  <button
                    disabled={
                      !!busy || !result.some((r) => r.applied && !r.error)
                    }
                    onClick={() =>
                      run("Git Patch", async () => {
                        preview(await api.call<string>("fix-patch", args));
                        requestAnimationFrame(() =>
                          dialog.current
                            ?.querySelector(".fx-export")
                            ?.scrollIntoView({ block: "nearest" }),
                        );
                      })
                    }
                  >
                    {t("Review Git Patch", "بررسی Git Patch")}
                  </button>
                  {patch && (
                    <button
                      disabled={!!busy}
                      className="primary"
                      onClick={() =>
                        run("Git Patch", async () =>
                          say(
                            await api.call<string>("fix-patch", {
                              ...args,
                              save: true,
                            }),
                          ),
                        )
                      }
                    >
                      <Download />
                      {t("Save patch", "ذخیرهٔ پچ")}
                    </button>
                  )}
                </section>
                {patch && (
                  <>
                    <p>
                      {t(
                        "Check the served file and surrounding lines for private data. Run git apply --check before applying.",
                        "فایل و خطوط اطراف تغییر را برای اطلاعات خصوصی بررسی کن. قبل از اعمال git apply --check را اجرا کن.",
                      )}
                    </p>
                    <pre dir="ltr">{patch}</pre>
                  </>
                )}
              </div>
            )}
          </>
        )}
      </dialog>
    </>
  );
}
export function HistoryTools({
  fa,
  finding,
}: {
  fa: boolean;
  finding: string;
}) {
  const t = lang(fa),
    [status, note] = useState("");
  return (
    <details className="fx-history">
      <summary>
        <GitBranch /> Regression Radar · Bug Bisect
      </summary>
      <p>
        {t(
          "Save this check as .github/workflows/repro-radar.yml in your trusted project. Push to check the tip against its parent. For bisect, run the workflow with good and bad commit SHAs.",
          "فایل را در مسیر .github/workflows/repro-radar.yml پروژهٔ مورداعتماد ذخیره کن. با هر پوش، آخرین کامیت با والدش بررسی می‌شود. برای یافتن شروع باگ، گردش کار را با شناسه‌های good و bad اجرا کن.",
        )}
      </p>
      <p>
        {t(
          "Requires npm ci and npm run repro:serve on port 4173. The built-in demo checks desktop/demo.html. GitHub runner usage may cost money.",
          "پروژه باید با npm ci و npm run repro:serve روی پورت ۴۱۷۳ اجرا شود. نمونهٔ داخلی فایل desktop/demo.html را بررسی می‌کند. هزینهٔ گیت‌هاب ممکن است اعمال شود.",
        )}
      </p>
      <button
        onClick={() =>
          api
            .call<string>("history-workflow", { finding })
            .then(note)
            .catch((e) => note(message(e)))
        }
      >
        <Download />
        {t("Save workflow", "ذخیرهٔ گردش کار")}
      </button>
      <small>{status}</small>
    </details>
  );
}
type Device = { id: string; model: string; emulator: boolean };
type Capture = {
  image: string;
  model: string;
  status: number;
  viewport: number[];
  issues: { kind: string; selector: string }[];
};
export function Bridge({ fa, entry }: { fa: boolean; entry: string }) {
  const t = lang(fa),
    dialog = useRef<HTMLDialogElement>(null);
  const [list, devices] = useState<Device[]>([]),
    [id, select] = useState(""),
    [raw, url] = useState(""),
    [approved, consent] = useState(false),
    [busy, wait] = useState(false),
    [result, show] = useState<Capture>(),
    [note, say] = useState("");
  async function run(capture: boolean) {
    wait(true);
    show(undefined);
    say("");
    if (!capture) {
      devices([]);
      select("");
    }
    try {
      if (capture) {
        show(await api.call<Capture>("bridge-capture", { raw, id, approved }));
      } else {
        const found = await api.call<Device[]>("bridge-list");
        devices(found);
        select(found[0]?.id || "");
        if (!found.length)
          say(t("No authorized phone found", "گوشی مجاز پیدا نشد"));
      }
    } catch (e) {
      say(message(e));
    } finally {
      if (capture) {
        devices([]);
        select("");
      }
      consent(false);
      wait(false);
    }
  }
  return (
    <>
      <button
        onClick={() => {
          url(entry === "demo" ? "" : entry);
          dialog.current?.showModal();
        }}
      >
        <Smartphone />
        {t("Android USB", "اتصال اندروید")}
      </button>
      <dialog
        className="finder bridge"
        aria-label="Real Device Bridge"
        ref={dialog}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => {
          devices([]);
          select("");
          show(undefined);
          say("");
          consent(false);
          void api.call("bridge-close");
        }}
      >
        <section className="hunt-heading">
          <Smartphone />
          <h2>Real Device Bridge</h2>
          <span />
          <button
            disabled={busy}
            aria-label="Close bridge"
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </section>
        <p>
          {t(
            "Connect your Android test phone via USB. Start adb, authorize this computer and enable Chrome’s command line on non-rooted devices. Use a URL reachable from the phone. For localhost, configure adb reverse first.",
            "گوشی تست اندرویدی را با USB وصل کن. adb را اجرا و رایانه را تأیید کن. حالت خط فرمان Chrome را برای دستگاه بدون روت فعال کن. برای آدرس لوکال ابتدا adb reverse را تنظیم کن.",
          )}
        </p>
        <fieldset disabled={busy}>
          <section>
            <button onClick={() => run(false)}>
              <Smartphone />
              {t("Find phones", "جست‌وجوی گوشی")}
            </button>
            {list.length > 0 && (
              <select
                aria-label="Android device"
                value={id}
                onChange={(e) => {
                  select(e.target.value);
                  consent(false);
                }}
              >
                {list.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.model}
                    {d.emulator ? " (emulator)" : ""}
                  </option>
                ))}
              </select>
            )}
            <input
              dir="ltr"
              value={raw}
              aria-label="Phone URL"
              placeholder="https://…"
              onChange={(e) => {
                url(e.target.value);
                consent(false);
              }}
            />
          </section>
          <label>
            <input
              type="checkbox"
              checked={approved}
              onChange={(e) => consent(e.target.checked)}
            />
            {t(
              "I own this test device and authorize restarting Chrome. Its existing profile may send cookies and retain history. Capture only this test page.",
              "مالک گوشی تست هستم و اجازهٔ راه‌اندازی دوبارهٔ Chrome را می‌دهم. پروفایل موجود ممکن است کوکی بفرستد و تاریخچه ذخیره کند. فقط همین صفحه ثبت شود.",
            )}
          </label>
          <button
            className="primary"
            disabled={!id || !raw || !approved}
            onClick={() => run(true)}
          >
            {t("Capture on Android", "ثبت از گوشی")}
            <ArrowRight />
          </button>
        </fieldset>
        {busy && <p>{t("Waiting for Android…", "در انتظار اندروید…")}</p>}
        {note && <p role="alert">{note}</p>}
        {result && (
          <div className="fx-grid">
            <div>
              <h3>{result.model}</h3>
              <code dir="ltr">
                HTTP {result.status} · {result.viewport[0]} ×{" "}
                {result.viewport[1]} · DPR {result.viewport[2]}
              </code>
              <p>
                {t(
                  "Same-origin resources only. Results may be partial.",
                  "فقط منابع همین مبدأ بارگذاری شدند. نتیجه ممکن است ناقص باشد.",
                )}
              </p>
              {result.issues.map((i, n) => (
                <p key={n}>
                  {i.kind} · {i.selector}
                </p>
              ))}
            </div>
            <img
              src={"data:image/jpeg;base64," + result.image}
              alt="Android capture"
            />
          </div>
        )}
      </dialog>
    </>
  );
}
