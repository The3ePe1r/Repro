export type View = {
  name: string;
  engine: string;
  width: number;
  height: number;
  url: string;
  theme: string;
  locale: string;
  timezone: string;
  touch: boolean;
  reduced: boolean;
  dpr: number;
  js: boolean;
  cpu: number;
  ua: string;
  geo: string;
  permissions: string[];
  network: string;
  fresh: boolean;
  changes?: string[];
  simulation?: { mode: string; filter?: string; delay?: number };
};
export type Rule = { title: string; selector: string; expect: string };
export type Step = {
  type: string;
  selector?: string;
  amount?: number;
  value?: string;
  label?: string;
};
export type Config = {
  views: View[];
  url: string;
  steps: Step[];
  version: number;
  rules: Rule[];
  ignored: string[];
};
export type Issue = {
  id: number;
  kind: string;
  detail: string;
  selector: string;
  confidence: string;
  severity: string;
  width: number;
};
export type Status = View & {
  id: number;
  ready: boolean;
  issues: Issue[];
  version?: string;
  chaos: string;
};
export type Log = {
  id: number;
  kind: string;
  ms: number;
  detail: string;
  duration?: number;
  request?: Record<string, string>;
  response?: Record<string, string>;
  status?: number;
};
export type History = {
  id: number;
  origin: string;
  created: string;
  n: number;
};
export type Initial = {
  saved: { name: string }[];
  history: History[];
  defaults: Config;
  external?: string;
};
export type Update = Log & { issues: Issue[]; width: number; failed: boolean };
export type Scan = {
  rows: { start: number; end: number; issue: Issue }[];
  count: number;
  stopped: boolean;
};
export type Report = {
  views: Status[];
  events: Log[];
  time: string;
  origin: string;
};
export type Comparison = {
  before: string;
  after: string;
  image: string;
  percent: string;
  changed: number;
};
declare global {
  interface Window {
    repro: {
      call: <T = void>(action: string, data?: unknown) => Promise<T>;
      on: (cb: (kind: string, data: Update | string) => void) => () => void;
    };
  }
}
export const api = window.repro;
export function notify(message: string) {
  window.dispatchEvent(new CustomEvent("message-repro", { detail: message }));
}
export function local(key: string, initial: string) {
  return localStorage.getItem("repro-" + key) || initial;
}
export const presets = [
  "Phone",
  "Tablet",
  "Desktop",
  "Small screen",
  "Persian",
  "Slow network",
  "Dark mode",
  "Reduced motion",
  "Low CPU",
  "Offline after load",
  "Touch landscape",
  "Random",
];
export function preset(base: View[], name: string): View {
  const mobile = base[0],
    desk = base[2],
    random = (a: number[]) => a[Math.floor(Math.random() * a.length)];
  return {
    ...([
      mobile,
      base[1],
      desk,
      { ...mobile, width: 320, height: 680 },
      { ...mobile, locale: "fa-IR", timezone: "Asia/Tehran" },
      { ...mobile, network: "3g" },
      { ...desk, theme: "dark" },
      { ...desk, reduced: true },
      { ...mobile, cpu: 6 },
      { ...mobile, network: "offline" },
      { ...mobile, width: 844, height: 390 },
      {
        ...base[random([0, 1, 2])],
        width: random([320, 375, 430, 810, 1240]),
        theme: Math.random() > 0.5 ? "light" : "dark",
        locale: Math.random() > 0.5 ? "en-US" : "fa-IR",
      },
    ][presets.indexOf(name)] || desk),
    name,
  };
}
