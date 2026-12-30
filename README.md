<div align="center">

<img src="docs/repro-banner.svg" alt="Repro — See what users see. Open-source local browser lab." width="100%">

<br>

**One URL. Every breakpoint.**

A desktop browser lab for finding, reproducing, and understanding frontend bugs across real browser engines and viewport sizes.

[![MIT license](https://img.shields.io/github/license/The3ePe1r/Repro?style=flat-square&color=bcf77f&label=License)](LICENSE)
[![Release](https://img.shields.io/github/v/release/The3ePe1r/Repro?include_prereleases&style=flat-square&color=bcf77f&label=Release)](https://github.com/The3ePe1r/Repro/releases)
[![Build and verify](https://github.com/The3ePe1r/Repro/actions/workflows/release.yml/badge.svg)](https://github.com/The3ePe1r/Repro/actions/workflows/release.yml)
[![Stars](https://img.shields.io/github/stars/The3ePe1r/Repro?style=flat-square&color=bcf77f)](https://github.com/The3ePe1r/Repro/stargazers)

[**Download Repro**](https://github.com/The3ePe1r/Repro/releases) · [**Watch the product demo →**](https://repro-delta.vercel.app/assets/product-demo-D7YdWgbW.mp4) · [Website](https://repro-delta.vercel.app/?lang=en) · [فارسی](https://repro-delta.vercel.app/?lang=fa)

</div>

---

## See the problem, not just the symptoms

A layout can look perfect in your browser and break on someone else's device. Repro brings the environments together so you can find the difference, reproduce it, and turn it into a regression test.

<a href="https://repro-delta.vercel.app/assets/product-demo-D7YdWgbW.mp4"><img src="docs/workspace.jpg" alt="Actual Repro workspace comparing Chromium, Firefox and WebKit" width="100%"></a>

<sub>Real application workspace. Click the screenshot to watch the 84-second product demo.</sub>

## What you can do

| | Feature | Why it matters |
| :---: | --- | --- |
| 🌐 | **Browser lab** | Compare Chromium, Firefox and WebKit side by side; change viewport, locale, theme and environment. |
| ↔️ | **Mirror mode** | Replay supported interactions across views while keeping protected and unmatched elements local. |
| 📏 | **Breakpoint Hunter** | Sweep widths to pinpoint where layout overflow appears. |
| 🔎 | **Bug Finder + Inspector** | Find clipped controls, reproduce a finding in a clean session and inspect computed CSS. |
| 🔬 | **[CSS Detective + Fix Sandbox](docs/fixes.md)** | Rank matching rules by measured impact, try CSS or inline HTML in three engines and export a CSS patch. |
| 🔁 | **[Regression Radar + Bug Bisect](docs/fixes.md#regression-radar-and-bug-bisect)** | Save a GitHub Actions check for a finding and trace it to a failing commit. |
| 📱 | **[Real Device Bridge](docs/fixes.md#real-device-bridge--android-usb)** | Capture Chrome on an authorized Android test device over ADB (experimental). |
| ♿ | **Accessibility** | Surface accessibility findings alongside layout problems. |
| 🎛️ | **Network & Chaos Mode** | Simulate offline, delays, request failures and content stress. |
| ⏺️ | **Record & Replay** | Record supported interactions and rerun scenarios. |
| 🖼️ | **Visual comparison** | Save baselines and compare screenshots, overlays and pixel differences. |
| 📊 | **Console, network & timeline** | Investigate events and request details in the same workspace. |
| 📦 | **Reports & Playwright** | Export evidence, portable recipes and executable regression checks. |
| 🧪 | **Fresh Machine** | Compare a local clean browser with Chrome on a disposable GitHub runner. |

## Repro Studio

Select a view and open **Studio**. Compare the same viewport in two engines with **Layout X-Ray**, **Ghost Overlay** and **DOM Diff**. Try control states in **State Inspector**, change content in **Stress Test** or trace an interaction with **Time Travel**. Use **Performance Lab** for loading and scroll samples or **Auto Explorer** for bounded same-origin page checks.

[![Repro Studio comparing a flex header in Chromium and Firefox](docs/studio.png)](docs/studio.md)

[Studio walkthrough and limits](docs/studio.md) · [راهنمای فارسی استودیو](docs/studio-fa.md)

### Bug Capture and debugging tools

**Bug Capture** brings a browser profile into Repro for review. In **Studio → Debug**, use **API Mock Lab** to test failure states, **Source Detective** to jump to likely local source lines, **Auth Flow Lab** to compare two signed-in roles, and **Memory Leak Hunter** to track growth across repeated clicks.

Starting with RC.9, the desktop app bundles the optional extension. Choose **Set up extension** on the welcome screen or in **Preferences**. Chrome and Edge require manual activation. Firefox installation is temporary. [Setup, examples and limits · راهنمای فارسی](docs/experiments.md)

## Get Repro

| Platform | Native package |
| --- | --- |
| Windows | `.exe` |
| macOS | `.dmg` |
| Linux | `.AppImage`, `.deb` |

**[View available downloads →](https://github.com/The3ePe1r/Repro/releases)**

> [!NOTE]
> Repro is a release candidate. Native packages are unsigned; check the successful build jobs, verify `SHA256SUMS`, and respect OS security warnings. Tagged builds target x64; a separate Apple Silicon build can be requested through the manual workflow.

### Build from source

Requirements: Node.js 24, npm, a graphical session, and sufficient disk space for Electron and the browser binaries.

```bash
git clone https://github.com/The3ePe1r/Repro.git
cd Repro
npm ci
npm run browsers
npm start
```

On Linux, install Playwright's system dependencies first with `npx playwright install-deps`. Use `npm run pack` for an unpacked build or `npm run dist` for native installers on the destination OS.

## Try it in five steps

1. **Explore demo.** The first card should report horizontal overflow at 390px.
2. **Find the breakpoint.** Open Breakpoints and scan 350–425px with a 1px step. Select a result to resize and highlight it.
3. **Mirror the interaction.** Scroll the phone or click the journal button and observe the other views.
4. **Compare the difference.** Save a baseline in Compare, apply Simulate → RTL, compare and reset.
5. **Keep the evidence.** Inspect the page, open Reports, export a recipe or generate a Playwright check. Press Ctrl/Cmd K for commands.

## Find a real browser-specific bug

Open **Explore demo → Find bugs**, keep all engines and both locales selected, set the range to **374–413** with step **1**, and run the scan. The included fixture deliberately clips a Persian button in Firefox at 375–412px; the adjacent widths pass. The footer has a separate overflow across browsers.

<img src="docs/reproduced.png" alt="Repro inspecting a clipped Persian button in Firefox, with highlighted element and computed CSS" width="100%">

- **Reproduce bug** opens a fresh session at a sampled width.
- **Inspect element** highlights a suspect and displays computed CSS.
- **Generate test** exports a standalone Playwright regression check.

[Watch the bug-finding walkthrough →](https://github.com/The3ePe1r/Repro/raw/refs/heads/main/docs/find-bugs.mp4)

<details>
<summary><strong>Finder methodology and limitations</strong></summary>

The finder opens the selected view's entry URL in clean sessions with a fixed 844px height, reduced motion and UTC. It blocks service workers and requests other than GET, HEAD and OPTIONS. Authenticated pages, POST-dependent workflows and navigation to another origin may render differently. Locales influence browser preferences; the report records actual DOM language and direction. It does not translate pages or emulate physical devices.

Up to 600 widths per browser and locale are measured. Profile counts refer to matching selectors at the first affected width and exclude missing measurements. A step larger than 1 leaves gaps. Dynamic content, intentional clipping, shadow roots and embedded frames need manual review.

Run an exported test with `node repro-regression.cjs` in a project with Playwright and the selected browser installed. Exit 0 means pass, 1 regression, 2 incomplete run (for example a missing selector). Set `REPRO_URL` at runtime for URLs originally containing a query or fragment. Review paths and selectors before sharing. Demo checks embed the demo fixture.

</details>

## Try a fix in three browsers

After inspecting the clipped button, open **CSS Detective**, change `width: 96px` to `auto` and choose **Test in 3 browsers**. The Firefox label fits. The separate page overflow remains visible.

[![Fix Sandbox shows measured clipping and overflow in Chromium, Firefox and WebKit](docs/sandbox.png)](docs/fixes.md)

[Review the CSS patch, set up regression checks or connect an Android phone →](docs/fixes.md)

## Fresh Machine

Reproduce the same page in a clean local browser and Chrome on a disposable GitHub-hosted Linux, Windows or macOS runner. **Preview here** works without a GitHub account; remote comparison requires your own repository and matching workflow. Local projects run remotely from committed source.

<img src="docs/fresh-machine.png" alt="A real local Linux Chromium and remote Windows Chrome comparison at the same width" width="100%">

At 390px, “Grow a little slower.” wraps on Linux but fits on one line in [this Windows run](https://github.com/The3ePe1r/Repro/actions/runs/52350906427). Both report the same 70px footer overflow. That's why visual evidence matters even when the counts match.

[Setup, permissions and limitations →](docs/fresh-machine.md)

## Designed to stay out of your way

Focus a view, reorder cards, resize panels and switch tools without losing the other previews. The interface supports light and dark themes, English and Persian, and reduced motion. Live browser previews are sampled screenshots; their refresh rate depends on your device and capture time.

<details>
<summary><strong>Preview and motion controls</strong></summary>

Preview capture speeds up briefly during input, pauses for hidden views and waits for each pending capture before requesting another. Preferences → Reduce motion disables interface animations, and Repro honors OS settings too. Environments → Reduced motion tests the target page independently.

The older [motion study](https://github.com/The3ePe1r/Repro/raw/refs/heads/main/docs/motion.mp4) illustrates tab changes and focus mode with static preview captures sampled at 30 fps. For live interactions with the real app, watch the product demo linked above.

</details>

## Automation and development

```bash
npm test                        # Unit tests
npm run integration             # Browser and renderer integration
npm run build                   # TypeScript + production bundle
npm run smoke                   # Desktop UI smoke test
npm run cli -- demo --scan 350:425:1
npm run cli -- ./repro.json --replay --format json --fail
```

<details>
<summary><strong>CLI, extension builds and releases</strong></summary>

CLI output supports JSON, Markdown and HTML. JSON includes raw scan and replay results. Exit codes: 0 completed, 1 load failure or findings with `--fail`, 2 invalid configuration or runtime failure.

Use `npm run extensions` to build the Chrome and Firefox extension ZIPs. Extract and load via the browser's developer extension screen; Open in Repro needs the installed desktop protocol handler.

The smoke test writes screenshots into `release/`. `npm run demo` requires FFmpeg and renders a silent walkthrough from those screenshots. On a headless Linux machine, run `xvfb-run -a npm run smoke`.

The [release workflow](.github/workflows/release.yml) verifies tests, packages the native applications and runs packaged smoke tests before publishing a release. For Apple Silicon, enable the option in the manual workflow on main.

</details>

## Built with

Electron · React · TypeScript · Playwright · Vite

The [English and Persian website](site/) is a separate React application.

## Privacy and project status

Repro runs locally by default. No Repro account is required. Only test projects you have permission to access. Optional remote integrations require your own credentials and have separate permissions. Review screenshots, paths, selectors and reports before sharing them.

[Architecture & privacy](docs/architecture.md) · [Verification guide](docs/verification.md) · [Report an issue](https://github.com/The3ePe1r/Repro/issues)

## License

Repro's source is available under the [MIT License](LICENSE). Browser binaries and dependencies retain their respective licenses.

---

<div align="center">

**Build for the web people actually use.**

[Repository](https://github.com/The3ePe1r/Repro) · [Releases](https://github.com/The3ePe1r/Repro/releases) · [Website](https://repro-delta.vercel.app/)

</div>
