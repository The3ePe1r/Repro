const { test } = require("node:test");
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const { defaults } = require("../desktop/schema.cjs");

test("renderer chrome contains long diagnostic content at supported window sizes", async () => {
  const { build } = await import("vite");
  await build({ base: "./", logLevel: "error" });
  const path = require("node:path");
  let browser;
  try {
    browser = await chromium.launch({
      executablePath: process.env.REPRO_LAYOUT_CHROMIUM || undefined,
      args: [
        "--no-sandbox",
        "--disable-dev-shm-usage",
        ...(process.env.REPRO_LAYOUT_CHROMIUM
          ? ["--no-zygote", "--single-process"]
          : []),
      ],
    });
    const data = "x".repeat(500);
    const longName = "W".repeat(56);
    const fixture = {
      ...defaults,
      views: defaults.views.map((v) => ({ ...v, name: longName })),
      steps: [{ type: "assert", selector: data }],
      rules: [
        { title: "Rule", selector: data.slice(0, 240), expect: "present" },
      ],
    };
    const problems = [];
    const page = await browser.newPage();
    let configured = false;
    for (const size of [
      { width: 1060, height: 720 },
      { width: 1280, height: 800 },
      { width: 1920, height: 1080 },
    ]) {
      for (const lang of ["en", "fa"]) {
        console.log("Testing", size, lang);
        await page.setViewportSize(size);
        if (!configured)
          await page.addInitScript(
            ({ fixture, data }) => {
              const lang =
                new URLSearchParams(location.search).get("lang") || "en";
              localStorage.setItem("repro-lang", lang);
              localStorage.setItem(
                "repro-theme",
                lang === "en" ? "dark" : "light",
              );
              const callbacks = [];
              const profile = {
                engine: "chromium",
                locale: "en-US",
                step: 1,
                version: "161.0",
                height: 844,
              };
              const issue = {
                selector: data,
                kind: "Overflow",
                detail: data,
                confidence: "High",
                severity: "error",
                id: 0,
                width: 390,
                excess: 70,
                parent: 390,
                box: 460,
              };
              const row = {
                id: "test",
                profile,
                start: 390,
                end: 410,
                count: 21,
                issue,
                affected: 1,
                checked: 1,
              };
              const views = fixture.views.map((v, id) => ({
                ...v,
                id,
                ready: true,
                version: "161.0",
                chaos: "normal",
                issues: id === 0 ? [issue] : [],
              }));
              const logs = ["Network", "Console", "Error"].map((kind) => ({
                id: 0,
                kind,
                ms: 23,
                detail: data,
                duration: 150,
                request: { url: data },
              }));
              const sample = {
                status: 200,
                version: "161.0",
                ms: 100,
                platform: "linux",
                image: "",
                overflow: 70,
                clipped: 0,
                errors: 0,
                failed: 0,
                blocked: 0,
                empty: false,
              };
              window.repro = {
                on(cb) {
                  callbacks.push(cb);
                  return () => {};
                },
                async call(action) {
                  switch (action) {
                    case "initial":
                      return {
                        defaults: fixture,
                        saved: [{ name: "W".repeat(90) }],
                        history: [
                          {
                            id: 1,
                            origin: data.slice(0, 253),
                            created: "",
                            n: 1,
                          },
                        ],
                      };
                    case "open":
                      setTimeout(
                        () =>
                          logs.forEach((l) =>
                            callbacks.forEach((cb) => cb("log", l)),
                          ),
                        30,
                      );
                      return views;
                    case "discover":
                      return {
                        rows: Array.from({ length: 16 }, (_, i) => ({
                          ...row,
                          id: String(i),
                        })),
                        coverage: [{ profile, count: 21, error: data }],
                        done: 21,
                        total: 21,
                        canceled: false,
                      };
                    case "discover-replay":
                      return {
                        reproduced: true,
                        image: "",
                        metrics: { selector: data, width: 460 },
                      };
                    case "fresh-local":
                      return sample;
                    case "report":
                      return { views, events: logs, time: "", origin: data };
                    case "frame":
                      return "";
                    default:
                      return undefined;
                  }
                },
              };
            },
            { fixture, data },
          );
        page.setDefaultTimeout(10000);
        if (!configured)
          await page.route("https://repro-layout.test/**", (route) => {
            const pathname = new URL(route.request().url()).pathname;
            return route.fulfill({
              path: path.join(
                process.cwd(),
                "dist",
                pathname === "/" ? "index.html" : pathname,
              ),
            });
          });
        configured = true;
        await page.goto("https://repro-layout.test/?lang=" + lang);
        await page.locator(".home .launcher").waitFor();
        const check = async (label, selector) => {
          await page.waitForTimeout(330);
          const failures = await page
            .locator(selector)
            .evaluateAll((els) =>
              els
                .filter(
                  (e) =>
                    e.getClientRects().length &&
                    e.scrollWidth > e.clientWidth + 2,
                )
                .map((e) => ({
                  tag: e.tagName,
                  cls: e.className,
                  w: e.clientWidth,
                  scroll: e.scrollWidth,
                })),
            );
          if (failures.length) {
            problems.push({ size, lang, label, failures });
            console.log(JSON.stringify({ size, lang, label, failures }));
          }
        };
        const close = async () => {
          await page.locator(".dialog .close").click();
          await page.locator(".veil").waitFor({ state: "detached" });
        };
        await check("home", "html,.home,.landing");
        await page.locator(".launcher section button").first().click();
        await check("environments", ".dialog");
        await close();
        await page.locator(".fm-trigger").click();
        await check("fresh setup", ".fm");
        await page
          .locator(".fm .fm-setup section")
          .last()
          .locator("button")
          .first()
          .click();
        await page.locator(".fm-card").waitFor();
        await check("fresh result", ".fm,.fm-card");
        await page.locator(".fm .hunt-heading button").last().click();
        await page.locator(".home .landing nav > button").first().click();
        await page.locator(".workspace .stage article").nth(2).waitFor();
        await check(
          "workspace",
          "html,.workspace,.workspace > header,.stage,article,.viewtop,.viewbottom,footer",
        );
        for (let i = 0; i < 11; i++) {
          await page.locator(".tabs button").nth(i).click();
          if (i === 7)
            await page.locator(".panel details summary").first().click();
          await check("panel " + i, ".panel");
        }
        await page.locator(".workspace header .find-trigger").click();
        await check("finder setup", ".finder");
        await page.locator(".finder button.primary").click();
        await page.locator(".hunt-row").first().waitFor();
        await check("finder results", ".finder");
        const scroll = await page.locator(".finder").evaluate((e) => {
          e.scrollTop = 500;
          return [e.scrollHeight, e.clientHeight, e.scrollTop];
        });
        assert(
          scroll[0] > scroll[1] && scroll[2] > 0,
          "long finder results remain vertically scrollable",
        );
        await page.locator(".hunt-row .hunt-actions button").first().click();
        await page.locator(".evidence .proof img").waitFor();
        await check("finder evidence", ".finder,.evidence");
      }
    }
    assert.deepEqual(problems, []);
  } finally {
    await browser?.close();
  }
});
