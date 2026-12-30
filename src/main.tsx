import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowRight,
  ArrowUpRight,
  SlidersHorizontal,
  Cloud,
  Import,
  Play,
  ScanLine,
  RefreshCw,
  Save,
  Settings2,
  Plus,
  ChevronRight,
  Link2,
  PanelBottom,
  TriangleAlert,
  X,
  Search,
  Activity,
  History,
  Trash2,
  ArrowLeft,
  Download,
  Puzzle,
} from "lucide-react";
import {
  api,
  notify,
  local,
  type Config,
  type Initial,
  type Issue,
  type Log,
  type Scan,
  type Status,
  type Update,
  type Report,
  type Step,
} from "./types";
import { Settings, Preview } from "./views";
import { Tools, Recorder, Compare, Rules, Connections } from "./panels";
import { Discovery } from "./discovery";
import { ExtensionSetup } from "./ExtensionSetup";
import { BugCapture } from "./experiments";
import { Studio } from "./studio";
import { useMotion, TabRail, moveWorkspace, Presence } from "./motion";
import "./style.css";
import "./motion.css";
import { Fixes, Bridge } from "./fixes";
import { FreshMachine } from "./fresh";

const tabs = [
  "Issues",
  "Breakpoints",
  "Simulate",
  "Record",
  "Compare",
  "Elements",
  "Timeline",
  "Network",
  "Console",
  "Rules",
  "Reports",
];
const faTabs = [
  "مشکلات",
  "عرض صفحه",
  "شبیه‌سازی",
  "ضبط",
  "مقایسه",
  "عناصر",
  "رویدادها",
  "شبکه",
  "کنسول",
  "قوانین",
  "گزارش‌ها",
];
function Logo() {
  return (
    <strong>
      <svg
        width="32"
        height="32"
        viewBox="0 0 32 32"
        fill="none"
        stroke="currentColor"
        strokeWidth="3.1"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M5 19V5H19L27 13V27H13L5 19Z" />
        <path d="M5 5L13 13H27M13 13V27M19 5V19H5" />
      </svg>
      Repro
    </strong>
  );
}
function App() {
  const { reduced, setReduced } = useMotion();
  const [sampleTotal, totalSamples] = useState(0);
  const [initial, init] = useState<Initial>(),
    [cfg, config] = useState<Config>(),
    [views, setViews] = useState<Status[]>([]),
    [logs, log] = useState<Log[]>([]);
  const [id, choose] = useState(0),
    [focus, focusOn] = useState(false),
    [order, sort] = useState<number[]>([]),
    [working, work] = useState(""),
    [popup, modal] = useState(""),
    [message, say] = useState(""),
    [name, title] = useState("");
  const [tab, go] = useState(0),
    [tall, grow] = useState(false),
    [mirror, link] = useState(false),
    [record, recording] = useState(false),
    [query, filter] = useState(""),
    [selector, point] = useState("html"),
    [props, inspect] = useState<unknown>();
  const [resolved, resolve] = useState<Issue[]>([]),
    [returned, regress] = useState<string[]>([]),
    [startCmd, cmd] = useState("");
  const [theme, paint] = useState(local("theme", "dark")),
    [lang, language] = useState(local("lang", "en")),
    [scan, options] = useState({ from: 320, to: 520, step: 4 }),
    [progress, advance] = useState<Update[]>([]),
    [result, report] = useState<Scan>(),
    [paused, pause] = useState(false);
  const [run, selectRun] = useState<number>(),
    [summary, details] = useState<Report>(),
    [previous, remember] = useState<Issue[]>([]),
    [status, mark] = useState<Record<string, string>>({});
  const [showSetup, setShowSetup] = useState(false);
  const [offer, setOffer] = useState(() => !local("extension-dismissed", ""));
  function dismissOffer() {
    setOffer(false);
    localStorage.setItem("repro-extension-dismissed", "1");
  }
  const [finding, setFinding] = useState(false);
  const [epoch, nextEpoch] = useState(0);
  const form = useRef<HTMLInputElement>(null);
  const fa = lang === "fa",
    t = (en: string, ir: string) => (fa ? ir : en);
  function navigate(n: number) {
    go(n);
    filter("");
    modal("");
    grow([3, 4, 10].includes(n));
  }
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.lang = lang;
    localStorage.setItem("repro-theme", theme);
    localStorage.setItem("repro-lang", lang);
  }, [theme, lang]);
  useEffect(() => {
    const bad = (e: PromiseRejectionEvent) =>
        say(String(e.reason).slice(0, 240)),
      note = (e: Event) => say((e as CustomEvent).detail);
    const key = (e: KeyboardEvent) => {
      if (document.querySelector("dialog[open]")) return;
      if (e.key === "Escape") {
        moveWorkspace(() => {
          modal("");
          focusOn(false);
          grow(false);
        });
      }
      if (e.ctrlKey || e.metaKey) {
        if (e.key === "k") {
          e.preventDefault();
          cmd("");
          modal("Commands");
        }
        if (e.key === "l") {
          e.preventDefault();
          form.current?.focus();
        }
      }
    };
    window.addEventListener("keydown", key);
    window.addEventListener("message-repro", note);
    window.addEventListener("unhandledrejection", bad);
    api.call<Initial>("initial").then((x) => {
      init(x);
      config({ ...x.defaults, url: x.external || "" });
    });
    const stop = api.on((kind, msg) => {
      if (kind === "url") {
        config((c) => (c ? { ...c, url: String(msg) } : c));
        say("Received URL. Review it before starting a new session.");
        return;
      }
      const m = msg as Update;
      if (kind === "log") log((v) => [m, ...v].slice(0, 500));
      if (kind === "progress") advance((v) => [...v, m]);
      if (kind === "audit")
        setViews((v) =>
          v.map((s) => (s.id === m.id ? { ...s, issues: m.issues } : s)),
        );
    });
    return () => {
      stop();
      window.removeEventListener("keydown", key);
      window.removeEventListener("message-repro", note);
      window.removeEventListener("unhandledrejection", bad);
    };
  }, []);
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => say(""), 6500);
    return () => clearTimeout(timer);
  }, [message]);
  if (!initial || !cfg)
    return (
      <main className="loading">
        <Logo />
      </main>
    );
  const c = cfg,
    base = initial,
    active = views[id],
    running = views.length > 0,
    locked = !!working;
  async function launch(
    next: Config,
    cloud?: { user: string; key: string },
    captured = false,
  ) {
    const url = next.url.trim() || "demo";
    work("Opening browsers");
    log([]);
    modal("");
    say("");
    report(undefined);
    advance([]);
    selectRun(undefined);
    details(undefined);
    remember([]);
    mark({});
    resolve([]);
    regress([]);
    try {
      const loaded = await api.call<Status[]>("open", {
        cfg: { ...next, url },
        cloud: !!cloud,
        ...cloud,
      });
      config({ ...next, url });
      setViews(loaded);
      nextEpoch((n) => n + 1);
      sort(loaded.map((x) => x.id));
      choose(loaded.find((x) => x.ready)?.id || 0);
      focusOn(false);
      navigate(0);
      recording(false);
      if (captured) {
        link(false);
        try {
          await api.call("bug-scroll", { id: 0, amount: next.steps[0].amount });
        } catch {
          say(
            t(
              "Opened without scroll restoration",
              "نما بدون بازگرداندن اسکرول باز شد",
            ),
          );
        }
      }
    } catch (e) {
      setViews([]);
      say(String(e));
    } finally {
      work("");
    }
  }
  async function home() {
    if (locked) return;
    const saved = await api.call<Initial["saved"]>("home");
    init({ ...base, saved });
    setViews([]);
    config({ ...c, url: c.url === "demo" ? "" : c.url });
    modal("");
  }
  function steps(a: Step[]) {
    config((v) => (v ? { ...v, steps: a } : v));
  }
  async function resize(width: number, height?: number, index = id) {
    const next = await api.call<Status[]>("resize", {
      id: index,
      width,
      height,
    });
    setViews(next);
    config({
      ...c,
      views: c.views.map((v, i) =>
        i === index ? { ...v, width, height: height || v.height } : v,
      ),
    });
  }
  const keyOf = (i: Issue) => [i.id, i.kind, i.selector].join("|");
  const all = views.flatMap((v) => v.issues),
    issues = all.filter((i) => !c.ignored.includes(keyOf(i)));
  const fixed = resolved;
  async function review() {
    work("Checking layout and accessibility");
    remember(all);
    try {
      const result = await api.call<{
        data: Report;
        history: Initial["history"];
      }>("review");
      const now = result.data.views.flatMap((v) => v.issues);
      if (
        !result.data.views.some(
          (v) => !v.ready || v.issues.some((i) => i.kind === "Coverage"),
        ) &&
        !result.data.events.some((e) => e.kind === "Load error")
      ) {
        const removed = all.filter(
          (i) => !now.some((j) => keyOf(i) === keyOf(j)),
        );
        const older = resolved.filter(
          (i) => !now.some((j) => keyOf(i) === keyOf(j)),
        );
        regress(
          now
            .filter(
              (i) =>
                resolved.some((j) => keyOf(j) === keyOf(i)) ||
                returned.includes(keyOf(i)),
            )
            .map(keyOf),
        );
        resolve([...older, ...removed]);
      }
      details(result.data);
      selectRun(undefined);
      init({ ...base, history: result.history });
      navigate(0);
    } finally {
      work("");
    }
  }
  async function hunt() {
    work("Scanning widths");
    report(undefined);
    advance([]);
    totalSamples(Math.floor((scan.to - scan.from) / scan.step) + 1);
    pause(false);
    try {
      report(await api.call<Scan>("scan", { id, ...scan }));
    } finally {
      work("");
    }
  }
  async function show(css: string, n = id) {
    choose(n);
    point(css);
    navigate(5);
    inspect(null);
    inspect(await api.call("inspect", { selector: css, id: n }));
  }
  const btnSettings = (
    <button title="Preferences" onClick={() => modal("Preferences")}>
      <Settings2 />
    </button>
  );
  const urlbar = (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void launch(c);
      }}
    >
      <label>
        <Search />
        <input
          ref={form}
          dir="ltr"
          placeholder="https://example.com  or  http://localhost:3000"
          aria-label="Project URL"
          value={c.url}
          onChange={(e) => config({ ...c, url: e.target.value })}
        />
      </label>
      <button className="primary" disabled={locked}>
        {t("Run test", "اجرای تست")}
        <ArrowRight />
      </button>
    </form>
  );
  const target = {
    views,
    id,
    refresh: (v: Status[]) => {
      setViews(v);
      config({
        ...c,
        views: c.views.map((x, i) => ({
          ...x,
          simulation: v[i].simulation,
          changes: v[i].changes,
        })),
      });
    },
  };
  return (
    <main
      className={running ? "workspace" + (tall ? " tall" : "") : "home"}
      dir={fa ? "rtl" : "ltr"}
    >
      {showSetup && (
        <ExtensionSetup
          t={t}
          prepared={dismissOffer}
          close={() => setShowSetup(false)}
        />
      )}
      <BugCapture
        setup={() => setShowSetup(true)}
        t={t}
        running={running}
        locked={locked}
        apply={(cfg) => void launch(cfg, undefined, true)}
      />
      {!running ? (
        <>
          <header>
            <Logo />
            <span />
            <button onClick={() => modal("Preferences")}>
              {fa ? "تنظیمات" : "Preferences"} <Settings2 />
            </button>
          </header>
          <div className="landing">
            <div className="eyebrow">
              <i className="ok" />
              {t("LOCAL BROWSER LAB", "آزمایشگاه مرورگر محلی")}
            </div>
            <h1>
              {t("One URL.", "یک آدرس.")}
              <br />
              <em>{t("Every breakpoint.", "همهٔ عرض‌ها.")}</em>
            </h1>
            <p>
              {t(
                "Test layouts, replay interactions and catch visual changes.",
                "چیدمان را بررسی کن، تعامل‌ها را تکرار کن و تغییرات ظاهری را ببین.",
              )}
            </p>
            <div className="launcher">
              {urlbar}
              <section>
                {c.views.map((v, i) => (
                  <button key={i} onClick={() => modal("Environments")}>
                    <i className={v.engine} />
                    {v.width}px · {v.engine}
                  </button>
                ))}
                <span />
                <button onClick={() => modal("Environments")}>
                  <SlidersHorizontal />
                  {t("Customize", "تنظیم")}
                </button>
              </section>
            </div>
            <nav>
              <button
                disabled={locked}
                onClick={() => launch({ ...base.defaults })}
              >
                <Play />
                {t("Explore demo", "نمایش نمونه")}
              </button>
              <button
                onClick={async () => {
                  const v = await api.call<Config | null>("import");
                  if (v) {
                    config(v);
                    modal("Environments");
                  }
                }}
              >
                <Import />
                {t("Import recipe", "ورود سناریو")}
              </button>
              <Bridge fa={fa} entry={c.url} />
              <FreshMachine entry={c.url} locked={locked} fa={fa} />
              <button onClick={() => modal("Cloud")}>
                <Cloud /> BrowserStack
              </button>
            </nav>
            {offer && (
              <aside className="ext-offer">
                <Puzzle />
                <span>
                  <b>
                    {t(
                      "Capture bugs from your browser",
                      "ثبت باگ از داخل مرورگر",
                    )}
                  </b>
                  <small>
                    {t(
                      "Bring the page and its display settings into Repro with the optional extension.",
                      "صفحه و تنظیمات نمایشش رو با افزونهٔ اختیاری به ریپرو بیار.",
                    )}
                  </small>
                </span>
                <button onClick={() => setShowSetup(true)}>
                  {t("Set up extension", "راه‌اندازی افزونه")}
                </button>
                <button
                  aria-label={t(
                    "Dismiss extension suggestion",
                    "بستن پیشنهاد افزونه",
                  )}
                  onClick={dismissOffer}
                >
                  <X />
                </button>
              </aside>
            )}
            <p className="fine">
              {t(
                "Only open projects you have permission to test. Each run starts a fresh session.",
                "فقط پروژه‌های مجاز را باز کن. هر اجرا نشست تازه‌ای می‌سازد.",
              )}
            </p>
            {base.saved.length > 0 && (
              <>
                <h3>{t("Saved workspaces", "پروژه‌های ذخیره‌شده")}</h3>
                {base.saved.map((v) => (
                  <section className="line" key={v.name}>
                    <button
                      onClick={async () => {
                        config(await api.call<Config>("load", v));
                        title(v.name);
                      }}
                    >
                      <History />
                      {v.name}
                      <ArrowUpRight />
                    </button>
                    <span />
                    <button
                      title="Delete saved workspace"
                      onClick={async () => {
                        if (confirm("Remove " + v.name + "?"))
                          init({ ...base, saved: await api.call("remove", v) });
                      }}
                    >
                      <Trash2 />
                    </button>
                  </section>
                ))}
              </>
            )}
          </div>
        </>
      ) : (
        <>
          <header>
            <button
              title="Return home, closing sessions"
              disabled={locked}
              onClick={home}
            >
              <Logo />
            </button>
            {urlbar}
            <button
              title="Back"
              onClick={() =>
                api.call("action", { id, mirror, step: { type: "back" } })
              }
            >
              <ArrowLeft />
            </button>
            <button
              title="Forward"
              onClick={() =>
                api.call("action", { id, mirror, step: { type: "forward" } })
              }
            >
              <ArrowRight />
            </button>
            <button
              title="Environments"
              disabled={locked}
              onClick={() => modal("Environments")}
            >
              <SlidersHorizontal />
            </button>
            <button
              title="Mirror supported interactions"
              aria-pressed={mirror}
              onClick={() => link(!mirror)}
            >
              <Link2 />
              {t("Mirror", "همگام")}
            </button>
            <button title="Save workspace" onClick={() => modal("Save")}>
              <Save />
            </button>
            {btnSettings}
            <Studio
              key={epoch}
              active={active}
              fa={fa}
              onOpen={setFinding}
              locked={locked || !active.ready}
              selector={selector}
            />
            <Discovery
              key={`${epoch}-${id}`}
              id={id}
              locked={locked || !active.ready}
              fa={fa}
              name={active.name}
              onOpenChange={setFinding}
            />
            <button className="primary" disabled={locked} onClick={review}>
              <ScanLine />
              {t("Inspect", "بررسی")}
            </button>
          </header>
          <div
            className="stage"
            dir="ltr"
            style={{
              gridTemplateColumns: focus
                ? "1fr"
                : "repeat(" + Math.min(order.length, 3) + ",minmax(285px,1fr))",
            }}
          >
            {order.map((n) => (
              <Preview
                key={epoch + "-" + n}
                s={views[n]}
                active={id === n}
                focus={focus}
                select={() => choose(n)}
                toggle={() =>
                  moveWorkspace(() => {
                    choose(n);
                    focusOn(!focus);
                  })
                }
                mirror={mirror}
                steps={steps}
                resize={(w, h) => resize(w, h, n)}
                swap={(x) =>
                  moveWorkspace(() =>
                    sort(order.map((k) => (k === x ? n : k === n ? x : k))),
                  )
                }
                busy={locked || finding || !!popup || (focus && n !== id)}
              />
            ))}
          </div>
          <aside>
            <TabRail tab={tab}>
              {tabs.map((x, i) => (
                <button
                  key={x}
                  aria-pressed={tab === i}
                  disabled={locked}
                  onClick={() => moveWorkspace(() => navigate(i))}
                >
                  {fa ? faTabs[i] : x}
                  {i === 0 && <small>{issues.length}</small>}
                  {i === 3 && record && <i className="bad" />}
                </button>
              ))}
              <span />
              <button
                title="Resize panel"
                onClick={() => moveWorkspace(() => grow(!tall))}
              >
                <PanelBottom />
              </button>
            </TabRail>
            <div key={tab} className="panel">
              {tab === 0 && (
                <>
                  <section>
                    <b>
                      {t("Findings", "مشکلات")} · {issues.length}
                    </b>
                    <input
                      placeholder="Filter findings"
                      value={query}
                      onChange={(e) => filter(e.target.value)}
                    />
                    <span />
                    {fixed.length > 0 && (
                      <small>{fixed.length} no longer detected</small>
                    )}
                    {c.ignored.length > 0 && (
                      <button
                        onClick={async () => {
                          await api.call("rules", {
                            rules: c.rules,
                            ignored: [],
                          });
                          config({ ...c, ignored: [] });
                        }}
                      >
                        Restore ignored ({c.ignored.length})
                      </button>
                    )}
                  </section>
                  {issues
                    .filter((i) =>
                      JSON.stringify(i)
                        .toLowerCase()
                        .includes(query.toLowerCase()),
                    )
                    .map((i, n) => (
                      <section className="line" key={n}>
                        <button
                          className="finding"
                          onClick={() => show(i.selector, i.id)}
                        >
                          <TriangleAlert />
                          <b>
                            {i.kind}{" "}
                            {returned.includes(keyOf(i)) ? "· Reappeared" : ""}
                          </b>
                          <code>{i.selector}</code>
                          <span>{i.detail}</span>
                          <small>
                            {views[i.id].name} · {i.width}px · {i.confidence}
                          </small>
                          <ChevronRight />
                        </button>
                        <button
                          aria-pressed={!!status[keyOf(i)]}
                          onClick={() =>
                            mark({
                              ...status,
                              [keyOf(i)]: status[keyOf(i)]
                                ? ""
                                : "Investigating",
                            })
                          }
                        >
                          {status[keyOf(i)] || "Track"}
                        </button>
                        <button
                          onClick={async () => {
                            const ignored = [...c.ignored, keyOf(i)];
                            await api.call("rules", {
                              rules: c.rules,
                              ignored,
                            });
                            config({ ...c, ignored });
                          }}
                        >
                          Ignore
                        </button>
                      </section>
                    ))}
                  {!issues.length && (
                    <p>
                      No current layout findings. Inspect for accessibility and
                      additional checks. Review the timeline for load failures.
                    </p>
                  )}
                  {logs
                    .filter(
                      (l) =>
                        [
                          "Unavailable",
                          "Failure",
                          "Error",
                          "Load error",
                          "Crash",
                          "Mismatch",
                          "Slow response",
                          "Blocked",
                          "Coverage",
                        ].includes(l.kind) || Number(l.status) >= 400,
                    )
                    .slice(0, 15)
                    .map((l, i) => (
                      <p key={i}>
                        {views[l.id]?.name} · {l.kind} · {l.detail}
                      </p>
                    ))}
                </>
              )}
              {tab === 1 && (
                <>
                  <section>
                    {(["from", "to", "step"] as const).map((k) => (
                      <label key={k}>
                        {k}
                        <input
                          type="number"
                          disabled={locked}
                          value={scan[k]}
                          onChange={(e) =>
                            options({ ...scan, [k]: +e.target.value })
                          }
                        />
                      </label>
                    ))}
                    {locked ? (
                      <>
                        <button
                          onClick={async () => pause(await api.call("pause"))}
                        >
                          {paused ? "Resume" : "Pause"}
                        </button>
                        <button onClick={() => api.call("cancel")}>
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button className="primary" onClick={hunt}>
                        Scan {active.name}
                      </button>
                    )}
                    {progress.length} samples · {progress.at(-1)?.width || "—"}
                    px {result?.stopped ? "· incomplete" : ""}
                  </section>
                  <div className="strip">
                    {progress.map((m) => (
                      <div
                        title={m.width + "px"}
                        key={m.width}
                        style={{
                          width: 100 / Math.max(sampleTotal, 1) + "%",
                          background: m.failed ? "#ff875a" : "var(--accent)",
                        }}
                      />
                    ))}
                  </div>
                  {result?.rows.map((r) => (
                    <button
                      key={r.start}
                      onClick={async () => {
                        await resize(r.start);
                        await show(r.issue.selector);
                      }}
                    >
                      {r.start}–{r.end}px · {r.issue.selector}
                      <ArrowRight />
                    </button>
                  ))}
                  <p>
                    Only sampled widths are checked. Orange marks horizontal
                    overflow. Select a result to inspect it.
                  </p>
                </>
              )}
              {tab === 2 && <Tools {...target} />}
              {tab === 3 && (
                <Recorder
                  id={id}
                  steps={c.steps}
                  set={steps}
                  record={record}
                  toggle={recording}
                  mirror={mirror}
                />
              )}
              {tab === 4 && <Compare {...target} />}
              {tab === 5 && (
                <>
                  <section>
                    <input
                      placeholder="CSS selector"
                      value={selector}
                      onChange={(e) => point(e.target.value)}
                    />
                    <button onClick={() => show(selector)}>Highlight</button>
                    <Fixes id={id} selector={selector} fa={fa} />
                    <button
                      onClick={async () =>
                        inspect(
                          await Promise.all(
                            views.map(async (v) => ({
                              view: v.name,
                              metrics: await api
                                .call("inspect", { id: v.id, selector })
                                .catch(() => null),
                            })),
                          ),
                        )
                      }
                    >
                      Compare styles
                    </button>
                    <button
                      onClick={async () =>
                        inspect(await api.call("snapshot", { id }))
                      }
                    >
                      Document outline
                    </button>
                  </section>
                  <pre>{JSON.stringify(props, null, 2)}</pre>
                </>
              )}
              {[6, 7, 8].includes(tab) && (
                <>
                  <section>
                    <input
                      placeholder="Search events"
                      value={query}
                      onChange={(e) => filter(e.target.value)}
                    />
                    <span />
                    <button onClick={() => log([])}>Clear view</button>
                  </section>
                  {logs
                    .filter(
                      (l) =>
                        (tab === 6 ||
                          (tab === 7 &&
                            ["Network", "Failure"].includes(l.kind)) ||
                          (tab === 8 &&
                            ["Console", "Error"].includes(l.kind))) &&
                        l.detail.toLowerCase().includes(query.toLowerCase()),
                    )
                    .map((l, i) => (
                      <section className="line" key={i}>
                        <code>+{l.ms}ms</code>
                        <b>{views[l.id]?.name}</b>
                        {l.kind} · {l.detail}
                        {l.duration !== undefined && (
                          <>
                            <meter min={0} max={3000} value={l.duration} />
                            {l.duration}ms
                            <details>
                              <summary>Headers</summary>
                              <pre>
                                {JSON.stringify(
                                  { request: l.request, response: l.response },
                                  null,
                                  2,
                                )}
                              </pre>
                            </details>
                          </>
                        )}
                      </section>
                    ))}
                </>
              )}
              {tab === 9 && (
                <Rules
                  rules={c.rules}
                  save={async (rules) => {
                    await api.call("rules", { rules, ignored: c.ignored });
                    config({ ...c, rules });
                    notify("Checks updated. Select Inspect to run them.");
                  }}
                />
              )}
              {tab === 10 && (
                <>
                  <section>
                    <button onClick={review}>
                      <RefreshCw /> Inspect & save run
                    </button>
                    {["json", "html", "md", "pdf", "recipe", "test"].map(
                      (format) => (
                        <button
                          key={format}
                          onClick={async () =>
                            notify(await api.call("export", { run, format }))
                          }
                        >
                          <Download />
                          {format === "recipe"
                            ? "Bug DNA"
                            : format === "test"
                              ? "Playwright"
                              : format.toUpperCase()}
                        </button>
                      ),
                    )}
                    <button onClick={() => modal("Connect")}>File issue</button>
                  </section>
                  <p>
                    Latest 60 inspections · reports use the selected run.
                    Recipes and scripts use the current scenario. Review exports
                    before sharing.
                  </p>
                  <section>
                    <button
                      aria-pressed={!run}
                      onClick={async () => {
                        selectRun(undefined);
                        details(await api.call<Report>("report"));
                      }}
                    >
                      Live
                    </button>
                    {base.history.map((h) => (
                      <button
                        key={h.id}
                        aria-pressed={run === h.id}
                        onClick={async () => {
                          selectRun(h.id);
                          details(
                            await api.call<Report>("report", { run: h.id }),
                          );
                        }}
                      >
                        #{h.id} · {h.origin} · {h.n} findings
                      </button>
                    ))}
                  </section>
                  {summary && <pre>{JSON.stringify(summary, null, 2)}</pre>}
                </>
              )}
            </div>
          </aside>
          <footer>
            <i className={active.ready ? "ok" : "bad"} />
            <span
              className="view-status"
              title={`${active.name} · ${active.engine} ${active.version ?? ""} · ${active.width} × ${active.height}`}
            >
              {active.name} · {active.engine} {active.version} · {active.width}{" "}
              × {active.height}
            </span>
            {mirror ? (
              <button
                title="Sync current non-sensitive standalone text field"
                onClick={async () =>
                  steps(await api.call("input-sync", { id }))
                }
              >
                Sync test field
              </button>
            ) : (
              "Independent views"
            )}{" "}
            <button onClick={() => modal("Commands")}>Ctrl / ⌘ K</button>
          </footer>
        </>
      )}
      <Presence>
        {popup && (
          <div
            className="veil"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) modal("");
            }}
          >
            <div role="dialog" aria-modal="true" key={popup} className="dialog">
              <button className="close" title="Close" onClick={() => modal("")}>
                <X />
              </button>
              {popup === "Environments" && (
                <Settings
                  cfg={c}
                  base={base.defaults.views}
                  save={(v) => {
                    config({ ...c, views: v });
                    modal("");
                    if (running) void launch({ ...c, views: v });
                  }}
                />
              )}
              {popup === "Save" && (
                <>
                  <h2>Save workspace</h2>
                  <p>
                    Query strings and typed values are removed. Check URL paths
                    and selectors for private details.
                  </p>
                  <input
                    placeholder="Project name"
                    value={name}
                    onChange={(e) => title(e.target.value)}
                  />
                  <button
                    className="primary"
                    onClick={async () => {
                      if (
                        base.saved.some((s) => s.name === name.trim()) &&
                        !confirm("Replace workspace?")
                      )
                        return;
                      init({
                        ...base,
                        saved: await api.call("save", { name }),
                      });
                      modal("");
                      notify("Workspace saved");
                    }}
                  >
                    Save
                  </button>
                </>
              )}
              {popup === "Preferences" && (
                <>
                  <h2>Preferences</h2>
                  <button
                    className="ext-link"
                    onClick={() => setShowSetup(true)}
                  >
                    <Puzzle />
                    {t("Set up extension", "راه‌اندازی افزونه")}
                  </button>
                  <section>
                    <button
                      onClick={() => paint(theme === "dark" ? "light" : "dark")}
                    >
                      Theme · {theme}
                    </button>
                    <button onClick={() => language(fa ? "en" : "fa")}>
                      English / فارسی
                    </button>
                    <button
                      aria-pressed={reduced}
                      onClick={() => setReduced(!reduced)}
                    >
                      {t("Reduce motion", "کاهش حرکت")}
                    </button>
                    <button onClick={() => api.call("updates")}>
                      Check releases
                    </button>
                  </section>
                  <p>
                    Storage includes saved recipes, report history and image
                    baselines. Browser sessions are temporary. No telemetry.
                  </p>
                  <button
                    className="danger"
                    onClick={async () => {
                      if (
                        confirm(
                          "Permanently clear workspaces, baselines and reports?",
                        )
                      ) {
                        await api.call("clear");
                        localStorage.removeItem("templates");
                        init({ ...base, saved: [], history: [] });
                        details(undefined);
                        selectRun(undefined);
                        modal("");
                      }
                    }}
                  >
                    Clear saved data
                  </button>
                </>
              )}
              {popup === "Connect" && <Connections />}
              {popup === "Cloud" && (
                <Connections
                  cloud={(user, key) =>
                    launch(
                      { ...c, views: [base.defaults.views[0]] },
                      { user, key },
                    )
                  }
                />
              )}
              {popup === "Commands" && (
                <>
                  <h2>Commands</h2>
                  <input
                    placeholder="Search panels…"
                    autoFocus
                    value={startCmd}
                    onChange={(e) => cmd(e.target.value)}
                    onKeyDown={(e) => {
                      const i = tabs.findIndex((x) =>
                        x.toLowerCase().includes(startCmd.toLowerCase()),
                      );
                      if (running && e.key === "Enter" && i >= 0) navigate(i);
                    }}
                  />
                  <section>
                    {running &&
                      tabs.map(
                        (x, i) =>
                          x.toLowerCase().includes(startCmd.toLowerCase()) && (
                            <button
                              key={x}
                              onClick={() => moveWorkspace(() => navigate(i))}
                            >
                              {x}
                            </button>
                          ),
                      )}
                    <button onClick={() => modal("Environments")}>
                      Environments
                    </button>
                    <button onClick={() => modal("Preferences")}>
                      Preferences
                    </button>
                  </section>
                </>
              )}
            </div>
          </div>
        )}
      </Presence>
      <Presence>
        {(message || working) && (
          <div className="toast" role="status" onClick={() => say("")}>
            {!message && <div className="spinner" aria-hidden="true" />}
            {message || working + "…"}
          </div>
        )}
      </Presence>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
