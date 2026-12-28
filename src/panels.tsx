import React, { useState } from "react";
import {
  api,
  notify,
  type Status,
  type Step,
  type Rule,
  type Comparison,
} from "./types";
import { ArrowUp, ArrowDown, Trash2, Play, Square, Circle } from "lucide-react";
type Target = { id: number; views: Status[]; refresh: (s: Status[]) => void };
export function Tools({ id, refresh }: Target) {
  const [mode, pick] = useState("delay"),
    [filter, search] = useState(""),
    [delay, ms] = useState(1800),
    [all, target] = useState(false);
  return (
    <>
      <section>
        <b>Simulate</b>
        <button aria-pressed={all} onClick={() => target(!all)}>
          All views
        </button>
        <select
          aria-label="Failure scenario"
          value={mode}
          onChange={(e) => pick(e.target.value)}
        >
          {[
            "delay",
            "offline",
            "401",
            "403",
            "404",
            "429",
            "500",
            "empty",
            "random",
            "images",
            "fonts",
            "storage",
          ].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
        <input
          placeholder="URL path contains"
          value={filter}
          onChange={(e) => search(e.target.value)}
        />
        {mode === "delay" && (
          <input
            type="number"
            title="Delay in ms"
            value={delay}
            onChange={(e) => ms(+e.target.value)}
          />
        )}
        <button
          className="primary"
          onClick={async () =>
            refresh(await api.call("chaos", { id, all, mode, delay, filter }))
          }
        >
          Apply
        </button>
        <button
          onClick={async () =>
            refresh(await api.call("chaos", { id, all, mode: "normal" }))
          }
        >
          Reset & reload
        </button>
      </section>
      <p>
        Request rules affect subsequent loads. Numeric codes, empty JSON and
        random failures apply to fetch/XHR only. Storage simulation affects the
        current document.
      </p>
      <section>
        <b>Stress page</b>
        {[
          "long",
          "translated",
          "empty",
          "blocks",
          "rtl",
          "large",
          "images",
          "square",
          "motion",
          "reset",
        ].map((mode) => (
          <button
            key={mode}
            onClick={async () =>
              refresh(await api.call("stress", { id, all, mode }))
            }
          >
            {mode}
          </button>
        ))}
      </section>
    </>
  );
}
export function Recorder({
  id,
  steps,
  set,
  record,
  toggle,
  mirror,
}: {
  id: number;
  steps: Step[];
  set: (v: Step[]) => void;
  record: boolean;
  toggle: (b: boolean) => void;
  mirror: boolean;
}) {
  const [item, edit] = useState<Step>({
      type: "assert",
      selector: "",
      value: "",
    }),
    [out, show] = useState<
      { id: number; ok: boolean; failed: number; image?: string }[]
    >([]);
  async function update(s: Step[]) {
    set(await api.call("steps", { steps: s }));
  }
  function move(i: number, j: number) {
    const s = steps.slice();
    s.splice(j, 0, ...s.splice(i, 1));
    void update(s);
  }
  return (
    <>
      <section>
        <button
          className={record ? "danger" : "primary"}
          onClick={async () => {
            set(await api.call("record", { on: !record }));
            toggle(!record);
          }}
        >
          {record ? <Square /> : <Circle />}
          {record ? "Pause" : "Record"}
        </button>
        <button
          disabled={!steps.length}
          onClick={async () => {
            toggle(false);
            show(await api.call("replay", { id, all: mirror }));
          }}
        >
          <Play /> Replay {mirror ? "all" : "selected"}
        </button>
        <button onClick={() => api.call("export", { format: "test" })}>
          Export Playwright
        </button>
        <button onClick={() => update([])}>Clear</button>
      </section>
      <p>
        Recording captures supported clicks and scrolls. Add test input
        manually. Direct typing stays local. Form actions are excluded. Exported
        input values are blank.
      </p>
      <section>
        <select
          value={item.type}
          onChange={(e) => edit({ ...item, type: e.target.value })}
        >
          {[
            "assert",
            "click",
            "double",
            "hover",
            "input",
            "select",
            "key",
            "wait",
            "back",
            "forward",
            "reload",
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <input
          placeholder="CSS selector"
          value={item.selector || ""}
          onChange={(e) => edit({ ...item, selector: e.target.value })}
        />
        <input
          placeholder="Test value or ms"
          value={item.value || ""}
          onChange={(e) =>
            edit({
              ...item,
              value: e.target.value,
              amount: Number(e.target.value) || 0,
            })
          }
        />
        <button onClick={() => update([...steps, item])}>Add step</button>
        <button
          onClick={async () =>
            set(await api.call("action", { id, step: item, mirror }))
          }
        >
          Try now
        </button>
      </section>
      {out.map((r) => (
        <details key={r.id}>
          <summary>
            View {r.id + 1} · {r.ok ? "Passed" : "Failed at " + r.failed}
          </summary>
          {r.image && (
            <img width="220" src={"data:image/jpeg;base64," + r.image} />
          )}
        </details>
      ))}
      {steps.map((s, i) => (
        <section className="line" key={i}>
          <code>
            {i + 1} · {s.type}
          </code>
          <span>{s.label || s.selector}</span>
          <button
            onClick={() => {
              edit(s);
              void update(steps.filter((_, n) => n !== i));
            }}
          >
            Edit as new
          </button>
          <button title="Move up" disabled={!i} onClick={() => move(i, i - 1)}>
            <ArrowUp />
          </button>
          <button
            title="Move down"
            disabled={i === steps.length - 1}
            onClick={() => move(i, i + 1)}
          >
            <ArrowDown />
          </button>
          <button
            title="Remove step"
            onClick={() => update(steps.filter((_, n) => n !== i))}
          >
            <Trash2 />
          </button>
        </section>
      ))}
    </>
  );
}
export function Compare({ id, views }: Target) {
  const [other, choose] = useState(-1),
    [threshold, sensitivity] = useState(0.1),
    [mask, hide] = useState(""),
    [data, show] = useState<Comparison>(),
    [mode, style] = useState("Difference"),
    [pct, pos] = useState(50);
  const src = (x: string) => "data:image/png;base64," + x;
  return (
    <>
      <section>
        <button
          onClick={async () => notify(await api.call("baseline", { id, mask }))}
        >
          Save baseline
        </button>
        <select value={other} onChange={(e) => choose(+e.target.value)}>
          <option value="-1">Stored baseline</option>
          {views.map(
            (v) =>
              v.id !== id && (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ),
          )}
        </select>
        <input
          placeholder="Mask CSS selectors"
          value={mask}
          onChange={(e) => hide(e.target.value)}
        />
        <label>
          Tolerance
          <input
            type="range"
            min="0"
            max="1"
            step=".01"
            value={threshold}
            onChange={(e) => sensitivity(+e.target.value)}
          />
        </label>
        <button
          className="primary"
          onClick={async () =>
            show(await api.call("compare", { id, other, threshold, mask }))
          }
        >
          Compare
        </button>
      </section>
      {data ? (
        <>
          <section>
            <b>{data.percent}% pixels changed</b>
            {["Difference", "Side by side", "Overlay", "Slider"].map((x) => (
              <button
                key={x}
                aria-pressed={mode === x}
                onClick={() => style(x)}
              >
                {x}
              </button>
            ))}
            <input
              type="range"
              value={pct}
              onChange={(e) => pos(+e.target.value)}
            />
          </section>
          <div className={"diff " + (mode === "Side by side" ? "pair" : "")}>
            <img src={src(mode === "Difference" ? data.image : data.before)} />
            {mode !== "Difference" && (
              <img
                src={src(data.after)}
                style={{
                  opacity: mode === "Overlay" ? pct / 100 : 1,
                  clipPath:
                    mode === "Slider"
                      ? "inset(0 " + (100 - pct) + "% 0 0)"
                      : undefined,
                }}
              />
            )}
          </div>
        </>
      ) : (
        <p>
          Baseline images stay on this device. Mask dynamic or private content
          before saving. Differences need human review.
        </p>
      )}
    </>
  );
}
export function Rules({
  rules,
  save,
}: {
  rules: Rule[];
  save: (r: Rule[]) => void;
}) {
  const [r, set] = useState({ title: "", selector: "", expect: "visible" });
  return (
    <>
      <p>
        Add a declarative check to the current workspace. Import or export as
        part of a recipe. No arbitrary scripts run.
      </p>
      <section>
        <input
          placeholder="Check name"
          value={r.title}
          onChange={(e) => set({ ...r, title: e.target.value })}
        />
        <input
          placeholder="CSS selector"
          value={r.selector}
          onChange={(e) => set({ ...r, selector: e.target.value })}
        />
        <select
          value={r.expect}
          onChange={(e) => set({ ...r, expect: e.target.value })}
        >
          <option>visible</option>
          <option>absent</option>
          <option>present</option>
        </select>
        <button
          disabled={!r.title || !r.selector}
          onClick={() => save([...rules, r])}
        >
          Add check
        </button>
      </section>
      {rules.map((x, i) => (
        <section key={i}>
          {x.title} · {x.selector} · {x.expect}
          <button onClick={() => save(rules.filter((_, j) => i !== j))}>
            Remove
          </button>
        </section>
      ))}
    </>
  );
}
export function Connections({
  cloud,
}: {
  cloud?: (user: string, key: string) => void;
}) {
  const [provider, choose] = useState(cloud ? "BrowserStack" : "GitHub"),
    [title, name] = useState(""),
    [body, write] = useState(""),
    [user, login] = useState(""),
    [token, key] = useState(""),
    [project, projectId] = useState(""),
    [ok, check] = useState(false),
    [result, save] = useState(""),
    [mobile, device] = useState<{ image: string; issues: unknown[] }>();
  const android = provider === "Android";
  return (
    <>
      <h2>{cloud ? "Cloud browser" : "Connections"}</h2>
      <p>
        Credentials stay in memory while this panel is open. Remote tests share
        the target URL with BrowserStack and may consume your account quota.
        Tickets send only the title and text you enter.
      </p>
      <div className="fields">
        <label>
          Provider
          <select
            value={provider}
            onChange={(e) => {
              choose(e.target.value);
              key("");
              check(false);
              save("");
            }}
          >
            {(cloud
              ? ["BrowserStack"]
              : ["GitHub", "GitLab", "Jira", "Linear", "Android"]
            ).map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        {!cloud && (
          <label>
            {android
              ? "Android device model"
              : provider === "Jira"
                ? "site/PROJECT"
                : provider === "Linear"
                  ? "Team UUID"
                  : "owner/repository"}
            <input
              value={project}
              onChange={(e) => projectId(e.target.value)}
            />
          </label>
        )}
        <label>
          Username or Jira email
          <input value={user} onChange={(e) => login(e.target.value)} />
        </label>
        <label>
          API key or token
          <input
            type="password"
            autoComplete="off"
            value={token}
            onChange={(e) => key(e.target.value)}
          />
        </label>
      </div>
      {!cloud && !android && (
        <>
          <input
            placeholder="Issue title"
            value={title}
            onChange={(e) => name(e.target.value)}
          />
          <textarea
            placeholder="Reviewed description · omit private information"
            value={body}
            onChange={(e) => write(e.target.value)}
          />
        </>
      )}
      <section>
        <input
          type="checkbox"
          checked={ok}
          onChange={(e) => check(e.target.checked)}
        />
        I authorize sending these details to the selected service.
      </section>
      <button
        className="primary"
        disabled={!ok || !token}
        onClick={async () => {
          check(false);
          if (cloud) cloud(user, token);
          else if (android)
            device(
              await api.call("android", { user, key: token, model: project }),
            );
          else
            save(
              await api.call("issue", {
                provider,
                user,
                token,
                title,
                body,
                project,
              }),
            );
          key("");
        }}
      >
        {cloud || android ? "Start remote test" : "Create issue"}
      </button>
      <p>{result}</p>
      {mobile && (
        <>
          <p>{mobile.issues.length} findings</p>
          <img width={300} src={"data:image/png;base64," + mobile.image} />
        </>
      )}
    </>
  );
}
