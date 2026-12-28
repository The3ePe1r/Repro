# Architecture and data boundaries

The Electron shell has a sandboxed renderer, isolated preload and main-frame IPC checks. Only the local application UI loads into the desktop renderer. A Playwright browser per engine owns one context per view. UI previews use JPEG snapshots with CSS-coordinate mapping. Changing the preview size never changes the measurement viewport. Preview performance depends on CPU and available memory. All headless browsers run locally unless the user explicitly selects BrowserStack.

The lab is shared by Electron and the CLI. Zod schemas bound the number of views, dimensions and step counts. The renderer is TypeScript. Chromium, Firefox and WebKit have different emulation support. WebKit is not branded Safari. Touch emulates input. Device pixel ratio is not physical hardware. CSS viewport width is preserved even for the phone profile. Browser version selection follows the pinned Playwright release.

## Privacy and authorized use

Use test accounts and authorized origins only. Each run resets browser sessions. A new workspace starts without persisted cookies. The initial URL is loaded in each view, including ordinary network activity and third-party subresources. Pages may perform changes even during initial load. Cross-origin navigation is restricted; popup windows are closed. Cross-origin frames, sign-in redirects and apps requiring service workers may not behave as in a normal browser. This tool is not a network sandbox.

Direct typing is local. Sync test field explicitly copies eligible standalone text and search fields with stable IDs. Avoid using passwords, payments or production data. Mirror and replay avoid forms and obvious destructive controls. Detection is heuristic and cannot guarantee that an arbitrary button is safe. Request mocking does not isolate a live server. Review imported steps, rule selectors, view URLs, permissions and files before use.

SQLite stores saved configurations, the most recent 60 inspections and baseline images in Electron userData. Screenshots, selectors, URL paths and page-authored text can reveal private details. Query strings and direct input values are removed from saved recipes. Do not share without review. Preferences can clear local history, workspaces and baselines. Exported files must be managed separately.

## Extending and sharing

Custom checks use declarative CSS rules with present, absent and visible expectations. They travel with the version 1 recipe. This extension model intentionally does not evaluate arbitrary JavaScript plugins. Importing a recipe opens its settings first. Review its scope before running. Scenario data is portable; backend state, user sessions and secrets are excluded. Scripts exported from the demo require a local demo server before playback.

GitHub, GitLab, Jira Cloud and Linear adapters send user-entered issue text only after opt-in. BrowserStack desktop and Android connections require the user's credentials and an eligible plan. Account integrations are optional. No Repro backend, remote telemetry or cloud credentials are required for local workflows.
