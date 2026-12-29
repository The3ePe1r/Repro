const { z } = require("zod");
const { target } = require("./rules.cjs");
const { defaults, recipe } = require("./schema.cjs");
const schema = z
  .object({
    version: z.literal(1),
    url: z.string().max(2048),
    engine: z.enum(["chromium", "firefox"]),
    width: z.int().min(280).max(3840),
    height: z.int().min(320).max(2400),
    theme: z.enum(["dark", "light"]),
    touch: z.boolean(),
    reduced: z.boolean(),
    dpr: z.number().min(1).max(3),
    locale: z.string().max(32),
    timezone: z.string().max(80),
    scroll: z.number().min(0).max(1),
    overflow: z.int().nonnegative().max(10000000),
  })
  .strict();
function decodeCapture(raw) {
  if (typeof raw !== "string" || raw.length > 6000)
    throw Error("Invalid capture");
  const c = schema.parse(JSON.parse(raw)),
    u = target(c.url);
  if (u.search || u.hash || u.href !== c.url)
    throw Error("Use a plain HTTP(S) page path");
  new Intl.DateTimeFormat(c.locale, { timeZone: c.timezone });
  const { url, scroll, overflow, version, ...settings } = c;
  const cfg = recipe.parse({
    ...defaults,
    url,
    views: [{ ...settings, name: "Bug Capture" }],
    steps: [{ type: "scroll", amount: scroll }],
  });
  return { cfg, overflow };
}
module.exports = { decodeCapture };
