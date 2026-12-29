const postcss = require("postcss");
const { parse, parseFragment } = require("parse5");
const { SourceMapConsumer } = require("source-map-js");
const { createTwoFilesPatch } = require("diff");
const { z } = require("zod");
const { randomUUID } = require("node:crypto");
const { openPage } = require("./discovery.cjs");
const pw = require("playwright");
const engines = ["chromium", "firefox", "webkit"];
const fields =
  /^(?:width|height|inline-size|block-size|max-width|min-width|max-inline-size|min-inline-size|max-height|min-height|white-space|overflow(?:-[xy]|-wrap)?|word-break|box-sizing|padding(?:-[a-z-]+)?|margin(?:-[a-z-]+)?|flex(?:-[a-z-]+)?|grid-template-columns|display|gap|font-size|line-height|letter-spacing|text-overflow|position|transform|left|right|inset)$/;
const sizeLimit = 1500000;
const edits = z.object({
  key: z.string().optional(),
  value: z.string().trim().min(1).max(300).optional(),
  property: z.string().regex(fields).optional(),
  html: z.string().max(4000).optional(),
});
function validateEdit(input) {
  const a = edits.parse(input);
  if (!a.value && a.html === undefined)
    throw Error("Enter a CSS value or HTML");
  if (
    a.value &&
    (/[;{}<>@\\\u0000-\u001f]|\/\*|url\s*\(|image-set\s*\(/i.test(a.value) ||
      (!a.key && !a.property))
  )
    throw Error("Enter a single CSS value without links");
  if (a.html !== undefined) {
    const check = (n) => {
      if (n.nodeName === "#text") return;
      if (
        !/^(?:span|em|strong|b|i|br|small|mark|code|bdi|s|sub|sup|u)$/.test(
          n.nodeName,
        ) ||
        n.attrs.some((x) => !["lang", "dir", "class", "title"].includes(x.name))
      )
        throw Error("Only text and basic inline HTML are allowed");
      n.childNodes.forEach(check);
    };
    parseFragment(a.html).childNodes.forEach(check);
  }
  return a;
}
function safeName(name) {
  if (
    !/^[a-zA-Z0-9_][a-zA-Z0-9_./-]{0,220}\.(?:css|html?|xhtml)$/i.test(name) ||
    name
      .split("/")
      .some((part) => !part || part.startsWith(".") || part.endsWith("."))
  )
    throw Error("Use a relative .css or .html path without spaces");
  return name;
}
function fileName(url, kind) {
  const path = new URL(url).pathname.slice(1);
  const name = path.endsWith("/") ? path + "index.html" : path;
  try {
    return safeName(name);
  } catch {
    return kind === "css" ? "styles.css" : "index.html";
  }
}
function sources(html, name, sheets) {
  const blocks = [];
  function visit(n) {
    const loc = n.sourceCodeLocation;
    if (n.tagName === "style" && loc?.endTag) {
      blocks.push({
        name,
        source: html,
        start: loc.startTag.endOffset,
        css: html.slice(loc.startTag.endOffset, loc.endTag.startOffset),
        sheet: null,
      });
    }
    for (const child of n.childNodes || []) visit(child);
  }
  visit(parse(html, { sourceCodeLocationInfo: true }));
  for (const sheet of sheets)
    blocks.push({
      name: fileName(sheet.url, "css"),
      source: sheet.text,
      start: 0,
      css: sheet.text,
      sheet: sheet.url,
    });
  return blocks;
}
function mapped(block) {
  const ref = block.css.match(/\/\*[#@]\s*sourceMappingURL=(\S+?)\s*\*\//)?.[1];
  if (!ref) return;
  let raw = block.map;
  if (/^data:application\/json[^,]*;base64,/.test(ref))
    raw = Buffer.from(ref.split(",")[1], "base64").toString();
  if (!raw || raw.length > sizeLimit) return;
  const data = JSON.parse(raw);
  if (data.sections || typeof data.mappings !== "string") return;
  return new SourceMapConsumer(data);
}
function catalog(blocks) {
  const rules = [];
  for (const block of blocks) {
    let root, map;
    try {
      root = postcss.parse(block.css, { map: false, from: undefined });
    } catch {
      continue;
    }
    try {
      map = mapped(block);
    } catch {}
    const lines = block.source.slice(0, block.start).split("\n").length - 1;
    root.walkDecls((d) => {
      if (
        rules.length >= 1800 ||
        !fields.test(d.prop) ||
        d.parent.type !== "rule" ||
        d.parent.selector.length > 500
      )
        return;
      const contexts = [];
      for (
        let parent = d.parent.parent;
        parent && parent.type !== "root";
        parent = parent.parent
      ) {
        if (
          parent.type !== "atrule" ||
          !["media", "supports", "layer"].includes(parent.name)
        )
          return;
        contexts.push([parent.name, parent.params]);
      }
      const pos = d.source.start;
      let original;
      if (map)
        try {
          const p = map.originalPositionFor({
            line: pos.line,
            column: pos.column - 1,
          });
          if (p.line && p.source)
            original = p.source.split(/[?#]/)[0].slice(-180) + ":" + p.line;
        } catch {}
      const offset = block.start + pos.offset;
      const start = offset + d.prop.length + d.raws.between.length;
      if (!block.source.startsWith(d.value, start)) return;
      rules.push({
        key: randomUUID(),
        block,
        start,
        end: start + d.value.length,
        selector: d.parent.selector,
        contexts,
        property: d.prop,
        value: d.value,
        important: d.important || false,
        file: block.name,
        line: lines + pos.line,
        column: offset - block.source.lastIndexOf("\n", offset - 1),
        original,
      });
    });
  }
  return rules;
}
// Run inside the selected browser. Check the actual cascade by removing one
// declaration at a time, then restore it before the next measurement.
function examine({ selector, rules, inlineSheets }) {
  const matches = document.querySelectorAll(selector);
  if (matches.length !== 1)
    throw Error("Choose a selector matching exactly one element");
  const el = matches[0];
  const stable = document.createElement("style");
  stable.textContent =
    "*,*::before,*::after{transition:none!important;animation:none!important}";
  document.head?.appendChild(stable);
  const excess = () =>
    Math.max(
      0,
      el.scrollWidth - el.clientWidth,
      el.scrollHeight - el.clientHeight,
      document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    );
  const measure = () => ({
    width: Math.round(el.getBoundingClientRect().width),
    extra: excess(),
    clip: Math.max(
      0,
      el.scrollWidth - el.clientWidth,
      el.scrollHeight - el.clientHeight,
    ),
    page: Math.max(
      0,
      document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  });
  const before = measure();
  const matched = [];
  for (const r of rules) {
    try {
      if (
        !el.matches(r.selector) ||
        r.contexts.some(([k, v]) =>
          k === "media"
            ? !matchMedia(v).matches
            : k === "supports"
              ? !CSS.supports(v)
              : false,
        )
      )
        continue;
      const sheets = [...document.styleSheets].filter(
        (s) =>
          !s.disabled &&
          (!s.media.mediaText || matchMedia(s.media.mediaText).matches) &&
          (r.sheet
            ? s.href === r.sheet
            : s.ownerNode?.textContent?.replace(/\r\n/g, "\n") ===
              inlineSheets[r.inline]),
      );
      const targets = [];
      function visit(list) {
        for (const rule of list) {
          if (
            rule.selectorText === r.selector &&
            rule.style?.getPropertyValue(r.property).trim() === r.value.trim()
          )
            targets.push(rule);
          if (
            rule.cssRules &&
            (!rule.conditionText ||
              (rule.type === 4
                ? matchMedia(rule.conditionText).matches
                : CSS.supports(rule.conditionText)))
          )
            visit(rule.cssRules);
        }
      }
      for (const sheet of sheets) visit(sheet.cssRules);
      const css = getComputedStyle(el),
        computed = css.getPropertyValue(r.property);
      const row = { key: r.key, computed };
      if (targets.length === 1 && matched.length < 35) {
        const style = targets[0].style,
          old = style.cssText;
        try {
          style.removeProperty(r.property);
          row.changed =
            computed !== getComputedStyle(el).getPropertyValue(r.property);
          row.without = measure();
        } finally {
          style.cssText = old;
          el.getBoundingClientRect();
        }
      }
      matched.push(row);
    } catch {}
  }
  return {
    before,
    matched,
    markup: el.innerHTML.length <= 4000 ? el.innerHTML : null,
  };
}
async function inspectPage(page, blocks, selector) {
  const rules = catalog(blocks);
  const { before, matched, markup } = await page.evaluate(examine, {
    selector,
    rules: rules.map((r) => ({
      key: r.key,
      selector: r.selector,
      property: r.property,
      value: r.value,
      contexts: r.contexts,
      sheet: r.block.sheet,
      inline: blocks.indexOf(r.block),
    })),
    inlineSheets: blocks.map((b) =>
      b.sheet ? null : b.css.replace(/\r\n/g, "\n"),
    ),
  });
  const byId = new Map(rules.map((r) => [r.key, r]));
  const rows = matched
    .map((m) => {
      const { block, start, end, ...data } = byId.get(m.key);
      const gain = m.without
        ? before.clip + before.page - m.without.clip - m.without.page
        : 0;
      return { ...data, ...m, gain };
    })
    .sort(
      (a, b) => b.gain - a.gain || Number(!!b.changed) - Number(!!a.changed),
    );
  return { before, rows, markup, rules: rows.map((r) => byId.get(r.key)) };
}
function patch(rule, value, name) {
  const path = safeName(name),
    before = rule.block.source;
  if (!value || rule.value === value)
    throw Error("Change the declaration before exporting");
  value = validateEdit({ key: rule.key, value }).value;
  const after = before.slice(0, rule.start) + value + before.slice(rule.end);
  return (
    "diff --git a/" +
    path +
    " b/" +
    path +
    "\n" +
    createTwoFilesPatch(
      "a/" + path,
      "b/" + path,
      before,
      after,
      undefined,
      undefined,
      { context: 3 },
    ).replace(/^=+\n/, "")
  );
}
async function inspectSource(browser, entry) {
  const { url, html, profile, width, selector } = entry;
  const pending = [],
    sheets = [];
  let source = html || "",
    total = 0;
  const page = await openPage(browser, url, html, profile, width, (p) =>
    p.on("response", (response) => {
      const type = response.request().resourceType();
      if (
        !["document", "stylesheet"].includes(type) ||
        !response.ok() ||
        pending.length >= 64 ||
        new URL(response.url()).origin !== new URL(url).origin
      )
        return;
      try {
        if (response.request().frame() !== p.mainFrame()) return;
      } catch {
        return;
      }
      if (Number(response.headers()["content-length"]) > sizeLimit) return;
      pending.push(
        (async () => {
          const text = await response.text();
          if (text.length > sizeLimit || (total += text.length) > 4 * sizeLimit)
            return;
          if (type === "document") source = text;
          else sheets.push({ text, url: response.url() });
        })().catch(() => {}),
      );
    }),
  );
  await Promise.all(pending);
  const blocks = sources(
    source,
    html ? "desktop/demo.html" : fileName(page.url(), "html"),
    sheets,
  );
  // Only already-loaded maps and self-contained inline maps, never follow
  // arbitrary URLs or filesystem paths from untrusted CSS.
  return inspectPage(page, blocks, selector);
}
async function preview(page, selector, a, rule) {
  return page.evaluate(
    async ({ selector, property, value, html, rule }) => {
      const all = document.querySelectorAll(selector);
      if (all.length !== 1) throw Error("Expected one matching element");
      const el = all[0];
      const stable = document.createElement("style");
      stable.textContent =
        "*,*::before,*::after{transition:none!important;animation:none!important}";
      document.head?.appendChild(stable);
      function read() {
        const rect = el.getBoundingClientRect();
        return {
          width: Math.round(rect.width),
          clip: Math.max(
            0,
            el.scrollWidth - el.clientWidth,
            el.scrollHeight - el.clientHeight,
          ),
          page: Math.max(
            0,
            document.documentElement.scrollWidth -
              document.documentElement.clientWidth,
          ),
          visible:
            !!(rect.width && rect.height) &&
            getComputedStyle(el).visibility === "visible",
          computed: property
            ? getComputedStyle(el).getPropertyValue(property)
            : "",
        };
      }
      const before = read();
      let applied = false;
      if (value) {
        if (!CSS.supports(property, value))
          throw Error("Unsupported CSS value");
        if (rule) {
          const targets = [];
          function visit(list) {
            for (const r of list) {
              if (
                r.selectorText === rule.selector &&
                r.style?.getPropertyValue(property).trim() === rule.value.trim()
              )
                targets.push(r);
              if (
                r.cssRules &&
                (!r.conditionText ||
                  (r.type === 4
                    ? matchMedia(r.conditionText).matches
                    : CSS.supports(r.conditionText)))
              )
                visit(r.cssRules);
            }
          }
          if (
            el.matches(rule.selector) &&
            rule.contexts.every(([k, v]) =>
              k === "media"
                ? matchMedia(v).matches
                : k === "supports"
                  ? CSS.supports(v)
                  : true,
            )
          ) {
            for (const sheet of document.styleSheets) {
              if (
                sheet.disabled ||
                (sheet.media.mediaText &&
                  !matchMedia(sheet.media.mediaText).matches)
              )
                continue;
              if (
                rule.sheet
                  ? sheet.href !== rule.sheet
                  : sheet.ownerNode?.textContent?.replace(/\r\n/g, "\n") !==
                    rule.inline
              )
                continue;
              visit(sheet.cssRules);
            }
            if (targets.length !== 1)
              throw Error("Rule changed or ambiguous. Inspect again.");
            targets[0].style.setProperty(
              property,
              value,
              rule.important ? "important" : "",
            );
            applied = true;
          }
        } else {
          el.style.setProperty(property, value, "important");
          applied = true;
        }
      }
      if (html !== undefined) {
        if (
          !/^(?:A|BUTTON|P|SPAN|DIV|LABEL|H[1-6]|LI|STRONG|EM|SMALL|SECTION|ARTICLE|FOOTER|HEADER)$/.test(
            el.tagName,
          )
        )
          throw Error("Choose a text container for HTML edits");
        el.innerHTML = html;
        applied = true;
      }
      el.scrollIntoView({ block: "center", inline: "nearest" });
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      if (!el.isConnected) throw Error("Page replaced this element");
      const after = read();
      el.style.setProperty("outline", "2px solid #6ab934", "important");
      return { before, after, applied };
    },
    {
      selector,
      property: rule?.property || a.property,
      value: a.value,
      html: a.html,
      rule: rule
        ? {
            selector: rule.selector,
            value: rule.value,
            important: rule.important,
            contexts: rule.contexts,
            sheet: rule.block.sheet,
            inline: rule.block.sheet
              ? undefined
              : rule.block.css.replace(/\r\n/g, "\n"),
          }
        : null,
    },
  );
}
class Sandbox {
  reset() {
    this.session = null;
    this.stop();
  }
  stop() {
    this.controller?.abort();
  }
  async run(engine, fn, signal) {
    let browser;
    const close = () => browser?.close().catch(() => {});
    try {
      signal.throwIfAborted();
      browser = await pw[engine].launch({ timeout: 30000 });
      signal.throwIfAborted();
      signal.addEventListener("abort", close, { once: true });
      return await fn(browser);
    } finally {
      signal.removeEventListener("abort", close);
      await close();
    }
  }
  async task(fn) {
    if (this.controller) throw Error("Wait for the current preview");
    const controller = (this.controller = new AbortController());
    const timer = setTimeout(() => controller.abort(), 90000);
    try {
      const result = await fn(controller.signal);
      controller.signal.throwIfAborted();
      return result;
    } finally {
      clearTimeout(timer);
      this.controller = null;
    }
  }
  async inspect(entry) {
    this.session = null;
    const result = await this.task((signal) =>
      this.run(entry.profile.engine, (b) => inspectSource(b, entry), signal),
    );
    const { rules, ...publicResult } = result;
    const id = randomUUID();
    this.session = { ...entry, id, rules };
    return { ...publicResult, id };
  }
  get(id, key) {
    const s = this.session;
    if (!s || s.id !== id) throw Error("Reopen CSS Detective");
    const rule = s.rules.find((r) => r.key === key);
    if (key && !rule) throw Error("Select an inspected rule");
    return { s, rule };
  }
  async compare(input) {
    const a = validateEdit(input),
      { s, rule } = this.get(input.session, a.key);
    return this.task((signal) =>
      Promise.all(
        engines.map(async (engine) => {
          try {
            return await this.run(
              engine,
              async (b) => {
                const page = await openPage(
                  b,
                  s.url,
                  s.html,
                  s.profile,
                  s.width,
                );
                const data = await preview(page, s.selector, a, rule);
                const image = (
                  await page.screenshot({
                    scale: "css",
                    type: "jpeg",
                    quality: 80,
                    timeout: 12000,
                  })
                ).toString("base64");
                return { engine, ...data, image };
              },
              signal,
            );
          } catch (e) {
            return { engine, error: e.message.slice(0, 180) };
          }
        }),
      ),
    );
  }
  patch(input) {
    const { rule } = this.get(input.session, input.key);
    if (!rule || input.html !== undefined)
      throw Error("Export one source CSS change at a time");
    return patch(rule, input.value, input.path);
  }
}
module.exports = {
  Sandbox,
  validateEdit,
  patch,
  catalog,
  sources,
  inspectPage,
  preview,
};
