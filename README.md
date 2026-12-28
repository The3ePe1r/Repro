# Repro

A local desktop browser lab for finding frontend bugs that depend on the environment. Compare three rendering engines, sweep viewport widths, capture a baseline, and replay interactions with test data.

![Repro showing a layout bug across Chromium, Firefox and WebKit](docs/workspace.jpg)

[Watch the 16-second demo](https://github.com/The3ePe1r/Repro/raw/refs/heads/main/docs/demo.mp4) · [Build status](https://github.com/The3ePe1r/Repro/actions) · [Releases](https://github.com/The3ePe1r/Repro/releases)

**Release candidate.** Windows, macOS and Linux have native build jobs. Check the latest successful jobs before depending on a particular platform. The MIT license covers the project source. Browser binaries and dependencies retain their own licenses.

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

The release workflow verifies the test suite, packages the native application, runs the packaged smoke test, and publishes tag builds only after all three jobs pass. The scripts use unsigned builds.

See [architecture and privacy](docs/architecture.md) and [verification guide](docs/verification.md).
