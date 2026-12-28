import React, { useEffect, useRef, useState } from "react";
import {
  Smartphone,
  Tablet,
  Monitor,
  Camera,
  Maximize2,
  Minimize2,
  GripVertical,
  Plus,
  Trash2,
  Copy,
  RefreshCw,
  Pause,
  Play,
} from "lucide-react";
import {
  api,
  preset,
  presets,
  type View,
  type Config,
  type Status,
  type Step,
} from "./types";
export function Settings({
  cfg,
  base,
  save,
}: {
  cfg: Config;
  base: View[];
  save: (v: View[]) => void;
}) {
  const [views, set] = useState(cfg.views),
    [id, focus] = useState(0),
    v = views[id];
  const [custom, templates] = useState<View[]>(() =>
    JSON.parse(localStorage.getItem("templates") || "[]"),
  );
  function keep(arr: View[]) {
    templates(arr);
    localStorage.setItem("templates", JSON.stringify(arr));
  }
  function patch(a: Partial<View>) {
    set(views.map((v, i) => (i === id ? { ...v, ...a } : v)));
  }
  function add(o: View) {
    set([...views, o]);
    focus(views.length);
  }
  function text(key: keyof View, title: string, type = "text") {
    return (
      <label>
        {title}
        <input
          type={type}
          value={String(v[key])}
          onChange={(e) =>
            patch({
              [key]:
                type === "number" ? Number(e.target.value) : e.target.value,
            })
          }
        />
      </label>
    );
  }
  return (
    <>
      <h2>Environments</h2>
      <section>
        {views.map((x, i) => (
          <button key={i} aria-pressed={i === id} onClick={() => focus(i)}>
            {i + 1} · {x.name}
          </button>
        ))}
      </section>
      <div className="fields">
        <label>
          Apply preset
          <select
            value=""
            onChange={(e) =>
              patch({ ...preset(base, e.target.value), simulation: undefined })
            }
          >
            <option value="" disabled>
              Choose preset
            </option>
            {presets.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        {text("name", "Name")}
        <label>
          Engine
          <select
            value={v.engine}
            onChange={(e) => patch({ engine: e.target.value })}
          >
            {["chromium", "firefox", "webkit"].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        {text("width", "Width · CSS px", "number")}
        {text("height", "Height · CSS px", "number")}
        {text("dpr", "Pixel ratio · 1–3", "number")}
        {text("url", "Optional comparison URL")}
        {text("locale", "Language")}
        {text("timezone", "Time zone")}
        <label>
          Connectivity
          <select
            value={v.network}
            onChange={(e) => patch({ network: e.target.value })}
          >
            {["normal", "slow", "offline", "3g"].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        {text("cpu", "CPU slowdown · Chromium only", "number")}
        {text("geo", "Latitude,longitude")}
        {text("ua", "Custom user agent")}
      </div>
      <section>
        {(["touch", "reduced", "js"] as const).map((key, i) => (
          <button
            key={key}
            aria-pressed={v[key]}
            onClick={() => patch({ [key]: !v[key] })}
          >
            {["Touch input", "Reduced motion", "JavaScript"][i]}
          </button>
        ))}
        <button
          aria-pressed={v.theme === "dark"}
          onClick={() =>
            patch({ theme: v.theme === "dark" ? "light" : "dark" })
          }
        >
          Dark theme
        </button>
      </section>
      {v.changes?.length ||
      (v.simulation?.mode && v.simulation.mode !== "normal") ? (
        <section>
          <small>
            Restored simulation · {v.simulation?.mode} {v.changes?.join(", ")}
          </small>
          <button onClick={() => patch({ changes: [], simulation: undefined })}>
            Remove simulation
          </button>
        </section>
      ) : null}
      <p>Allow for this origin only</p>
      <section>
        {[
          "geolocation",
          "notifications",
          "camera",
          "microphone",
          "clipboard-read",
          "clipboard-write",
        ].map((n) => (
          <button
            key={n}
            aria-pressed={v.permissions.includes(n)}
            onClick={() =>
              patch({
                permissions: v.permissions.includes(n)
                  ? v.permissions.filter((p) => p !== n)
                  : [...v.permissions, n],
              })
            }
          >
            {n}
          </button>
        ))}
      </section>
      <section>
        <button
          onClick={() =>
            keep([
              ...custom.filter((t) => t.name !== v.name),
              {
                ...v,
                url: "",
                permissions: [],
                geo: "",
                changes: [],
                simulation: undefined,
              },
            ])
          }
        >
          Save preset · {v.name}
        </button>
        <button onClick={() => patch({ height: v.width, width: v.height })}>
          Rotate
        </button>
        {custom.map((x) => (
          <section key={x.name}>
            <button onClick={() => patch({ ...x, simulation: undefined })}>
              {x.name}
            </button>
            <button
              title={"Delete " + x.name}
              onClick={() => keep(custom.filter((t) => t.name !== x.name))}
            >
              <Trash2 />
            </button>
          </section>
        ))}
      </section>
      <p>
        Touch emulates input, not hardware. 3G is Chromium only. Offline applies
        after load. Sessions reset on launch. Alternate URLs must also be
        authorized.
      </p>
      <section>
        <button disabled={views.length === 8} onClick={() => add(base[0])}>
          <Plus /> Add
        </button>
        <button
          disabled={views.length === 8}
          onClick={() => add({ ...v, name: v.name + " copy" })}
        >
          <Copy /> Clone
        </button>
        <button
          disabled={views.length === 1}
          onClick={() => {
            set(views.filter((_, i) => id !== i));
            focus(0);
          }}
        >
          <Trash2 /> Remove
        </button>
        <span />
        <button className="primary" onClick={() => save(views)}>
          Apply setup
        </button>
      </section>
    </>
  );
}
type Props = {
  s: Status;
  active: boolean;
  focus: boolean;
  select: () => void;
  toggle: () => void;
  mirror: boolean;
  steps: (a: Step[]) => void;
  resize: (w: number, h: number) => void;
  swap: (id: number) => void;
  busy: boolean;
};
export function Preview({
  s,
  active,
  focus,
  select,
  toggle,
  mirror,
  steps,
  resize,
  swap,
  busy,
}: Props) {
  const { id } = s,
    [frame, image] = useState(""),
    [paused, pause] = useState(false),
    [error, fail] = useState(false),
    [fit, zoom] = useState(true);
  const node = useRef<HTMLImageElement>(null);
  const wake = useRef<() => void>(() => {});
  const inFlight = useRef<Promise<string> | null>(null);
  useEffect(() => {
    if (paused || !s.ready || busy) return;
    let live = true,
      timer = 0,
      pending = false,
      hotUntil = 0;
    async function poll() {
      if (!live || pending || document.hidden) return;
      pending = true;
      const start = performance.now();
      // A change of focus can restart this effect during a capture.
      // Share that frame instead of starting a second capture.
      const request = (inFlight.current ??= api.call<string>("frame", { id }));
      let retry = false;
      try {
        const data = await request;
        if (live) {
          image(data);
          fail(false);
        }
      } catch {
        retry = true;
        if (live) fail(true);
      } finally {
        if (inFlight.current === request) inFlight.current = null;
        pending = false;
      }
      if (!live || document.hidden) return;
      const now = performance.now();
      const delay = retry ? 750 : now < hotUntil ? 40 : active ? 180 : 560;
      timer = window.setTimeout(poll, Math.max(8, delay - (now - start)));
    }
    function refresh() {
      window.clearTimeout(timer);
      hotUntil = performance.now() + 420;
      void poll();
    }
    wake.current = refresh;
    document.addEventListener("visibilitychange", refresh);
    void poll();
    return () => {
      live = false;
      wake.current = () => {};
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [id, paused, active, s.ready, busy]);

  const wheel = useRef({ delta: 0, scheduled: 0, running: false });
  useEffect(() => {
    const state = wheel.current;
    return () => {
      cancelAnimationFrame(state.scheduled);
      state.scheduled = state.delta = 0;
    };
  }, [busy, paused, fit, mirror]);
  function scrollPreview(delta: number) {
    const state = wheel.current;
    state.delta += delta;
    if (state.running || state.scheduled) return;
    state.scheduled = requestAnimationFrame(async () => {
      state.scheduled = 0;
      const dy = state.delta;
      state.delta = 0;
      if (!dy) return;
      state.running = true;
      try {
        const recorded = await api.call<Step[]>("wheel", { id, dy, mirror });
        if (node.current) {
          steps(recorded);
          wake.current();
        }
      } finally {
        state.running = false;
        if (state.delta) scrollPreview(0);
      }
    });
  }
  const Icon = s.width < 600 ? Smartphone : s.width < 1000 ? Tablet : Monitor;
  return (
    <article
      hidden={focus && !active}
      className={active ? "active" : ""}
      onPointerDown={select}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        e.preventDefault();
        const n = e.dataTransfer.getData("view");
        if (n) swap(Number(n));
      }}
    >
      <section
        className="viewtop"
        draggable
        onDragStart={(e) => e.dataTransfer.setData("view", String(id))}
      >
        <GripVertical />
        <Icon />
        <b>{s.name}</b>
        <span />
        <button title="Pause preview" onClick={() => pause(!paused)}>
          {paused ? <Play /> : <Pause />}
        </button>
        <button
          title="Reload view"
          onClick={() => api.call("action", { id, step: { type: "reload" } })}
        >
          <RefreshCw />
        </button>
        <button title="Save PNG" onClick={() => api.call("shot", { id })}>
          <Camera />
        </button>
        <button title="Focus view" onClick={toggle}>
          {focus ? <Minimize2 /> : <Maximize2 />}
        </button>
      </section>
      <div className={"screen " + (fit ? "" : "actual")}>
        {!s.ready || error ? (
          <p>View unavailable · see Timeline</p>
        ) : !frame ? (
          <div className="placeholder" role="status">
            Rendering…
          </div>
        ) : (
          <img
            ref={node}
            aria-label={s.name + " preview"}
            alt={s.name}
            tabIndex={0}
            draggable={false}
            src={"data:image/jpeg;base64," + frame}
            onKeyDown={(e) => {
              if (
                paused ||
                busy ||
                e.ctrlKey ||
                e.metaKey ||
                e.altKey ||
                e.key === "Tab"
              )
                return;
              e.preventDefault();
              void api
                .call("type", { id, key: e.key })
                .then(() => wake.current());
            }}
            onClick={async (e) => {
              if (paused || busy) return;
              const r = e.currentTarget.getBoundingClientRect();
              const value = await api.call<Step[]>("click", {
                id,
                x: ((e.clientX - r.left) * s.width) / r.width,
                y: ((e.clientY - r.top) * s.height) / r.height,
                mirror,
              });
              steps(value);
              wake.current();
            }}
            onWheel={(e) => {
              if (!paused && !busy && fit) scrollPreview(e.deltaY);
            }}
          />
        )}
      </div>
      <section className="viewbottom">
        <i className={s.ready ? "ok" : ""} />
        {s.engine}
        <span />
        <input
          title="Width"
          type="number"
          key={s.width}
          defaultValue={s.width}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
          }}
          onBlur={(e) => {
            resize(+e.target.value, s.height);
            e.target.value = String(s.width);
          }}
        />
        ×{s.height}
        <button onClick={() => zoom(!fit)}>{fit ? "Fit" : "1:1"}</button>
        {s.chaos !== "normal" && <small>{s.chaos}</small>}
      </section>
    </article>
  );
}
