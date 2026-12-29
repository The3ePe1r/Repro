const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.env.SITE_URL || "http://127.0.0.1:4173/";

async function check() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH,
  });
  try {
    const errors = [];
    const page = await browser.newPage({ reducedMotion: "reduce" });
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("response", (res) => {
      if (res.status() >= 400) errors.push(res.url());
    });
    for (const lang of ["en", "fa"]) {
      await page.goto(base + "?lang=" + lang);
      await page.waitForSelector("h1");
      await page.evaluate(() => document.fonts.ready);
      assert.equal(
        await page.getAttribute("html", "dir"),
        lang === "fa" ? "rtl" : "ltr",
      );
      for (const width of [1280, 1101, 901, 768, 390, 320]) {
        await page.setViewportSize({ width, height: 840 });
        const fits = await page.evaluate(() => {
          const nav = document
            .querySelector(".desktop-links")
            .getBoundingClientRect();
          const actions = document
            .querySelector(".actions")
            .getBoundingClientRect();
          return (
            document.documentElement.scrollWidth === innerWidth &&
            (!nav.width || actions.right < nav.left || nav.right < actions.left)
          );
        });
        assert.ok(fits, lang + " layout at " + width);
      }
      await page.click(".hamburger");
      await page.click(".mobile a[href='#faq']");
      await page.locator(".question button").first().click();
      await page.waitForSelector(".question p");
      await page.click(".picker");
      const links = (sel) =>
        page.locator(sel).evaluateAll((items) => items.map((a) => a.href));
      const downloads = await links(".builds a");
      assert.equal(new Set(downloads).size, 4);
      assert.deepEqual(await links(".flyout a:not(.checks)"), downloads);
      await page.keyboard.press("Escape");
      await page.waitForSelector(".flyout", { state: "detached" });
      await page.setViewportSize({ width: 1280, height: 840 });
      await page.locator(".option button").nth(2).click();
      const guide = lang === "en" ? "fixes.md" : "fixes-fa.md";
      await page.waitForSelector(`.option.selected a[href$="/docs/${guide}"]`);
      await page.click(".stage");
      await page.waitForFunction(() => {
        const img = document.querySelector("dialog[open] img");
        return img?.src.includes("sandbox") && img.naturalWidth > 0;
      });
      await page.keyboard.press("Escape");
      await page.locator(".option button").nth(3).click();
      const studioGuide = lang === "en" ? "studio.md" : "studio-fa.md";
      await page.waitForSelector(`.option.selected a[href$="/docs/${studioGuide}"]`);
      await page.click(".stage");
      await page.waitForFunction(() => {
        const img = document.querySelector("dialog[open] img");
        return img?.src.includes("studio") && img.naturalWidth > 0;
      });
      await page.keyboard.press("Escape");
      await page.locator(".option button").last().click();
      await page.click(".stage");
      await page.waitForFunction(
        () => document.querySelector("dialog[open] img")?.naturalWidth > 0,
      );
      await page.keyboard.press("Escape");
      await page.click(".play");
      for (const name of ["product-demo", "find-bugs"]) {
        if (name === "find-bugs")
          await page.locator(".viewer-bar button").nth(1).click();
        await page.waitForFunction((name) => {
          const v = document.querySelector("video");
          return v?.currentSrc.includes(name) && v.currentTime > 0;
        }, name);
      }
      await page.click(".close");
      await page.click(".lang");
      const next = lang === "fa" ? "en" : "fa";
      assert.equal(new URL(page.url()).searchParams.get("lang"), next);
      await page.goto(base);
      await page.waitForSelector("h1");
      assert.equal(await page.getAttribute("html", "lang"), next);
      console.log(
        lang,
        "layout, navigation, downloads, media and language passed",
      );
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
check().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
