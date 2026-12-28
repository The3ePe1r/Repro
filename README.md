# Repro

A local desktop browser lab for finding frontend bugs that depend on the environment. Compare three rendering engines, sweep viewport widths, capture a baseline, and replay interactions with test data.

![Repro showing a layout bug across Chromium, Firefox and WebKit](docs/workspace.jpg)

[Watch the motion demo](https://github.com/The3ePe1r/Repro/raw/refs/heads/main/docs/motion.mp4) · [Take the 16-second tour](https://github.com/The3ePe1r/Repro/raw/refs/heads/main/docs/demo.mp4) · [Build status](https://github.com/The3ePe1r/Repro/actions) · [Releases](https://github.com/The3ePe1r/Repro/releases)

**Release candidate.** Windows, macOS and Linux have native build jobs. Check the latest successful jobs before depending on a particular platform. The MIT license covers the project source. Browser binaries and dependencies retain their own licenses.

The [English and Persian landing page](site/) is a separate React app.

## Run locally

Use Node.js 24 and npm. No Repro account is required.

    npm ci
    npm run browsers
    npm start

On Linux install Playwright's system dependencies first with npx playwright install-deps. The desktop requires a graphical session. For an unpacked build use npm run pack. For native installers use npm run dist on the destination OS. Allow disk space for Electron and the three browser downloads.

## Take a tour

1. Select **Explore demo**. The first card should report horizontal overflow at 390px.
2. Select **Breakpoints**, set 350–425 with a 1px step, then scan. The demo footer is too wide from 360 through 414. Open a row to resize and highlight it.
3. Turn on **Mirror**. Scroll the phone or click the journal button. Protected and unmatched elements stay local. Select a view before running tools.
4. Save a baseline in **Compare**. Try **Simulate → rtl**, compare against the baseline, and reset. Visual differences need review.
5. Press **Inspect**. Open **Reports** for history, portable recipes, issue filing or export. Use Ctrl/Cmd K for commands.

## Fresh Machine

From the home screen, open **Fresh Machine** to compare a clean local browser with Chrome on a disposable GitHub-hosted Linux, Windows or macOS runner. Use **Preview here** without an account. The remote comparison uses your GitHub repository and a matching workflow. Local projects run remotely from their committed source.

![Local Linux Chromium and Windows Chrome showing different heading wraps at the same width](docs/fresh-machine.png)

At 390px, “Grow a little slower.” wraps on Linux and fits on a single line in this [Windows run](https://github.com/The3ePe1r/Repro/actions/runs/52350906427). Both report the same 70px footer overflow. The screenshot shows why a visual comparison still matters when the counts match.

[Setup, permissions and limitations](docs/fresh-machine.md)

## Motion and preview controls

The motion demo shows the app's animations sampled at 30 fps with static browser previews. It illustrates tab changes, panel resizing, focus mode and the bug finder. Live preview speed varies by device.

Use the focus icon to expand a browser. Switching back keeps the other previews in place. Tabs, resizable panels and reordered cards animate from their current positions, even when interrupted. Preview capture speeds up briefly during input, pauses for hidden views and waits for each pending capture before requesting another.

**Preferences → Reduce motion** turns off interface animation. Repro also honors the operating system setting. This preference only changes the desktop interface. Use **Environments → Reduced motion** to test the target page separately. The previews are sampled browser screenshots. Their refresh rate depends on rendering and capture time.

## Find a browser-specific bug

[Watch the bug walkthrough](https://github.com/The3ePe1r/Repro/raw/refs/heads/main/docs/find-bugs.mp4)

Open **Explore demo → Find bugs**. Keep all engines and both locales selected. Set the width range to **374–413** with step **1**, then **Run scan**. The fixture deliberately clips a Persian button in Firefox at 375–412px. The two adjacent widths pass. The footer has a separate overflow across browsers.

![Inspecting the clipped Persian button in Firefox with the element outline and computed CSS](docs/reproduced.png)

- **Reproduce bug** loads a fresh page at a sampled width. A new load can differ from resizing a running page.
- **Inspect element** highlights the suspect and shows computed CSS next to a screenshot.
- **Generate test** saves a standalone Playwright check. In a project with Playwright and the selected engine installed, run `node repro-regression.cjs`. Exit 0 means the sampled check passed, 1 indicates a regression, and 2 indicates an incomplete run such as a missing selector. If the URL had a query or fragment, set `REPRO_URL` at runtime. Review paths and selectors before sharing. Demo checks embed the demo fixture.

The finder opens the selected view's entry URL in clean sessions with a fixed 844px height, reduced motion and UTC. It blocks service workers and requests other than GET, HEAD and OPTIONS. Use only trusted pages you have permission to test. Pages that require a login, POST requests or navigation to another origin may render differently. The locale influences browser preferences. The report includes the actual DOM language and text direction. It cannot translate a page or reproduce physical devices.

Up to 600 widths per browser and locale are measured. Profile counts refer to matching selectors at the first affected width and exclude missing measurements. A step larger than 1 leaves gaps. Dynamic content, clipping by design, shadow roots and embedded frames need manual review.

## Automation

    npm test
    npm run integration
    npm run build
    npm run smoke
    npm run cli -- demo --scan 350:425:1
    npm run cli -- ./repro.json --replay --format json --fail
    npm run extensions
    npm run demo

CLI output supports JSON, Markdown and HTML. JSON includes raw scan and replay results. Exit codes: 0 completed, 1 load failure or findings with --fail, 2 invalid configuration or runtime failure. Use a URL or reviewed recipe for an authorized target only.

The smoke test writes real screenshots to release/. The demo command requires FFmpeg and renders a silent walkthrough from those screenshots. On a headless Linux machine use xvfb-run -a npm run smoke. Extract release/Repro-chrome.zip or release/Repro-firefox.zip and load it via the browser's developer extension screen. Open in Repro needs the installed desktop protocol handler.

## Publishing

The release workflow verifies the test suite, packages the native application, runs the packaged smoke test, and publishes tag builds only after all three jobs pass. The scripts use unsigned builds. Tagged builds target x64. For a separate native Apple Silicon build, enable the Apple Silicon option in the manual workflow on main.

See [architecture and privacy](docs/architecture.md) and [verification guide](docs/verification.md).
