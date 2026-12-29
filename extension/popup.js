function snapshot() {
  const max = Math.max(0, document.documentElement.scrollHeight - innerHeight);
  return {
    version: 1,
    url: location.origin + location.pathname,
    engine: navigator.userAgent.includes("Firefox/") ? "firefox" : "chromium",
    width: innerWidth,
    height: innerHeight,
    dpr: devicePixelRatio,
    theme: matchMedia("(prefers-color-scheme:dark)").matches ? "dark" : "light",
    reduced: matchMedia("(prefers-reduced-motion:reduce)").matches,
    touch: navigator.maxTouchPoints > 0,
    locale: navigator.language,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    scroll: max ? Math.max(0, Math.min(1, scrollY / max)) : 0,
    overflow: Math.max(0, document.documentElement.scrollWidth - innerWidth),
  };
}
async function preview() {
  const api = globalThis.browser || chrome;
  const [tab] = await api.tabs.query({ currentWindow: true, active: true });
  if (!tab || !/^https?:/.test(tab.url)) return;
  const u = new URL(tab.url);
  if (u.username || u.password) return;
  const plain = u.origin + u.pathname,
    open = document.querySelector("#open"),
    copy = document.querySelector("#copy"),
    profile = document.querySelector("#profile");
  document.querySelector("#address").textContent = plain;
  if (plain.length > 2048) {
    profile.textContent = "Page path exceeds the desktop limit.";
    return;
  }
  open.href = "repro://open?url=" + encodeURIComponent(plain);
  open.hidden = false;
  try {
    const [{ result: c }] = await api.scripting.executeScript({
      target: { tabId: tab.id },
      func: snapshot,
    });
    if (c.url !== plain) throw Error();
    const raw = JSON.stringify(c);
    if (
      c.width < 280 ||
      c.width > 3840 ||
      c.height < 320 ||
      c.height > 2400 ||
      c.dpr < 1 ||
      c.dpr > 3 ||
      c.overflow > 100000
    )
      throw Error();
    profile.textContent = [
      [
        c.engine === "firefox" ? "Firefox" : "Chromium",
        c.width + " × " + c.height,
        "DPR " + c.dpr,
      ],
      [c.locale, c.timezone, c.theme],
      [
        c.touch ? "Touch" : "Mouse",
        c.reduced ? "reduced motion" : "normal motion",
      ],
      [
        "Scroll " + Math.round(c.scroll * 100) + "%",
        "overflow " + c.overflow + "px",
      ],
    ]
      .map((row) => row.join(" · "))
      .join("\n");
    open.href = "repro://capture?data=" + encodeURIComponent(raw);
    copy.hidden = false;
    copy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(raw);
        copy.textContent = "Copied";
      } catch {
        copy.textContent = "Copy unavailable";
      }
    };
  } catch {
    profile.textContent = "Profile unavailable or out of range. Open URL only.";
  }
}
preview().catch(() => {
  document.querySelector("#profile").textContent = "Page unavailable.";
});
