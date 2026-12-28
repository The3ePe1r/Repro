const { z } = require("zod");
const chaos = z.object({
  mode: z.enum([
    "normal",
    "offline",
    "delay",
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
  ]),
  filter: z.string().max(128).default(""),
  delay: z.number().min(0).max(10000).default(1800),
});
const stress = z.enum([
  "reset",
  "long",
  "empty",
  "rtl",
  "large",
  "images",
  "square",
  "motion",
  "translated",
  "blocks",
]);
const view = z.object({
  name: z.string().min(1).max(56),
  engine: z.enum(["chromium", "firefox", "webkit"]),
  width: z.int().min(280).max(3840),
  height: z.int().min(320).max(2400),
  url: z.string().max(2048).default(""),
  theme: z.enum(["light", "dark"]).default("light"),
  locale: z.string().max(32).default("en-US"),
  timezone: z.string().max(80).default("UTC"),
  touch: z.boolean().default(false),
  reduced: z.boolean().default(false),
  dpr: z.number().min(1).max(3).default(1),
  js: z.boolean().default(true),
  cpu: z.number().min(1).max(10).default(1),
  ua: z.string().max(400).default(""),
  geo: z.string().max(50).default(""),
  permissions: z
    .array(
      z.enum([
        "geolocation",
        "notifications",
        "camera",
        "microphone",
        "clipboard-read",
        "clipboard-write",
      ]),
    )
    .default([]),
  network: z.enum(["normal", "slow", "offline", "3g"]).default("normal"),
  fresh: z.boolean().default(true),
  simulation: chaos.optional(),
  changes: z.array(stress).max(15).default([]),
});
const step = z.object({
  type: z.enum([
    "click",
    "scroll",
    "hover",
    "input",
    "key",
    "assert",
    "wait",
    "select",
    "double",
    "back",
    "forward",
    "reload",
  ]),
  selector: z.string().max(500).optional(),
  value: z.string().max(500).optional(),
  amount: z.number().finite().optional(),
  role: z.string().max(50).optional(),
  label: z.string().max(100).optional(),
});
const recipe = z.object({
  version: z.literal(1),
  url: z.string().max(2048),
  views: z.array(view).min(1).max(8),
  steps: z.array(step).max(200).default([]),
  rules: z
    .array(
      z.object({
        selector: z.string().min(1).max(240),
        title: z.string().min(1).max(100),
        expect: z.enum(["present", "absent", "visible"]),
      }),
    )
    .max(25)
    .default([]),
  ignored: z.array(z.string().max(500)).max(200).default([]),
});
const defaults = recipe.parse({
  version: 1,
  url: "demo",
  views: [
    { name: "Phone", engine: "chromium", width: 390, height: 844, touch: true },
    { name: "Tablet", engine: "firefox", width: 768, height: 1024 },
    { name: "Desktop", engine: "webkit", width: 1440, height: 900 },
  ],
});

const scan = z
  .object({
    from: z.int().min(280).max(3840),
    to: z.int().min(280).max(3840),
    step: z.int().min(1).max(500),
  })
  .refine((a) => a.to >= a.from);
module.exports = { view, step, recipe, defaults, chaos, stress, scan };
