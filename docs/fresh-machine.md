# Fresh Machine

Run a single clean local Chromium capture alongside a new GitHub-hosted runner. The runner starts the installed Chrome with a temporary profile. No VM, Docker service, tunnel or background server is installed on your computer. The local capture uses one short-lived browser, even if your normal workspace has three views.

## Try it

1. On the home screen open **Fresh Machine**. Leave the entry as `demo` and choose **Preview here**. At 390 × 844 the example footer overflows by 70 px. This works without GitHub.
2. For a second OS, fork Repro, enable GitHub Actions on the fork and return to the setup screen. The demo workflow is included. Select Linux, Windows or macOS. The screen size setting changes the viewport only.
3. Enter your fork as `owner/repository` and a fine-grained GitHub token restricted to that repository with **Contents** read and **Actions** read and write. Only run workflows you trust. Repro remembers the repository name. The token is used by the desktop client for this request and is never included in workflow inputs or reports.
4. Review the disclosure and select **Compare on GitHub**. The local result appears while the job runs. GitHub stores the remote screenshot and metrics in a workflow artifact for one day. Anyone with artifact access can see them, including signed-in users of public repositories. Logs and commit history have their own retention periods. A private repository is preferable for internal work.

## Use your own project

Change the entry and open **Set up your repository once → Save workflow**. Review and commit that file at `.github/workflows/repro-fresh.yml` on the default branch of a repository you control, then enable Actions. The generated file contains the configured page in reversible Base64. Keep secrets out of the path. Repro checks the file before dispatch, so regenerate it if you change the entry or update the probe. Never overwrite an unrelated workflow.

- **Deployed page** — Use a public HTTPS URL on port 443 with a public IPv4 address. This workflow does not check out the repository. Query strings, fragments, embedded credentials, IP literals and private destinations are rejected. Use the canonical URL after any change of origin.
- **Local project** — Use HTTP on localhost or 127.0.0.1 with a port from 1024 through 65535. Start the local server yourself. On the runner, the workflow checks out the default branch, runs `npm ci` in the project root, starts `npm run repro:serve` with `PORT` set to the configured port, and waits up to a minute. For example, a Vite project using port 5173 can define `"repro:serve": "vite --host 127.0.0.1 --port 5173 --strictPort"` in its npm scripts and use `http://127.0.0.1:5173/`. Commit the lockfile. Local edits, local databases and private environment variables do not follow the project. The remote copy requires a trusted, self-contained build.

## Understand the comparison

The comparison uses one first-load sample per side, en-US, UTC, DPR 1 and reduced motion. Each side reports the actual OS family, browser version, HTTP status, width overflow, clipped controls, JS exceptions and network failures. Review both screenshots. Matching numbers do not prove the pages are identical. Differences can also come from the Chrome version, dynamic data, fonts or source revision. OS images have preinstalled tools. They do not reproduce a particular user's hardware or reset server-side state.

The browser probe permits same-origin GET, HEAD and OPTIONS, blocks service workers and WebSockets, and does not interact with the page. Third-party fonts, APIs, authentication, redirects and POST-driven apps may produce partial results. Failed or unavailable captures are kept separate from successful ones. Only use authorized targets. These browser policies do not sandbox npm scripts.

The queue label comes from GitHub job timestamps. Capture duration includes browser startup, page load and screenshot. Runner setup, builds, uploads and polling add time. Queue times vary. The desktop client stops waiting after 12 minutes. Check GitHub Actions for a job that may still be queued or running. The workflow is limited to six minutes on a runner. Stop requests cancellation when the run ID is known. If stopped before that or disconnected, check the Actions tab. GitHub usage, availability and organization policies apply.

[Hosted runners](https://docs.github.com/en/actions/concepts/runners/github-hosted-runners) · [Token permissions](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event) · [Billing](https://docs.github.com/en/actions/concepts/billing-and-usage)
