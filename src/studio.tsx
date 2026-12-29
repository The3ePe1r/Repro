import { Experiments } from "./experiments";
import { useEffect, useState, useRef } from "react";
import {
  Braces,
  FileSearch,
  Users,
  MemoryStick,
  Layers,
  Scan,
  Timer,
  MousePointerClick,
  TextCursorInput,
  GitCompare,
  Route,
  History,
  ArrowRight,
  X,
  Play,
  Pause,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Square,
  RefreshCw,
  FlaskConical,
} from "lucide-react";
import { api, type Status } from "./types";
import "./studio.css";
type T = (en: string, fa: string) => string;
type Box = {
  key: string;
  tag: string;
  parent: string;
  x: number;
  y: number;
  w: number;
  h: number;
  styles: Record<string, string>;
  padding: number[];
  margin: number[];
};
type Capture = {
  viewport: number[];
  image: string;
  entries: Box[];
  partial: boolean;
  engine: string;
  blocked: number;
};
type Changes = [string, string | number, string | number][];
type Row = { key: string; kind: string; changes: Changes };
type Comparison = { captures: Capture[]; rows: Row[] };
type Finding = { kind: string; selector: string; detail: string };
type Frame = {
  seq: number;
  ms: number;
  action: string;
  issues: Finding[];
  newIssues: Finding[];
};
type Tape = { record: number | null; frames: Frame[] };
type Sample = {
  engine: string;
  error?: string;
  blocked: number;
  load: number | null;
  fps: number | null;
  slow: number | null;
  dom: number | null;
  ttfb: number | null;
  worst: number | null;
  kb: number | null;
  nodes: number;
  resources: number;
};
type Experiment = {
  before: string;
  after: string;
  applies?: boolean;
  changes?: Changes;
  issues?: Finding[];
  prior?: Finding[];
  blocked: number;
};
type Exploration = {
  limited: boolean;
  pages: {
    route: string;
    depth: number;
    issues: Finding[];
    error?: string;
    blocked: number;
  }[];
};
const engines = ["chromium", "firefox", "webkit"];
const tabs = [
  [
    "Layout X-Ray",
    Scan,
    "See grid, flex and spacing on the page.",
    "گرید، فلکس و فاصله‌ها رو روی صفحه ببین.",
  ],
  [
    "Ghost Overlay",
    Layers,
    "Blend both captures or slide a divider across the page.",
    "دو تصویر رو ترکیب کن یا مرز بین دو تصویر رو جابه‌جا کن.",
  ],
  [
    "DOM Diff",
    GitCompare,
    "Compare structure, position and computed styles.",
    "ساختار، موقعیت و استایل محاسبه‌شده رو مقایسه کن.",
  ],
  [
    "State Inspector",
    MousePointerClick,
    "Try a control state in a temporary session.",
    "حالت یک عنصر رو توی نشست موقت امتحان کن.",
  ],
  [
    "Stress Test",
    TextCursorInput,
    "Change the content in a temporary copy.",
    "محتوا رو در یک نسخهٔ موقت تغییر بده.",
  ],
  [
    "Time Travel",
    History,
    "Jump to new layout, script and request errors between interactions.",
    "خطای چیدمان، اسکریپت یا درخواست رو کنار تصویر هر تعامل ببین.",
  ],
  [
    "Performance Lab",
    Timer,
    "Compare loading and scroll timing across three engines.",
    "زمان بارگذاری و اسکرول رو در سه مرورگر مقایسه کن.",
  ],
  [
    "Auto Explorer",
    Route,
    "Check internal pages from the entry URL, one at a time.",
    "صفحه‌های داخلی رو از آدرس ورودی، یکی‌یکی بررسی کن.",
  ],
  [
    "API Mock Lab",
    Braces,
    "Replace one API response in the selected live view.",
    "پاسخ یک API رو در نمای زندهٔ انتخابی عوض کن.",
  ],
  [
    "Source Detective",
    FileSearch,
    "Select an element, then search your local source folder.",
    "یک عنصر انتخاب کن و پوشهٔ محلی پروژه رو بگرد.",
  ],
  [
    "Auth Flow Lab",
    Users,
    "Compare two independent sign-ins on your test site.",
    "دو ورود مستقل رو در سایت آزمایشی مقایسه کن.",
  ],
  [
    "Memory Leak Hunter",
    MemoryStick,
    "Track memory and DOM growth over repeat interactions.",
    "رشد حافظه و DOM رو بعد از تکرار یک تعامل بررسی کن.",
  ],
] as const;
const image = (v: string) => "data:image/jpeg;base64," + v;
function Findings({ items }: { items: Finding[] }) {
  return (
    <div>
      {items.map((f, i) => (
        <div key={i} className="st-finding">
          <b>{f.kind}</b> <code dir="ltr">{f.selector}</code>
          <div>{f.detail}</div>
        </div>
      ))}
    </div>
  );
}
function Deltas({ changes }: { changes: Changes }) {
  return (
    <div dir="ltr">
      {changes.map(([k, l, r]) => (
        <div className="st-delta" key={k}>
          <code>{k}</code>
          <div>{String(l) || "—"}</div>
          <ArrowRight />
          <b>{String(r) || "—"}</b>
        </div>
      ))}
    </div>
  );
}
const layout = (n: Box) => /grid|flex/.test(n.styles.display);
function XRay({ data, t }: { data: Comparison; t: T }) {
  const [a, b] = data.captures;
  const [selected, pick] = useState(""),
    [side, switchTo] = useState(0),
    [filter, search] = useState("");
  const shot = data.captures[side],
    other = data.captures[1 - side];
  const nodes = shot.entries.filter((n) => n.w > 0 && n.h > 0),
    visible = nodes.filter((n) =>
      (n.key + " " + n.styles.display)
        .toLowerCase()
        .includes(filter.toLowerCase()),
    );
  const cur =
    nodes.find((n) => n.key === selected) || nodes.find(layout) || nodes[0];
  if (!cur)
    return <p>{t("No visible elements", "عنصر قابل نمایش پیدا نشد")}</p>;
  const match = other.entries.find((n) => n.key === cur.key);
  const [w, h] = shot.viewport;
  const [pt, pr, pb, pl] = cur.padding,
    [mt, mr, mb, ml] = cur.margin;
  const { x, y, w: bw, h: bh } = cur;
  const kids = nodes.filter((n) => n.parent === cur.key),
    d = side === 0 ? 1 : -1;
  const scale = Math.max(1, w / 720);
  const dx = match ? Math.round((match.x - x) * d * 10) / 10 : 0,
    dy = match ? Math.round((match.y - y) * d * 10) / 10 : 0;
  return (
    <div className="st-split">
      <div className="st-canvas">
        <svg
          className="st-map"
          viewBox={`0 0 ${w} ${h}`}
          role="img"
          aria-label="Layout X-Ray"
        >
          <image href={image(shot.image)} width={w} height={h} />
          <g fill="transparent">
            {nodes.map((n) => (
              <rect
                key={n.key}
                x={n.x}
                y={n.y}
                width={n.w}
                height={n.h}
                onClick={() => pick(n.key)}
              >
                <title>{n.key}</title>
              </rect>
            ))}
          </g>
          <g pointerEvents="none" strokeWidth={1.6 * scale}>
            <path
              fill="#ff994450"
              fillRule="evenodd"
              d={`M${x - ml} ${y - mt}h${bw + ml + mr}v${bh + mt + mb}h${-bw - ml - mr}Z M${x} ${y}h${bw}v${bh}h${-bw}Z`}
            />
            <path
              fill="#00bca154"
              fillRule="evenodd"
              d={`M${x} ${y}h${bw}v${bh}h${-bw}Z M${x + pl} ${y + pt}h${Math.max(0, bw - pl - pr)}v${Math.max(0, bh - pt - pb)}h${-Math.max(0, bw - pl - pr)}Z`}
            />
            <rect
              x={x}
              y={y}
              width={bw}
              height={bh}
              stroke="#00876b"
              fill="#00cb9415"
            />
            {layout(cur) &&
              kids.map((k) => (
                <rect
                  key={k.key}
                  x={k.x}
                  y={k.y}
                  width={k.w}
                  height={k.h}
                  fill="#7968ff18"
                  stroke="#8150ff"
                  strokeDasharray="4 3"
                />
              ))}
            {match && (
              <rect
                x={match.x}
                y={match.y}
                width={match.w}
                height={match.h}
                stroke="#e23778"
                strokeDasharray="7 4"
                fill="none"
              />
            )}
            <g
              transform={`translate(${Math.max(0, Math.min(w - 200 * scale, x))},${Math.max(0, Math.min(h - 24 * scale, y >= 25 * scale ? y - 24 * scale : y))}) scale(${scale})`}
            >
              <rect width={200} height={23} rx={4} fill="#172325" />
              <text x={8} y={16} fill="white" fontSize="11" direction="ltr">
                {cur.styles.display} · {bw}×{bh}
                {match ? " · Δ " + dx + ", " + dy : ""}
              </text>
            </g>
          </g>
        </svg>
      </div>
      <div className="st-info">
        <section>
          {[a, b].map((c, i) => (
            <button
              key={i}
              aria-pressed={side === i}
              onClick={() => switchTo(i)}
            >
              {c.engine}
            </button>
          ))}
        </section>
        <p>
          {t(
            "Select a box in the image or list.",
            "یک کادر روی تصویر یا در فهرست انتخاب کن.",
          )}
        </p>
        <input
          placeholder={t(
            "Filter by selector or layout",
            "جست‌وجوی سلکتور یا نوع چیدمان",
          )}
          value={filter}
          onChange={(e) => search(e.target.value)}
        />
        <div className="st-nodes" dir="ltr">
          {visible.map((n) => (
            <button
              aria-pressed={cur.key === n.key}
              key={n.key}
              onClick={() => pick(n.key)}
            >
              <code>{n.key}</code>
              <b>{n.styles.display}</b>
            </button>
          ))}
        </div>
        <div dir="ltr" className="st-box">
          <b>{cur.key}</b>
          <div>
            Size · {bw} × {bh} px
          </div>
          <div>
            <i style={{ background: "#00bca1" }} />
            Padding · {cur.padding.join(" ")}
          </div>
          <div>
            <i style={{ background: "#ff9944" }} />
            Margin · {cur.margin.join(" ")}
          </div>
          {layout(cur) && (
            <>
              <div>
                <i style={{ background: "#8150ff" }} />
                {cur.styles.display} · {kids.length} items
              </div>
              <div>
                Gap · {cur.styles.rowGap} / {cur.styles.columnGap}
              </div>
              <div>
                {cur.styles.display.includes("grid")
                  ? cur.styles.gridTemplateColumns
                  : cur.styles.flexDirection}
              </div>
            </>
          )}
          <div>
            <i style={{ background: "#e23778" }} />
            {other.engine} · {match ? match.w + " × " + match.h : "—"}
          </div>
          {match && (
            <b>
              Δ X {dx} · Δ Y {dy} px
            </b>
          )}
        </div>
      </div>
    </div>
  );
}
function Ghost({ data, t }: { data: Comparison; t: T }) {
  const [a, b] = data.captures;
  const [blend, set] = useState(true),
    [n, move] = useState(50);
  return (
    <>
      <section dir="ltr" className="st-blend">
        <button aria-pressed={blend} onClick={() => set(true)}>
          {t("Blend", "ترکیب")}
        </button>
        <button aria-pressed={!blend} onClick={() => set(false)}>
          {t("Split", "مرز")}
        </button>
        {a.engine}
        <input
          type="range"
          aria-label="Overlay"
          min={0}
          max={100}
          value={n}
          onChange={(e) => move(+e.target.value)}
        />
        {b.engine}
        <b>{n}%</b>
      </section>
      <div className="st-canvas">
        <div className="st-overlay" dir="ltr">
          <img src={image(a.image)} alt={a.engine} />
          <img
            src={image(b.image)}
            alt={b.engine}
            style={
              blend
                ? { opacity: n / 100 }
                : { clipPath: `inset(0 0 0 ${100 - n}%)` }
            }
          />
          {!blend && <div style={{ left: 100 - n + "%" }} />}
        </div>
      </div>
    </>
  );
}
function Dom({ data, t }: { data: Comparison; t: T }) {
  const [filter, set] = useState("");
  const rows = data.rows.filter((r) =>
    (r.kind + " " + r.key + " " + r.changes.map((c) => c[0]).join(" "))
      .toLowerCase()
      .includes(filter.toLowerCase()),
  );
  return (
    <>
      <section>
        <input
          value={filter}
          placeholder={t(
            "Filter by selector, status or property",
            "فیلتر بر اساس سلکتور، وضعیت یا ویژگی",
          )}
          onChange={(e) => set(e.target.value)}
        />
        <b>
          {rows.length} / {data.rows.length}
        </b>
      </section>
      <p>
        {t(
          "Matched by ID or structural selector. Inspect dynamic content manually.",
          "تطبیق با شناسه یا مسیر ساختاری انجام شده. محتوای پویا رو دستی بررسی کن.",
        )}
      </p>
      {rows.map((r, i) => (
        <details key={r.key} open={i === 0} dir="ltr">
          <summary>
            <b>{r.kind}</b> · {r.key} ({r.changes.length})
          </summary>
          <Deltas changes={r.changes} />
        </details>
      ))}
      {!rows.length && (
        <p>
          {t(
            "No matching differences in this sample.",
            "تفاوتی با این فیلتر در نمونه پیدا نشد.",
          )}
        </p>
      )}
    </>
  );
}
function Timeline({
  t,
  tape,
  call,
  close,
}: {
  t: T;
  tape: Tape;
  call: (s: string) => Promise<void>;
  close: () => void;
}) {
  const { frames, record } = tape;
  const [idx, go] = useState(frames.length - 1),
    [playing, play] = useState(false),
    [src, set] = useState("");
  const i = idx < 0 ? frames.length - 1 : Math.min(idx, frames.length - 1),
    frame = frames[i],
    first = frames.findIndex((f) => f.newIssues.length);
  useEffect(() => {
    let alive = true;
    if (frame)
      api.call<string>("studio-frame", { seq: frame.seq }).then((r) => {
        if (alive) set(r);
      });
    return () => {
      alive = false;
    };
  }, [frame?.seq]);
  useEffect(() => {
    if (!playing) return;
    if (i >= frames.length - 1) {
      play(false);
      return;
    }
    const timer = setTimeout(() => go(i + 1), 680);
    return () => clearTimeout(timer);
  }, [playing, i, frames.length]);
  const jump = (n: number) => {
    play(false);
    go(n);
  };
  return (
    <>
      <p>
        {t(
          "Record the current view, then interact in the workspace. Keeps up to 60 action frames in memory. Inputs are masked. Other private content may be visible.",
          "ضبط رو شروع کن و با نمای انتخابی کار کن. حداکثر ۶۰ فریم در حافظه می‌مونه. فیلدهای ورودی پوشیده می‌شن ولی بقیهٔ اطلاعات خصوصی ممکنه دیده بشن.",
        )}
      </p>
      <section>
        {record === null ? (
          <button
            className="primary"
            onClick={() => void call("start").then(close, () => {})}
          >
            <Play />
            {frames.length
              ? t("Replace recording", "ضبط مجدد")
              : t("Start capture", "شروع ضبط")}
          </button>
        ) : (
          <button
            className="danger"
            aria-label={t("Stop capture", "پایان ضبط")}
            onClick={() => void call("stop")}
          >
            <Square />
            {t("Stop capture", "پایان ضبط")} · {record + 1}
          </button>
        )}
        {frames.length > 0 && (
          <>
            <button onClick={() => void call("clear")}>
              <Trash2 />
              {t("Clear frames", "حذف فریم‌ها")}
            </button>
            <button disabled={first < 0} onClick={() => jump(first)}>
              {t("First new issue", "اولین مشکل تازه")}
            </button>
          </>
        )}
      </section>
      {frame && (
        <>
          <section dir="ltr" className="st-blend">
            <button
              aria-label="Previous frame"
              disabled={i <= 0}
              onClick={() => jump(i - 1)}
            >
              <ChevronLeft />
            </button>
            <button
              disabled={frames.length < 2}
              onClick={() => {
                if (i === frames.length - 1) go(0);
                play(!playing);
              }}
              aria-label="Play frames"
            >
              {playing ? <Pause /> : <Play />}
            </button>
            <button
              aria-label="Next frame"
              disabled={i === frames.length - 1}
              onClick={() => jump(i + 1)}
            >
              <ChevronRight />
            </button>
            <input
              type="range"
              aria-label="Frame"
              min="0"
              max={frames.length - 1}
              value={i}
              onChange={(e) => jump(+e.target.value)}
            />
            <b>
              {i + 1} / {frames.length}
            </b>
          </section>
          <div className="st-split">
            <div className="st-canvas">
              {src && <img src={image(src)} alt={"Frame " + frame.seq} />}
            </div>
            <div>
              <div className="st-nodes">
                {frames.map((f, j) => (
                  <button
                    key={f.seq}
                    aria-pressed={i === j}
                    onClick={() => jump(j)}
                  >
                    {f.seq + 1} · {f.action}
                    <span />
                    {(f.ms / 1000).toFixed(1)}s{" "}
                    {f.newIssues.length > 0 && <b>+{f.newIssues.length}</b>}
                  </button>
                ))}
              </div>
              <p>
                {frame.newIssues.length} {t("new issues", "مشکل تازه")} ·{" "}
                {frame.issues.length} {t("total", "مجموع")}
              </p>
              <Findings items={frame.issues} />
            </div>
          </div>
        </>
      )}
    </>
  );
}
function Metrics({ samples, t }: { samples: Sample[]; t: T }) {
  const keys = [
    "load",
    "ttfb",
    "dom",
    "fps",
    "slow",
    "worst",
    "kb",
    "resources",
    "nodes",
  ] as const;
  const labels = [
    "Load · ms",
    "TTFB · ms",
    "DOM ready · ms",
    "FPS",
    "Frames > 33 ms",
    "Worst frame · ms",
    "Transfer · KiB",
    "Resources",
    "DOM nodes",
  ];
  return (
    <>
      <div className="st-metrics" dir="ltr">
        <div>
          <strong>{t("Median", "میانه")}</strong>
          {engines.map((e) => (
            <b key={e}>{e}</b>
          ))}
        </div>
        {keys.map((k, i) => {
          const values = engines.map((e) => {
            const v = samples
              .filter((s) => s.engine === e && !s.error)
              .map((s) => s[k])
              .filter((n): n is number => n !== null)
              .sort((a, b) => a - b);
            return {
              value: v.length
                ? (v[Math.floor(v.length / 2)] +
                    v[Math.ceil(v.length / 2) - 1]) /
                  2
                : null,
              count: v.length,
            };
          });
          const max = Math.max(1, ...values.map((v) => v.value || 0));
          return (
            <div key={k}>
              <div>{labels[i]}</div>
              {values.map(({ value, count }, j) => (
                <div key={j}>
                  {value === null ? "—" : Number(value.toFixed(2))}{" "}
                  <small>n={count}</small>
                  <div
                    className="st-bar"
                    style={{ width: (100 * (value || 0)) / max + "%" }}
                  />
                </div>
              ))}
            </div>
          );
        })}
      </div>
      <p>
        {t(
          "Headless scroll sample, about 1.1 s. Slow frames are estimated from animation callbacks. Transfer sizes may exclude cross-origin and cached assets. A dash means unavailable.",
          "نمونهٔ اسکرول حدود ۱٫۱ ثانیه‌ست. کندی فریم از زمان اجرای انیمیشن تخمین زده می‌شه. حجم انتقال ممکنه منابع کش‌شده یا خارجی رو پوشش نده. خط تیره یعنی داده در دسترس نیست.",
        )}
      </p>
      {samples.map((s, i) => (
        <details key={i} dir="ltr">
          <summary>
            {s.engine} · #{Math.floor(i / 3) + 1} ·{" "}
            {s.error || s.blocked + " blocked"}
          </summary>
          {!s.error &&
            keys.map((k, j) => (
              <div key={k}>
                {labels[j]} · {s[k] ?? "—"}
              </div>
            ))}
        </details>
      ))}
    </>
  );
}
export function Studio({
  active,
  fa,
  onOpen,
  locked,
  selector,
}: {
  active: Status;
  fa: boolean;
  onOpen: (b: boolean) => void;
  locked: boolean;
  selector: string;
}) {
  const t: T = (en, ir) => (fa ? ir : en);
  const dialog = useRef<HTMLDialogElement>(null),
    body = useRef<HTMLDivElement>(null);
  const [tab, go] = useState(0),
    [busy, wait] = useState(false),
    [error, warn] = useState(""),
    [label, note] = useState("");
  const [engine, choose] = useState(
      active.engine === "firefox" ? "chromium" : "firefox",
    ),
    [sel, point] = useState(
      active.url === "demo" || !active.url ? "main button" : "button",
    ),
    [state, setState] = useState("hover"),
    [mode, change] = useState("long"),
    [runs, repeat] = useState(1),
    [depth, level] = useState(2),
    [limit, bound] = useState(5);
  const [comparison, pair] = useState<Comparison>(),
    [exp, trial] = useState<Experiment>(),
    [samples, report] = useState<Sample[]>(),
    [pages, show] = useState<Exploration>(),
    [tape, setTape] = useState<Tape>({ frames: [], record: null });
  const [name, Icon, en, ir] = tabs[tab];
  const [opened, display] = useState(false);
  const id = active.id,
    second =
      engine === active.engine
        ? engines.find((e) => e !== active.engine)!
        : engine;
  const source = useRef("");
  useEffect(
    () =>
      api.on((kind, v) => {
        if (kind === "studio") note((v as unknown as { label: string }).label);
      }),
    [],
  );
  const call = async (action: string) => {
    try {
      setTape(
        await api.call<Tape>("studio-" + action, {
          id,
          consent: action === "start",
        }),
      );
    } catch (e) {
      warn(String(e).slice(-200));
      if (action === "start") throw e;
    }
  };
  function open() {
    const stamp = [id, active.width, active.height, active.engine].join("/");
    if (source.current !== stamp) {
      pair(undefined);
      trial(undefined);
      report(undefined);
      show(undefined);
      source.current = stamp;
    }
    if (selector !== "html" && selector && selector !== sel) {
      point(selector);
      trial(undefined);
    }
    warn("");
    display(true);
    onOpen(true);
    dialog.current?.showModal();
    void call("tape").catch(() => {});
    if (tape.record !== null) go(5);
  }
  function select(i: number) {
    warn("");
    if (tab !== i) trial(undefined);
    go(i);
    body.current?.scrollTo(0, 0);
  }
  async function run() {
    const tool =
      tab < 3
        ? "compare"
        : tab === 3
          ? "states"
          : tab === 4
            ? "stress"
            : tab === 6
              ? "performance"
              : "explore";
    wait(true);
    warn("");
    note("");
    if (tab < 3) pair(undefined);
    else if (tab < 5) trial(undefined);
    else if (tab === 6) report(undefined);
    else show(undefined);
    try {
      const r = await api.call<
        Comparison & Experiment & { samples: Sample[] } & Exploration
      >("studio-run", {
        id,
        tool,
        engine: second,
        selector: tab === 3 ? sel : "button",
        state,
        mode,
        runs,
        limit,
        depth,
      });
      if (tab < 3) pair(r);
      else if (tab < 5) trial(r);
      else if (tab === 6) report(r.samples);
      else show(r);
    } catch (e) {
      warn(
        String(e)
          .replace(/^Error: Error invoking remote method 'lab': Error: /, "")
          .slice(0, 230),
      );
    } finally {
      wait(false);
    }
  }
  const empty =
    tab < 3 ? !comparison : tab < 5 ? !exp : tab === 6 ? !samples : !pages;
  return (
    <>
      <button
        className="st-launch"
        aria-label={t("Studio", "استودیو")}
        disabled={locked}
        onClick={open}
      >
        {tape.record !== null ? (
          <>
            <i />
            {t("Recording", "ضبط")}
          </>
        ) : (
          <>
            <FlaskConical />
            {t("Studio", "استودیو")}
          </>
        )}
      </button>
      <dialog
        ref={dialog}
        className="studio"
        aria-label="Repro Studio"
        onClose={() => {
          display(false);
          onOpen(false);
        }}
        onCancel={(e) => {
          if (busy) {
            e.preventDefault();
            void api.call("studio-cancel");
          }
        }}
      >
        <div className="st-top">
          <FlaskConical />
          <strong>Repro Studio</strong>
          <span />
          <small dir="ltr">
            {active.engine} · {active.width} × {active.height} · {active.locale}
          </small>
          <button
            aria-label="Close Studio"
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
        </div>
        <div className="st-main">
          <div className="st-rail">
            {tabs.map(([name, Sym], i) => (
              <div key={i}>
                {(i === 0 || i === 3 || i === 6 || i === 8) && (
                  <small>
                    {
                      [
                        t("Compare", "مقایسه"),
                        "",
                        "",
                        t("Interact", "تعامل"),
                        "",
                        "",
                        t("Measure", "اندازه‌گیری"),
                        "",
                        t("Debug", "عیب‌یابی"),
                      ][i]
                    }
                  </small>
                )}
                <button
                  aria-pressed={tab === i}
                  disabled={busy}
                  onClick={() => select(i)}
                >
                  <Sym />
                  {name}
                  {i === 5 && tape.record !== null && <i />}
                </button>
              </div>
            ))}
          </div>
          {opened && (
            <div className="st-body" ref={body}>
              <div className="st-pane" key={tab}>
                <h2>
                  <Icon />
                  {name}
                </h2>
                <p>{t(en, ir)}</p>
                {tab >= 8 ? (
                  <Experiments
                    t={t}
                    active={active}
                    tab={tab}
                    selector={selector}
                    busy={busy}
                    wait={wait}
                  />
                ) : (
                  <>
                    {tab !== 5 && (
                      <section className="st-controls">
                        {tab < 3 && (
                          <>
                            <b>{active.engine}</b>
                            <ArrowRight />
                            <select
                              aria-label="Compare engine"
                              disabled={busy}
                              value={second}
                              onChange={(e) => {
                                choose(e.target.value);
                                pair(undefined);
                              }}
                            >
                              {engines
                                .filter((e) => e !== active.engine)
                                .map((e) => (
                                  <option key={e}>{e}</option>
                                ))}
                            </select>
                          </>
                        )}
                        {tab === 3 && (
                          <>
                            <input
                              dir="ltr"
                              aria-label="State selector"
                              placeholder="CSS selector"
                              disabled={busy}
                              value={sel}
                              onChange={(e) => {
                                point(e.target.value);
                                trial(undefined);
                              }}
                            />
                            <select
                              aria-label="State"
                              disabled={busy}
                              value={state}
                              onChange={(e) => {
                                setState(e.target.value);
                                trial(undefined);
                              }}
                            >
                              {["hover", "focus", "active", "disabled"].map(
                                (k) => (
                                  <option key={k}>{k}</option>
                                ),
                              )}
                            </select>
                          </>
                        )}
                        {tab === 4 && (
                          <select
                            aria-label="Stress scenario"
                            disabled={busy}
                            value={mode}
                            onChange={(e) => {
                              change(e.target.value);
                              trial(undefined);
                            }}
                          >
                            {[
                              "long",
                              "empty",
                              "broken",
                              "serif",
                              "mono",
                              "large",
                              "translated",
                              "rtl",
                            ].map((v, i) => (
                              <option key={v} value={v}>
                                {
                                  (fa
                                    ? [
                                        "متن طولانی",
                                        "متن خالی",
                                        "تصاویر خراب",
                                        "فونت سریف",
                                        "فونت تک‌عرض",
                                        "متن بزرگ",
                                        "ترجمهٔ فارسی",
                                        "راست به چپ",
                                      ]
                                    : [
                                        "Long text",
                                        "Empty text",
                                        "Broken images",
                                        "Serif font",
                                        "Monospace",
                                        "Large text",
                                        "Persian translation",
                                        "RTL",
                                      ])[i]
                                }
                              </option>
                            ))}
                          </select>
                        )}
                        {tab === 6 && (
                          <select
                            aria-label="Runs"
                            disabled={busy}
                            value={runs}
                            onChange={(e) => {
                              repeat(+e.target.value);
                              report(undefined);
                            }}
                          >
                            {[1, 3].map((n) => (
                              <option key={n} value={n}>
                                {n} × {t("per browser", "هر مرورگر")}
                              </option>
                            ))}
                          </select>
                        )}
                        {tab === 7 && (
                          <>
                            {[true, false].map((l) => (
                              <label key={String(l)}>
                                {l
                                  ? t("Page limit", "سقف صفحه")
                                  : t("Depth", "عمق")}
                                <select
                                  disabled={busy}
                                  value={l ? limit : depth}
                                  onChange={(e) => {
                                    (l ? bound : level)(+e.target.value);
                                    show(undefined);
                                  }}
                                >
                                  {(l ? [1, 3, 5, 10, 20] : [0, 1, 2, 3]).map(
                                    (n) => (
                                      <option key={n}>{n}</option>
                                    ),
                                  )}
                                </select>
                              </label>
                            ))}
                          </>
                        )}
                        <span />
                        {busy ? (
                          <button onClick={() => api.call("studio-cancel")}>
                            <Square />
                            {t("Cancel", "توقف")}
                          </button>
                        ) : (
                          <button
                            className="primary"
                            onClick={run}
                            disabled={tab === 3 && !sel.trim()}
                          >
                            {empty ? <Play /> : <RefreshCw />}
                            {empty
                              ? tab < 3
                                ? t("Compare browsers", "مقایسهٔ مرورگرها")
                                : tab === 7
                                  ? t("Explore pages", "بررسی صفحات")
                                  : t("Run check", "شروع بررسی")
                              : t("Run again", "اجرای دوباره")}
                          </button>
                        )}
                      </section>
                    )}
                    {error && <p role="alert">{error}</p>}
                    {busy ? (
                      <div className="st-blank" role="status">
                        <div className="spinner" />
                        {t("Checking", "در حال بررسی")} · {label}
                      </div>
                    ) : tab === 5 ? (
                      <Timeline
                        key={tape.frames.length + "-" + tape.frames.at(-1)?.seq}
                        t={t}
                        tape={tape}
                        call={call}
                        close={() => dialog.current?.close()}
                      />
                    ) : empty ? (
                      <div className="st-blank">
                        <Icon />
                        <b>{active.name}</b>
                        <div>
                          {tab === 7
                            ? t(
                                "Only scan authorized sites. Same-origin links only. No forms, redirects or query links. GET requests can still change server state.",
                                "فقط سایت مجاز رو بررسی کن. لینک‌های هم‌مبدأ بدون فرم، ریدایرکت و پارامتر بررسی می‌شن. درخواست GET هم ممکنه وضعیت سرور رو تغییر بده.",
                              )
                            : t(
                                "Fresh local sessions use the entry URL, viewport, theme and locale. Your live tabs stay open.",
                                "نشست موقت محلی با آدرس ورودی، ابعاد، تم و زبان همین نما اجرا می‌شه. تب‌های فعلیت باز می‌مونن.",
                              )}
                        </div>
                      </div>
                    ) : (
                      <div className="st-result">
                        {tab < 3 && comparison && (
                          <>
                            {comparison.captures.some(
                              (c) => c.partial || c.blocked > 0,
                            ) && (
                              <p>
                                {t(
                                  "Limited coverage. Some requests were blocked or the 700 element limit was reached.",
                                  "پوشش محدود است. بعضی درخواست‌ها مسدود شدن یا صفحه به سقف ۷۰۰ عنصر رسیده.",
                                )}
                              </p>
                            )}
                            {tab === 0 ? (
                              <XRay data={comparison} t={t} />
                            ) : tab === 1 ? (
                              <Ghost data={comparison} t={t} />
                            ) : (
                              <Dom data={comparison} t={t} />
                            )}
                          </>
                        )}
                        {(tab === 3 || tab === 4) && exp && (
                          <>
                            <div className="st-pair">
                              {[exp.before, exp.after].map((v, i) => (
                                <div key={i}>
                                  <b>
                                    {i ? t("After", "بعد") : t("Before", "قبل")}
                                  </b>
                                  <div className="st-canvas">
                                    <img
                                      src={image(v)}
                                      alt={i ? "After" : "Before"}
                                    />
                                  </div>
                                </div>
                              ))}
                            </div>
                            {exp.blocked > 0 && (
                              <p>
                                {exp.blocked}{" "}
                                {t("blocked requests", "درخواست مسدود")}
                              </p>
                            )}
                            {exp.changes && (
                              <>
                                <p>
                                  {exp.applies
                                    ? t("State matched", "حالت فعال شد")
                                    : t(
                                        "State did not match",
                                        "حالت فعال نشد",
                                      )}{" "}
                                  · {exp.changes.length}{" "}
                                  {t("measured style changes", "تغییر استایل")}
                                </p>
                                <Deltas changes={exp.changes} />
                              </>
                            )}
                            {exp.issues && (
                              <>
                                <p>
                                  {t("Findings", "موارد شناسایی‌شده")} ·{" "}
                                  {exp.prior?.length} → {exp.issues.length}
                                </p>
                                <Findings items={exp.issues} />
                              </>
                            )}
                          </>
                        )}
                        {tab === 6 && samples && (
                          <Metrics samples={samples} t={t} />
                        )}
                        {tab === 7 && pages && (
                          <>
                            <p>
                              {pages.pages.length}{" "}
                              {t("pages checked", "صفحه بررسی شد")}{" "}
                              {pages.limited &&
                                t("· Page limit reached", "· سقف صفحه")}
                            </p>
                            {pages.pages.map((p, i) => (
                              <details key={i} open={i === 0} dir="ltr">
                                <summary>
                                  {p.route} ·{" "}
                                  {p.error
                                    ? t("Incomplete", "ناقص")
                                    : p.issues.length +
                                      " " +
                                      t("findings", "مورد") +
                                      " · " +
                                      p.blocked +
                                      " " +
                                      t("blocked", "مسدود")}{" "}
                                  · {t("depth", "عمق")} {p.depth}
                                </summary>
                                <Findings items={p.issues} />
                              </details>
                            ))}
                          </>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}
        </div>
      </dialog>
    </>
  );
}
