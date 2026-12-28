const { inspect } = require("./rules.cjs");
const axe = require("axe-core");
async function audit(page, rules = [], deep = true) {
  const out = await page.evaluate(inspect);
  const more = await page.evaluate(
    ({ rules, deep }) => {
      const results = [];
      const css = (el) => {
        const path = [];
        while (el && el.nodeType === 1) {
          if (el.id) {
            path.unshift("#" + CSS.escape(el.id));
            break;
          }
          const n = el.parentElement
            ? Array.from(el.parentElement.children).indexOf(el) + 1
            : 1;
          path.unshift(el.localName + ":nth-child(" + n + ")");
          el = el.parentElement;
        }
        return path.join(">");
      };
      function add(el, kind, detail, confidence = "Review") {
        if (results.length < 40)
          results.push({
            kind,
            detail,
            selector: el ? css(el) : "html",
            confidence,
          });
      }
      for (const rule of rules) {
        try {
          const el = document.querySelector(rule.selector);
          if (
            rule.expect === "absent"
              ? !!el
              : !el ||
                (rule.expect === "visible" && !el.getClientRects().length)
          )
            add(el, "Rule", rule.title, "High");
        } catch {
          add(null, "Invalid selector", rule.title);
        }
      }
      if (deep) {
        for (const el of Array.from(document.querySelectorAll("body *")).slice(
          0,
          4000,
        )) {
          const r = el.getBoundingClientRect();
          if (!r.width || !r.height) continue;
          const s = getComputedStyle(el);
          if (
            ((el.scrollWidth > el.clientWidth + 2 &&
              ["hidden", "clip"].includes(s.overflowX)) ||
              (el.scrollHeight > el.clientHeight + 2 &&
                ["hidden", "clip"].includes(s.overflowY))) &&
            s.textOverflow !== "ellipsis" &&
            el.textContent.trim()
          )
            add(
              el,
              "Clipping",
              "Content exceeds a clipped box. Check wrapping and max-size.",
            );
          if (
            el.matches("button,a[href],input,select,[role=button]") &&
            !el.disabled
          ) {
            const x = r.left + r.width / 2,
              y = r.top + r.height / 2;
            if (x > 0 && y > 0 && x < innerWidth && y < innerHeight) {
              const hit = document.elementFromPoint(x, y);
              if (hit && !el.contains(hit))
                add(
                  el,
                  "Overlap",
                  "Center covered by " +
                    hit.localName +
                    ". Check stacking and pointer events.",
                );
            }
            if (el.tabIndex < 0)
              add(el, "Focus", "Excluded from sequential keyboard navigation");
          }
        }
        const shifts = window.__reproShifts || 0;
        if (shifts > 0.1)
          add(
            null,
            "Layout shift",
            "Observed cumulative movement: " + shifts.toFixed(3),
          );
      }
      return results;
    },
    { rules, deep },
  );
  out.issues.push(...more);
  if (deep) {
    try {
      const result = await page.evaluate(
        axe.source +
          '; axe.run(document,{runOnly:{type:"tag",values:["wcag2a","wcag2aa","wcag21aa"]},resultTypes:["violations"]}).then(r=>r.violations.map(v=>({kind:"Accessibility",detail:v.help,selector:v.nodes[0].target.join(" "),confidence:"High",severity:v.impact})))',
      );
      out.issues.push(...result);
    } catch {
      out.issues.push({
        kind: "Coverage",
        detail: "Accessibility scan unavailable in this context",
        selector: "html",
        confidence: "Unknown",
      });
    }
  }
  return out;
}
function stress(mode) {
  if (mode === "reset") return;
  if (
    mode === "long" ||
    mode === "translated" ||
    mode === "empty" ||
    mode === "blocks"
  ) {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    let n,
      i = 0;
    while ((n = w.nextNode()) && i++ < 3000) {
      if (
        !n.nodeValue.trim() ||
        n.parentElement.closest("script,style,textarea,pre,[contenteditable]")
      )
        continue;
      n.nodeValue =
        mode === "long"
          ? "W".repeat(90)
          : mode === "empty"
            ? ""
            : mode === "translated"
              ? "نمونه متن طولانی برای تست ترجمه"
              : (n.nodeValue + " ").repeat(4);
    }
  } else {
    const style = document.createElement("style");
    style.textContent = {
      large: "html{font-size:200%!important}",
      images: "img{visibility:hidden!important}",
      square:
        "img{aspect-ratio:1!important;object-fit:cover!important;height:auto!important}",
      motion: "*{animation:none!important;transition:none!important}",
      rtl: "html, body{direction:rtl!important}",
    }[mode];
    document.head.append(style);
  }
}
function hitTest({ x, y }) {
  const el = document
    .elementFromPoint(x, y)
    ?.closest(
      "button,a,input,select,textarea,[role=button],summary,[data-testid],[contenteditable]",
    );
  if (!el) return null;
  const sensitive =
    el.matches(
      "input:not([type=search]):not([type=text]),textarea,[contenteditable]",
    ) ||
    /pass|secret|card|token|phone|otp|email|address/i.test(
      [el.name, el.id, el.autocomplete].join(" "),
    );
  const blocked =
    !!el.closest("form") ||
    sensitive ||
    el.matches("input[type=file],a[download]") ||
    /purchase|submit|delete|pay|remove|checkout|خرید|پرداخت|حذف/i.test(
      el.innerText || "",
    );
  const role =
    el.getAttribute("role") ||
    {
      button: "button",
      a: "link",
      summary: "button",
      select: "combobox",
      input: "textbox",
    }[el.localName];
  const label = (el.getAttribute("aria-label") || el.innerText || "")
    .trim()
    .slice(0, 100);
  const parts = [];
  let node = el;
  while (node && node.tagName !== "HTML") {
    if (node.id) {
      parts.unshift("#" + CSS.escape(node.id));
      break;
    }
    parts.unshift(
      node.localName +
        ":nth-child(" +
        (Array.from(node.parentElement.children).indexOf(node) + 1) +
        ")",
    );
    node = node.parentElement;
  }
  const selector = el.hasAttribute("data-testid")
    ? '[data-testid="' + CSS.escape(el.getAttribute("data-testid")) + '"]'
    : parts.join(">");
  return { selector, role, label, blocked, tag: el.localName };
}
module.exports = { audit, stress, hitTest };
