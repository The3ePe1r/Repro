const fs = require("node:fs/promises"),
  path = require("node:path");
const { randomUUID } = require("node:crypto");
const allowed = /\.(?:[jt]sx?|mjs|vue|svelte|html?|astro|css|scss|less)$/i;
function identify(el) {
  const fields = [];
  for (const name of ["data-source", "data-repro-source", "data-v-inspector"])
    fields.push(el.getAttribute(name));
  const fiber = Object.keys(el).find((k) => k.startsWith("__reactFiber$"));
  const source = el[fiber]?._debugSource;
  if (source?.fileName) fields.push(source.fileName + ":" + source.lineNumber);
  return {
    tag: el.localName,
    id: el.id,
    test: el.getAttribute("data-testid"),
    classes: [...el.classList].slice(0, 5),
    fields: fields.filter((s) => typeof s === "string" && s.length < 512),
  };
}
async function inside(root, file) {
  const candidate = path.relative(root, file);
  if (
    !candidate ||
    candidate
      .split(path.sep)
      .some((part) => part.startsWith(".") || part.includes(":")) ||
    path.isAbsolute(candidate) ||
    !allowed.test(file)
  )
    throw Error("Outside selected folder");
  const real = await fs.realpath(file);
  const rel = path.relative(root, real);
  if (
    !rel ||
    rel.startsWith("..") ||
    path.isAbsolute(rel) ||
    real !== file ||
    !allowed.test(real)
  )
    throw Error("Outside selected folder");
  return real;
}
class Sources {
  constructor() {
    this.clear();
  }
  clear() {
    this.files = new Map();
  }
  async scan(folder, info) {
    this.clear();
    const root = await fs.realpath(folder),
      todo = [root],
      rows = [],
      hints = [];
    for (const value of info.fields) {
      const m = /^(.+?):(\d+)(?::(\d+))?$/.exec(value);
      if (m && !/^[\\/]{2}/.test(m[1]) && !m[1].includes("\0"))
        hints.push({
          file: path.resolve(root, m[1]),
          line: +m[2],
          column: +m[3] || 1,
        });
    }
    let count = 0,
      bytes = 0,
      limited = false;
    const tokens = [
      ["data-testid", info.test, 90],
      ["id", info.id, 80],
      ...info.classes.map((c) => ["class", c, 40]),
    ].filter(([, v]) => v && v.length < 100);
    const add = (file, line, column, score, reason) => {
      const id = randomUUID();
      const relative = path.relative(root, file);
      rows.push({ id, relative, line, column, score, reason });
      this.files.set(id, { file, root, line, column });
    };
    for (const h of hints) {
      try {
        const f = await inside(root, h.file),
          st = await fs.stat(f);
        if (
          !st.isFile() ||
          st.size > 1200000 ||
          h.line < 1 ||
          h.column > 100000
        )
          continue;
        const lines = (await fs.readFile(f, "utf8")).split("\n");
        if (h.line <= lines.length)
          add(f, h.line, h.column, 120, "Source metadata");
      } catch {}
    }
    outer: while (todo.length) {
      const dir = todo.shift();
      for (const item of await fs
        .readdir(dir, { withFileTypes: true })
        .catch(() => [])) {
        if (
          item.name.startsWith(".") ||
          item.isSymbolicLink() ||
          /^(node_modules|dist|release|coverage|build|vendor|browsers|out|target|generated)$/.test(
            item.name,
          )
        )
          continue;
        const file = path.join(dir, item.name);
        if (item.isDirectory()) {
          if (todo.length < 500) todo.push(file);
          else limited = true;
          continue;
        }
        if (!item.isFile() || !allowed.test(file) || /\.min\./.test(file))
          continue;
        if (++count > 1500 || bytes > 12e6 || rows.length > 1500) {
          limited = true;
          break outer;
        }
        try {
          await inside(root, file);
          const st = await fs.stat(file);
          if (st.size > 500000) {
            limited = true;
            continue;
          }
          bytes += st.size;
          const lines = (await fs.readFile(file, "utf8")).split("\n");
          for (let i = 0; i < lines.length; i++) {
            const l = lines[i];
            if (l.length > 3000) continue;
            const tag =
              l.includes("<" + info.tag + ">") ||
              l.includes("<" + info.tag + " ");
            let best = tag && !tokens.length ? 10 : 0,
              reason = "Tag",
              col = l.indexOf("<" + info.tag);
            for (const [name, value, score] of tokens) {
              const index = l.indexOf(value);
              if (index < 0) continue;
              const attr =
                name === "class"
                  ? /\bclass(?:Name)?\s*=/.test(l)
                  : ["'", '"', "`"].some((q) =>
                      l.includes(name + "=" + q + value + q),
                    );
              const css =
                name !== "data-testid" &&
                l.includes((name === "class" ? "." : "#") + value);
              const rank = attr ? score + (tag ? 10 : 0) : css ? score - 15 : 0;
              if (rank > best) {
                best = rank;
                reason = attr ? name : "CSS";
                col = index;
              }
            }
            if (best) add(file, i + 1, col + 1, best, reason);
            if (rows.length > 1500) break;
          }
        } catch {}
      }
    }
    const results = rows.sort((a, b) => b.score - a.score).slice(0, 30);
    this.files = new Map(results.map((r) => [r.id, this.files.get(r.id)]));
    return { results, limited: limited || rows.length > 30 };
  }
  async editor(id) {
    const hit = this.files.get(id);
    if (!hit) throw Error("Select a current match");
    const file = await inside(hit.root, hit.file);
    if (!(await fs.stat(file)).isFile()) throw Error("Missing source file");
    const uri = file
      .split(path.sep)
      .map((p, i) =>
        i === 0 && /^[A-Za-z]:$/.test(p) ? p : encodeURIComponent(p),
      )
      .join("/");
    return (
      "vscode://file/" +
      uri.replace(/^\//, "") +
      ":" +
      hit.line +
      ":" +
      hit.column
    );
  }
}
module.exports = { Sources, identify };
