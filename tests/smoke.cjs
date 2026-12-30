const { _electron: electron } = require("playwright");
const assert = require("node:assert/strict");
const fs = require("node:fs"),
  path = require("node:path");
(async () => {
  const data = fs.mkdtempSync(
    path.join(require("node:os").tmpdir(), "repro-test-"),
  );
  const app = await electron.launch({
    executablePath: process.env.REPRO_BINARY || undefined,
    args: [
      "--user-data-dir=" + data,
      ...(process.env.REPRO_BINARY ? [] : ["."]),
    ],
    timeout: 60000,
  });
  try {
    const w = await app.firstWindow();
    w.setDefaultTimeout(60000);
    w.on("pageerror", (e) => console.error(e.message));
    const shot = async (name) => {
      for (let attempt = 0; attempt < 4; attempt++) {
        await w.waitForTimeout(300);
        try {
          return await w.screenshot({ path: "release/" + name + ".png" });
        } catch (e) {
          if (attempt === 3 || !String(e).includes("capture screenshot"))
            throw e;
        }
      }
    };
    const click = (name) =>
      w.getByRole("button", { name, exact: true }).first().click();
    w.on("console", (m) => {
      if (m.type() === "error") console.error(m.text());
    });
    await w.getByText("Explore demo").waitFor();
    await w.emulateMedia({ reducedMotion: "no-preference" });
    await w.locator('html[data-motion="full"]').waitFor();
    await shot("welcome");
    await click("Set up extension");
    const extension = w.locator(".ext-setup");
    await extension.getByText("chrome://extensions", { exact: true }).waitFor();
    await click("Edge");
    await extension.getByText("edge://extensions", { exact: true }).waitFor();
    await click("Firefox");
    await extension.getByText(/Temporary installation/).waitFor();
    await click("Close setup");
    await click("Dismiss extension suggestion");
    assert.equal(fs.existsSync(path.join(data, "Bug Capture")), false);
    await click("Bug Capture");
    await click("Set up extension");
    // Exercise packaged resources without opening the runner's file manager.
    await app.evaluate(({ shell }) => {
      shell.openPath = async () => "";
    });
    for (const browser of ["Chrome", "Firefox"]) {
      await click(browser);
      await click("Open extension folder");
      await extension.locator("[role=status] code").waitFor();
      const dir = path.join(data, "Bug Capture", browser.toLowerCase());
      const manifest = JSON.parse(
        fs.readFileSync(path.join(dir, "manifest.json"), "utf8"),
      );
      for (const file of [
        manifest.action.default_popup,
        "popup.js",
        ...Object.values(manifest.icons),
      ])
        assert.ok(fs.statSync(path.join(dir, file)).size > 0);
    }
    await click("Close setup");
    await click("Cancel");
    await click("Android USB");
    const bridge = w.getByRole("dialog", { name: "Real Device Bridge" });
    assert.equal(
      await bridge
        .getByRole("button", { name: "Capture on Android" })
        .isDisabled(),
      true,
    );
    await click("Close bridge");
    await click("Fresh Machine");
    const machine = w.getByRole("dialog", { name: "Fresh Machine" });
    await machine.getByLabel("Entry page").waitFor();
    assert.equal(
      await machine
        .getByRole("button", { name: "Compare on GitHub" })
        .isDisabled(),
      true,
    );
    await shot("machine-setup");
    await click("Preview here");
    await machine.getByAltText("Local capture").waitFor({ timeout: 90000 });
    await machine.getByText("70 px", { exact: true }).waitFor();
    assert.equal(await machine.getByAltText("Remote capture").count(), 0);
    await shot("machine-local");
    await click("Back to setup");
    await click("Close machine");
    await click("Preferences");
    await click("Reduce motion");
    await w.locator('html[data-motion="reduce"]').waitFor();
    await w.locator('[title="Close"]').click();
    await w.locator(".veil").waitFor({ state: "detached" });
    await click("Preferences");
    assert.equal(
      await w.locator(".dialog").evaluate((el) => el.getAnimations().length),
      0,
    );
    await click("Reduce motion");
    await w.locator('[title="Close"]').click();
    await w.emulateMedia({ reducedMotion: "reduce" });
    await w.locator('html[data-motion="reduce"]').waitFor();
    await w.emulateMedia({ reducedMotion: "no-preference" });
    await w.locator('html[data-motion="full"]').waitFor();
    await click("Explore demo");
    await w.locator(".screen img").nth(2).waitFor();
    await w.getByText("footer#journal", { exact: true }).waitFor();
    await shot("workspace");
    await click("Studio");
    const studio = w.getByRole("dialog", { name: "Repro Studio" });
    await click("Compare browsers");
    await studio.locator(".st-map").waitFor();
    await shot("studio");
    await click("Ghost Overlay");
    await click("Split");
    assert.equal(await studio.locator(".st-overlay img").count(), 2);
    await click("DOM Diff");
    await studio
      .getByPlaceholder("Filter by selector, status or property")
      .waitFor();
    await click("Time Travel");
    await click("Start capture");
    await studio.waitFor({ state: "hidden" });
    await w.locator(".screen img").first().click();
    await click("Studio");
    await click("Stop capture");
    await studio.locator(".st-nodes button").nth(1).waitFor();
    await click("Previous frame");
    await studio.getByAltText("Frame 0", { exact: true }).waitFor();
    await click("Clear frames");
    await click("Close Studio");
    await w.locator('button[title="Focus view"]').first().click();
    assert.equal(await w.locator(".stage article:visible").count(), 1);
    assert.equal(await w.locator(".stage article img").count(), 3);
    await w.locator('button[title="Focus view"]').first().click();
    await w.locator(".stage article:visible").nth(2).waitFor();
    // Interrupt a resize and verify the indicator lands on the final tab.
    const moves = await w.evaluate(() => {
      const tabs = document.querySelectorAll(".tabs button");
      tabs[3].click();
      const moving = document
        .querySelector("aside")
        .getAnimations()
        .some((animation) => animation.id === "repro");
      for (const index of [4, 2, 0]) tabs[index].click();
      return moving;
    });
    assert.equal(moves, true);
    await w.waitForFunction(() => {
      const rect = (sel) => document.querySelector(sel).getBoundingClientRect();
      const active = rect('.tabs button[aria-pressed="true"]'),
        marker = rect(".tab-indicator");
      return (
        Math.abs(active.left - marker.left) < 1.1 &&
        Math.abs(active.width - marker.width) < 1.1
      );
    });
    await click("Find bugs");
    const finder = w.getByRole("dialog", { name: "Find bugs" });
    await finder.getByRole("button", { name: "chromium" }).click();
    await finder.getByRole("button", { name: "webkit" }).click();
    await finder.getByRole("button", { name: "en-US" }).click();
    await finder.getByLabel("from").fill("374");
    await finder.getByLabel("to", { exact: true }).fill("413");
    await click("Run scan");
    const group = finder
      .locator(".hunt-row")
      .filter({ hasText: "button#read-journal" });
    await group.getByText(/375–412px/).waitFor();
    await shot("finder");
    await group.getByText("Inspect element").click();
    await finder.getByText("Reproduced", { exact: true }).waitFor();
    await finder.locator(".proof img").waitFor();
    await shot("reproduced");
    await click("CSS Detective");
    const fixes = w.getByRole("dialog", { name: "CSS Detective" });
    await fixes.locator(".fx-list").waitFor();
    await fixes
      .locator(".fx-list button")
      .filter({ hasText: "width: 96px" })
      .first()
      .click();
    await fixes.getByLabel("CSS value").fill("auto");
    await click("Test in 3 browsers");
    await fixes.locator(".fx-results img").nth(2).waitFor({ timeout: 95000 });
    await shot("sandbox");
    await click("Review Git Patch");
    const patch = await fixes.locator(".fx-export pre").textContent();
    assert.match(patch, /\+ +width: auto/);
    await click("Close CSS Detective");
    await click("Close finder");
    await click("Breakpoints");
    await click("Scan Phone");
    await w.getByText(/360–412px/).waitFor();
    await shot("breakpoints");
    await click("Record");
    await w.locator(".panel button").first().click();
    await w.locator(".screen img").first().hover();
    await w.mouse.wheel(0, 250);
    await w.getByText("1 · scroll").waitFor();
    await w.locator(".panel button").first().click();
    await click("Replay selected");
    await w.getByText(/View 1 · Passed/).waitFor();
    await click("Compare");
    await click("Save baseline");
    await w.getByText("Baseline saved").waitFor();
    await w.locator(".panel .primary").click();
    await w.getByText(/pixels changed/).waitFor();
    await click("Inspect");
    await w.getByText("Findings", { exact: false }).first().waitFor();
    await click("Reports");
    await w.getByText(/#1 · demo/).waitFor();
    await shot("reports");
    assert.equal(await w.evaluate(() => typeof window.require), "undefined");
    console.log("Electron UI flow passed");
  } finally {
    await app.close();
  }
})().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
