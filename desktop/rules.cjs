function target(raw) {
  const u = new URL(raw);
  if (!["http:", "https:"].includes(u.protocol) || u.password || u.username)
    throw Error("Use an HTTP(S) address without credentials.");
  return u;
}
function ranges(samples) {
  const rows = [];
  let active;
  for (const sample of samples) {
    if (!sample.issue) {
      active = null;
      continue;
    }
    if (active && active.issue.selector === sample.issue.selector)
      active.end = sample.width;
    else {
      active = { start: sample.width, end: sample.width, issue: sample.issue };
      rows.push(active);
    }
  }
  return rows;
}
function inspect() {
  const width = innerWidth;
  const selector = (el) =>
    el.localName +
    (el.id
      ? "#" + CSS.escape(el.id)
      : Array.from(el.classList)
          .slice(0, 2)
          .map((s) => "." + CSS.escape(s))
          .join(""));
  const issues = [];
  if (document.documentElement.scrollWidth > width + 1) {
    const hits = Array.from(document.querySelectorAll("body *")).filter(
      (el) => {
        const r = el.getBoundingClientRect();
        if (!r.width || r.right + scrollX <= width + 1) return false;
        for (
          let p = el.parentElement;
          p && p !== document.body;
          p = p.parentElement
        )
          if (getComputedStyle(p).overflowX !== "visible") return false;
        return true;
      },
    );
    const el = hits[0] || document.documentElement;
    issues.push({
      kind: "Overflow",
      selector: selector(el),
      detail:
        "Page " +
        document.documentElement.scrollWidth +
        "px · Viewport " +
        width +
        "px · Suspected element " +
        Math.round(el.getBoundingClientRect().width) +
        "px",
      index: Array.from(document.querySelectorAll("*")).indexOf(el),
    });
  }
  for (const img of Array.from(document.images)
    .filter((i) => i.currentSrc && i.complete && !i.naturalWidth)
    .slice(0, 10))
    issues.push({
      kind: "Image",
      selector: selector(img),
      detail: "Image failed to decode or load",
      index: Array.from(document.querySelectorAll("*")).indexOf(img),
    });
  return { width, issues };
}
module.exports = { target, ranges, inspect };
