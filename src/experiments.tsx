import { useState, useEffect, useRef } from "react";
import { api, type Config, type Status } from "./types";
import { Puzzle, Camera, ArrowUpRight, Play, Square } from "lucide-react";
import "./experiments.css";
type T = (en: string, ir: string) => string;
type Capture = { cfg: Config; overflow: number };
const errorText = (e: unknown) =>
  String(e)
    .replace(/^Error: Error invoking remote method 'lab': Error: /, "")
    .slice(0, 240);
export function BugCapture({
  setup,
  t,
  apply,
  locked,
  running,
}: {
  t: T;
  setup: () => void;
  apply: (cfg: Config) => void;
  locked: boolean;
  running: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [pending, set] = useState<Capture>(),
    [raw, input] = useState(""),
    [error, warn] = useState("");
  useEffect(() => {
    const check = async () => {
      const v = await api.call<Capture | null>("bug-pending");
      if (v) {
        set(v);
        warn("");
        ref.current?.showModal();
      }
    };
    void check();
    return api.on((k) => {
      if (k === "capture") void check();
    });
  }, []);
  const v = pending?.cfg.views[0];
  return (
    <>
      {!running && (
        <button
          className="bug-trigger"
          onClick={() => ref.current?.showModal()}
        >
          <Camera />
          Bug Capture
        </button>
      )}
      <dialog
        className="bug-review"
        ref={ref}
        aria-label="Bug Capture"
        onClose={() => {
          set(undefined);
          input("");
          warn("");
        }}
      >
        <h2>Bug Capture</h2>
        {pending && v ? (
          <>
            <p>
              {t(
                "Review the capture. Only open a trusted test URL. Starting replaces the current session.",
                "قبل از جایگزینی نشست فعلی، آدرس و مشخصات رو بررسی کن. فقط آدرس مورداعتماد رو باز کن.",
              )}
            </p>
            <code dir="ltr">{pending.cfg.url}</code>
            <p dir="ltr">
              {v.engine} · {v.width} × {v.height} · DPR {v.dpr} · {v.locale} ·{" "}
              {v.timezone} · {v.theme} · {v.touch ? "touch" : "mouse"} ·{" "}
              {v.reduced ? "reduced motion" : "normal motion"} · scroll{" "}
              {Math.round((pending.cfg.steps[0]?.amount || 0) * 100)}% ·
              overflow {pending.overflow}px
            </p>
          </>
        ) : (
          <>
            <p>
              {t(
                "Paste the profile copied from the Repro extension.",
                "مشخصات کپی‌شده از افزونهٔ ریپرو رو وارد کن.",
              )}
            </p>
            <button className="ext-link" onClick={setup}>
              <Puzzle />
              {t("Set up extension", "راه‌اندازی افزونه")}
            </button>
            <textarea
              dir="ltr"
              aria-label="Capture JSON"
              maxLength={6000}
              value={raw}
              onChange={(e) => input(e.target.value)}
            />
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <section>
          <button onClick={() => ref.current?.close()}>
            {t("Cancel", "لغو")}
          </button>
          <span />
          {pending ? (
            <button
              disabled={locked}
              className="primary"
              onClick={() => {
                ref.current?.close();
                apply(pending.cfg);
              }}
            >
              {t("Recreate view", "بازسازی نما")}
            </button>
          ) : (
            <button
              className="primary"
              disabled={!raw}
              onClick={async () => {
                try {
                  set(await api.call<Capture>("bug-import", { raw }));
                  warn("");
                } catch {
                  warn(t("Invalid capture", "گزارش نامعتبره"));
                }
              }}
            >
              {t("Review", "بررسی")}
            </button>
          )}
        </section>
      </dialog>
    </>
  );
}
type Rule = {
  path: string;
  method: string;
  status: number;
  body: string;
  delay: number;
  hits?: number;
};
type Role = {
  role: string;
  image: string;
  route: string;
  visible: boolean | null;
  issues: { kind: string; detail: string }[];
};
type Match = {
  id: string;
  relative: string;
  line: number;
  column: number;
  reason: string;
};
type Sample = {
  i: number;
  heap: number | null;
  dom: number | null;
  elements: number;
  listeners: number | null;
};
const initial: Rule = {
  path: "/api/items",
  method: "GET",
  status: 200,
  body: "[]",
  delay: 0,
};
export function Experiments({
  tab,
  active,
  t,
  selector,
  busy,
  wait,
}: {
  tab: number;
  active: Status;
  t: T;
  selector: string;
  busy: boolean;
  wait: (v: boolean) => void;
}) {
  const id = active.id;
  const [notice, note] = useState(""),
    [err, warn] = useState(""),
    [rule, edit] = useState(initial),
    [saved, save] = useState<Rule | null>(null);
  const [choices, list] = useState<string[]>([]),
    [sel, point] = useState(
      selector !== "html" ? selector : tab === 11 ? "main button" : "",
    ),
    [matches, found] = useState<Match[]>(),
    [roles, compare] = useState<Role[]>(),
    [path, route] = useState(""),
    [n, repeat] = useState(5),
    [data, samples] = useState<Sample[]>();
  useEffect(() => {
    if (tab !== 8) return;
    const stop = api.on((key, value) => {
      if (key !== "mock-hits") return;
      const data = value as unknown as { id: number; hits: number };
      if (data.id === id) save((v) => v && { ...v, hits: data.hits });
    });
    void api.call<Rule | null>("mock-get", { id }).then((v) => {
      save(v);
      if (v) edit(v);
    });
    return stop;
  }, [id, tab]);
  function run(f: () => Promise<void>) {
    wait(true);
    warn("");
    note("");
    f()
      .catch((e) => warn(errorText(e)))
      .finally(() => wait(false));
  }
  const selectorField = (
    <input
      dir="ltr"
      placeholder="CSS selector"
      aria-label="Target selector"
      value={sel}
      onChange={(e) => {
        point(e.target.value);
        found(undefined);
        samples(undefined);
        compare(undefined);
      }}
    />
  );
  return (
    <div className="exp">
      <fieldset disabled={busy}>
        {tab === 8 && (
          <>
            <section>
              <select
                aria-label="Method"
                value={rule.method}
                onChange={(e) => edit({ ...rule, method: e.target.value })}
              >
                {["GET", "POST", "PUT", "PATCH", "DELETE"].map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
              <input
                aria-label="API path"
                dir="ltr"
                value={rule.path}
                onChange={(e) => edit({ ...rule, path: e.target.value })}
              />
              <label>
                HTTP{" "}
                <input
                  type="number"
                  min={200}
                  max={599}
                  value={rule.status}
                  onChange={(e) => edit({ ...rule, status: +e.target.value })}
                />
              </label>
              <label>
                {t("Delay", "تأخیر")} (ms)
                <input
                  type="number"
                  min={0}
                  max={5000}
                  value={rule.delay}
                  onChange={(e) => edit({ ...rule, delay: +e.target.value })}
                />
              </label>
            </section>
            <section>
              {[
                [t("Empty body", "بدنهٔ خالی"), 200, ""],
                ["500", 500, '{"error":"Test failure"}'],
                [t("Malformed JSON", "JSON ناقص"), 200, '{"items":'],
                [t("Empty list", "فهرست خالی"), 200, "[]"],
              ].map(([label, status, body]) => (
                <button
                  key={label}
                  onClick={() =>
                    edit({
                      ...rule,
                      status: Number(status),
                      body: String(body),
                    })
                  }
                >
                  {label}
                </button>
              ))}
            </section>
            <textarea
              dir="ltr"
              aria-label="Response body"
              maxLength={65536}
              value={rule.body}
              onChange={(e) => edit({ ...rule, body: e.target.value })}
            />
            <section>
              <button
                className="primary"
                onClick={() =>
                  run(async () => {
                    save(await api.call<Rule>("mock-set", { id, rule }));
                    note(
                      t("Rule active on this view", "قانون در این نما فعاله"),
                    );
                  })
                }
              >
                {t("Apply mock", "فعال‌سازی")}
              </button>
              {saved && (
                <>
                  <button
                    onClick={() =>
                      run(async () =>
                        save(await api.call<Rule>("mock-reload", { id })),
                      )
                    }
                  >
                    {t("Reload view", "بارگذاری دوباره")}
                  </button>
                  <button
                    onClick={() =>
                      run(async () =>
                        save(await api.call<Rule>("mock-get", { id })),
                      )
                    }
                  >
                    {t("Refresh hits", "شمارش درخواست‌ها")}
                  </button>
                  <button
                    onClick={() =>
                      run(async () => {
                        await api.call("mock-set", { id, rule: null });
                        save(null);
                      })
                    }
                  >
                    {t("Remove mock", "حذف قانون")}
                  </button>
                </>
              )}
            </section>
            {saved && (
              <p dir="ltr">
                {saved.method} {saved.path} → HTTP {saved.status} · {saved.hits}{" "}
                hits
              </p>
            )}
            <p>
              {t(
                "One exact same-origin fetch or XHR path, ignoring query strings. Other requests still go to the server. Use test data.",
                "فقط یک مسیر دقیق هم‌مبدأ برای fetch یا XHR، بدون درنظرگرفتن پارامترها. بقیهٔ درخواست‌ها به سرور می‌رسن. از دادهٔ تست استفاده کن.",
              )}
            </p>
          </>
        )}
        {tab === 9 && (
          <>
            <section>
              {selectorField}
              <button
                onClick={() =>
                  run(async () =>
                    list(await api.call<string[]>("source-pick", { id })),
                  )
                }
              >
                {t("List elements", "فهرست عناصر")}
              </button>
              <button
                className="primary"
                disabled={!sel}
                onClick={() =>
                  run(async () => {
                    found(undefined);
                    const r = await api.call<{
                      results: Match[];
                      limited: boolean;
                    } | null>("source-find", { id, selector: sel });
                    if (r) {
                      found(r.results);
                      if (r.limited)
                        note(t("Partial search", "جست‌وجوی محدود"));
                    }
                  })
                }
              >
                {t("Choose source folder", "انتخاب پوشهٔ سورس")}
              </button>
            </section>
            {!!choices.length && (
              <div className="st-nodes" dir="ltr">
                {choices.map((q, i) => (
                  <button
                    key={i}
                    aria-pressed={sel === q}
                    onClick={() => {
                      point(q);
                      found(undefined);
                    }}
                  >
                    {q}
                  </button>
                ))}
              </div>
            )}
            <p>
              {t(
                "Verify the location before opening VS Code. Matches without source metadata are estimates.",
                "قبل از باز کردن VS Code محل رو بررسی کن. نتایج بدون متادیتای سورس تقریبی‌ان.",
              )}
            </p>
            {matches?.length === 0 && (
              <p>{t("No matching source found.", "سورس مرتبطی پیدا نشد.")}</p>
            )}
            {matches?.map((m) => (
              <section className="exp-row" dir="ltr" key={m.id}>
                <code>
                  {m.relative}:{m.line}:{m.column}
                </code>
                <small>{m.reason}</small>
                <span />
                <button
                  onClick={() =>
                    run(async () => {
                      await api.call("source-code", { key: m.id });
                    })
                  }
                >
                  VS Code
                  <ArrowUpRight />
                </button>
              </section>
            ))}
          </>
        )}
        {tab === 10 && (
          <>
            <p>
              {t(
                "Sign in manually in two isolated Firefox windows. Use test accounts on the same origin. Real actions reach the server. Sessions stay open until cleared or the workspace closes.",
                "در دو پنجرهٔ مجزای فایرفاکس با حساب آزمایشی هم‌مبدأ وارد شو. عملیات واقعی به سرور می‌رسه. نشست‌ها تا پاک‌سازی یا بستن فضای کار باز می‌مونن.",
              )}
            </p>
            <section>
              {["A", "B"].map((role) => (
                <button
                  key={role}
                  onClick={() =>
                    run(async () => {
                      await api.call("role-open", { id, role });
                      note(t("Window opened", "پنجره باز شد") + " · " + role);
                    })
                  }
                >
                  {t("Open role", "باز کردن نقش")} {role}
                </button>
              ))}
              <span />
              <button
                onClick={() =>
                  run(async () => {
                    await api.call("role-clear");
                    compare(undefined);
                    note(t("Sessions closed", "نشست‌ها بسته شدن"));
                  })
                }
              >
                {t("Clear sessions", "پاک کردن نشست‌ها")}
              </button>
            </section>
            <section>
              <input
                dir="ltr"
                placeholder={t(
                  "/dashboard or blank for current pages",
                  "مسیر یا خالی برای صفحهٔ فعلی",
                )}
                value={path}
                onChange={(e) => {
                  route(e.target.value);
                  compare(undefined);
                }}
              />
              {selectorField}
              <button
                className="primary"
                onClick={() =>
                  run(async () => {
                    compare(undefined);
                    compare(
                      await api.call<Role[]>("role-compare", {
                        id,
                        path,
                        selector: sel,
                      }),
                    );
                  })
                }
              >
                {t("Compare roles", "مقایسهٔ نقش‌ها")}
              </button>
            </section>
            {roles && (
              <div className="st-pair">
                {roles.map((v) => (
                  <div key={v.role}>
                    <b dir="ltr">
                      {v.role} · {v.route}
                    </b>
                    <p>
                      {v.visible === null
                        ? ""
                        : v.visible
                          ? t("Element visible", "عنصر پیداست")
                          : t("Element not visible", "عنصر دیده نشد")}
                    </p>
                    <div className="st-canvas">
                      <img
                        src={"data:image/jpeg;base64," + v.image}
                        alt={v.role}
                      />
                    </div>
                    {v.issues.map((i, j) => (
                      <p key={j}>
                        {i.kind} · {i.detail}
                      </p>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </>
        )}
        {tab === 11 && (
          <>
            <p>
              {t(
                "Repeat a harmless button or summary on a fresh test page. Same-origin GETs can still change server state. Chromium includes post-GC JS heap and listener counts. Growth alone does not prove a leak.",
                "یک دکمهٔ بی‌خطر یا summary رو در صفحهٔ تازه تکرار کن. GET هم می‌تونه وضعیت سرور رو عوض کنه. حافظه بعد از پاک‌سازی و تعداد شنونده‌ها فقط در کرومیوم اندازه‌گیری می‌شن. رشد به‌تنهایی نشونهٔ قطعی نشت نیست.",
              )}
            </p>
            <section>
              {selectorField}
              <select
                aria-label="Cycles"
                value={n}
                onChange={(e) => {
                  repeat(+e.target.value);
                  samples(undefined);
                }}
              >
                {[3, 5, 10, 20].map((k) => (
                  <option key={k} value={k}>
                    {k} ×
                  </option>
                ))}
              </select>
              <button
                className="primary"
                disabled={!sel}
                onClick={() =>
                  run(async () => {
                    samples(undefined);
                    const r = await api.call<{
                      samples: Sample[];
                      blocked: number;
                    }>("studio-run", {
                      id,
                      tool: "memory",
                      selector: sel,
                      iterations: n,
                    });
                    samples(r.samples);
                    if (r.blocked)
                      note(
                        r.blocked +
                          " " +
                          t("requests blocked", "درخواست مسدود"),
                      );
                  })
                }
              >
                <Play />
                {t("Measure growth", "بررسی رشد")}
              </button>
            </section>
            {data && (
              <div dir="ltr" className="exp-metrics">
                {(["elements", "heap", "listeners", "dom"] as const).map(
                  (key, i) => {
                    const fmt = (v: number | null) =>
                      v === null
                        ? "—"
                        : key === "heap"
                          ? (v / 1048576).toFixed(2) + " MiB"
                          : String(v);
                    const start = data[0][key],
                      end = data.at(-1)![key],
                      max = Math.max(1, ...data.map((x) => x[key] || 0));
                    return (
                      <div key={key}>
                        <strong>
                          {
                            [
                              "Live elements",
                              "JS heap",
                              "Listeners",
                              "DOM nodes",
                            ][i]
                          }
                        </strong>
                        <p>
                          {fmt(start)} → {fmt(end)}
                        </p>
                        {start !== null && end !== null && (
                          <>
                            <b>
                              Δ {end > start ? "+" : ""}
                              {fmt(end - start)}
                            </b>
                            {data.map((r) => (
                              <div key={r.i} className="exp-sample">
                                <small>#{r.i}</small>
                                <div
                                  className="st-bar"
                                  style={{
                                    width: (100 * (r[key] || 0)) / max + "%",
                                  }}
                                />
                                <code>{fmt(r[key])}</code>
                              </div>
                            ))}
                          </>
                        )}
                      </div>
                    );
                  },
                )}
              </div>
            )}
          </>
        )}
      </fieldset>
      {busy && (
        <section role="status">
          <div className="spinner" />
          {t("Working…", "در حال اجرا…")}
          {tab === 11 && (
            <button onClick={() => api.call("studio-cancel")}>
              <Square />
              {t("Cancel", "توقف")}
            </button>
          )}
        </section>
      )}
      {notice && <p>{notice}</p>}
      {err && <p role="alert">{err}</p>}
    </div>
  );
}
