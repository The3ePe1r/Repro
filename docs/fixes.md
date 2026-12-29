[راهنمای فارسی](fixes-fa.md)

# From a clipped button to a tested change

## Try the included example

1. Open **Explore demo → Find bugs**. Include Firefox and Persian. Set the range to 374–413 px with a 1 px step, then choose **Run scan**.
2. On the result for `button#read-journal`, choose **Inspect element → CSS Detective**. At 375 px the Persian label gets clipped. The button has a fixed `width: 96px` inside a media query and a Firefox-specific feature check in [desktop/demo.html](../desktop/demo.html#L117).
3. Select that declaration and replace `96px` with `auto`. Choose **Test in 3 browsers**. Click a preview for a larger screenshot.
4. Look at **Clipping** and **Page overflow** separately. In the example below, Firefox clipping drops from 131 px to 0. Chromium and WebKit report **Rule inactive**. The footer still overflows by 85 px in all three engines. Fonts and measurements depend on the machine.
5. Check the relative file path, choose **Review Git Patch**, inspect the diff and **Save patch**. From the project root, run `git apply --check /path/to/repro-fix.patch`. Apply it with `git apply /path/to/repro-fix.patch` only after review. Rerun the scan including adjacent widths.

![Repro shows the matching CSS location and the three browser results after changing the width](sandbox.png)

## How to interpret the evidence

You can also open CSS Detective from the Elements inspector with a selector that matches exactly one element in the main document. Repro reloads the entry URL in a fresh session. It does not replay login, clicks or the current route of a single-page app. Use a directly accessible page or a fixture. The three previews start local browser processes on demand and close them afterwards. They share the chosen dimensions and locale. Some sites need more memory while all three run.

- Repro reads style blocks and same-origin stylesheets loaded with the page. It shows the served file, line and column. An inline base64 source map may supply an additional original location. Repro does not fetch arbitrary source map URLs.
- The ranking uses the drop in element clipping plus horizontal page overflow when a matching declaration is temporarily removed and then restored. Repro checks up to 1,800 eligible declarations and tries removal for the first 35 matches when unambiguous. A positive result is a lead. Review the screenshot for hidden content or changes elsewhere.
- Coverage is limited to supported layout properties and direct selector matches. Parent and inherited styles, runtime styles, cross-origin CSS, large bundles, frames, shadow trees and complex selectors can leave gaps. An empty list or a failed browser run gives no evidence that the layout works.
- **Fix Sandbox** supports one CSS value at a time and optional inner text or basic inline HTML. Scripts, event handlers and embedded resources are disallowed. Repro opens a new session per preview with service workers blocked, UTC, reduced motion and GET, HEAD or OPTIONS requests. Use only sites you are authorized to test.
- Patch export covers one selected CSS declaration in the served HTML or CSS. HTML experiments and temporary overrides have no direct source mapping. Build tools may change the file path or contents. In that case, make the equivalent edit in your original source. Check surrounding lines for sensitive data before sharing a patch. Repro never applies it automatically.

## Regression Radar and Bug Bisect

Expand **Regression Radar · Bug Bisect** on the finding and choose **Save workflow**. Review the file, then commit it as `.github/workflows/repro-radar.yml` in the project you control. Each workflow tracks one finding. Use different filenames for additional checks. Paths, selectors, browser settings and revision results can be visible in the repository and Actions logs. The original host, query and fragment are excluded.

The workflow runs project code, including dependency installation, on disposable GitHub-hosted Linux runners. Use only trusted branches and revisions. It requests read-only contents access, disables persisted checkout credentials and needs no Repro token. Actions minutes may incur charges. Keep the checkout disposable because the job resets it between revisions.

For a real project, each revision needs an npm lockfile and a `repro:serve` script. For example, a Vite project can use the following entry in its package scripts.

```json
"repro:serve": "vite --host 127.0.0.1 --port 4173 --strictPort"
```

The runner uses `npm ci`, then `npm run repro:serve` with `PORT=4173`. Serve the captured path without credentials, redirects or query parameters. For the built-in example it serves the checked-out `desktop/demo.html` directly.

**Radar** checks each new first-parent commit on a normal branch push against its parent as needed. A new branch or a manual run with blank inputs tests the tip. Rewritten histories may need a manual run. Results appear in the GitHub Actions summary.

| Result | Meaning |
| --- | --- |
| Clear | The selected check passed. |
| New | The finding reproduced and the parent passed. The job fails. |
| Existing | The same check failed on the parent. |
| Incomplete | Evidence is missing, for example after a selector change. Investigate before relying on the result. |

**Bisect** requires the workflow on the default branch. In **Actions → Repro Regression Radar → Run workflow**, enter a passing SHA in `good` and a failing SHA in `bad`. Both ends are checked first. Repro then narrows the first-parent history and reports the failing commit and its passing parent. This assumes a deterministic test and a single transition. Split histories with multiple fixes or reintroductions into smaller ranges. Runs are limited to 4,095 first-parent steps and 35 minutes. Installation or launch failures can stop the job early.

## Real Device Bridge · Android USB

This experimental path uses [Playwright Android](https://playwright.dev/docs/api/class-android) and Chrome on your authorized Android test device. It does not support iOS. Use a dedicated test profile. Launching the capture restarts Chrome and may send existing cookies, store history or interrupt open tabs.

1. Install [Android SDK Platform Tools](https://developer.android.com/tools/releases/platform-tools). Enable USB debugging, connect the phone, unlock it and approve the computer. Run `adb start-server` and verify the phone is authorized with `adb devices`. On non-rooted devices enable Chrome’s command-line flag for non-rooted devices if available.
2. For a development server on port 5173 you can use `adb reverse tcp:5173 tcp:5173` and open `http://127.0.0.1:5173/`. Otherwise use an authorized URL the phone can reach, without credentials, query or fragment.
3. On the home screen choose **Android USB → Find phones**. Select the intended device, verify the URL, approve the restart and select **Capture on Android**. ADB can also list emulators. Confirm which device you chose.
4. Review the screenshot, HTTP status, viewport, pixel ratio and findings. The capture restricts page requests to the same origin and GET, HEAD or OPTIONS, and blocks WebSockets. Third-party assets and interactive apps may look different. This is a one-page capture. Repeat discovery and consent for a new one.
5. Remove any temporary mapping with `adb reverse --remove tcp:5173` and disable USB debugging when finished.
