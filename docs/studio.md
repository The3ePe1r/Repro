# Repro Studio

[راهنمای فارسی](studio-fa.md)

Choose **Explore demo**, or open a local or deployed page you have permission to test. Select a view and click **Studio** in the toolbar. The top bar shows the source engine, dimensions and locale.

[Bug Capture & Studio → Debug · راهنمای ابزارهای جدید](experiments.md)

## Compare a button across browsers

1. In **Layout X-Ray**, choose another engine and click **Compare browsers**. Pick a box in the screenshot or filter the list by a selector, `grid` or `flex`.
2. Inspect padding in teal and margins in orange. Violet outlines mark the rendered child boxes of a grid or flex container. Pink dashes show the matched box in the other browser. Switch engines to view either screenshot. Δ X and Δ Y are the second position minus the first, in CSS pixels.
3. Open **Ghost Overlay**. Drag the slider in **Blend** to change opacity or **Split** to move the boundary.
4. Open **DOM Diff** and filter for `width`, `padding`, `changed`, `added` or a selector. Bounding box width and height appear as `w` and `h`. Expand a row to see the old and new measurements. The three tools share a capture pair until you rerun or change the comparison.

![Layout X-Ray highlighting a flex header](studio.png)

For a reproducible difference, set the demo phone locale to Persian (fa-IR), width to 390 px and engine to Chromium. Compare against Firefox and look up `#read-journal`. The Firefox button is deliberately narrow. [Test a fix and export a patch](fixes.md).

**Coverage.** The capture uses the main document and viewport. Up to 700 elements are matched by ID or structural selector. The diff checks tag, parent, index, geometry and selected computed styles. Content changes, generated IDs and sibling insertion can create misleading matches. Overlays approximate transformed or overlapping boxes. Off-screen elements can appear in the list. The diff does not compare input values, text content, shadow roots or iframe documents.

## Check controls and content

- **State Inspector** takes a unique CSS selector. Try `main button` in the demo. Choose hover, focus, active or disabled and run the check. Compare the two screenshots and computed styles. Active holds the pointer down until the temporary context closes. Disabled sets the native property on a supported control. Check the state match result, especially on custom controls and pages with transitions.
- **Stress Test** runs one scenario on a new page. Try long or empty text, broken image sources, serif or monospace fonts, large text, Persian sample text or RTL. Check the before and after screenshots and the findings. The image scenario targets HTML images. Backgrounds and generated content can be unaffected.

## Trace a problem back to an interaction

1. Choose **Time Travel → Start capture**. Stay in the selected view. In the demo, click **Read the journal** followed by **Try error**.
2. Click **Recording → Stop capture**. Use the slider, arrows or play button. **First new issue** jumps to the earliest retained change in detected issues. Look for the demo JavaScript error.
3. Choose **Clear frames** to erase the recording. Starting over replaces it. Leaving the workspace also clears it.

Snapshots are sampled after supported actions such as clicks, keyboard input, scrolling, resizing and replay. Repro stores the last 60 frames within a 24 MiB encoded-image budget in memory. Each frame can include horizontal overflow, clipping, broken images and up to 12 script or request errors since the last capture. A delayed error can appear with a later interaction. Rapid actions may share a visual state. The viewer revisits snapshots without rolling back live JavaScript or server state.

**Privacy.** Use a test account. Input, textarea, editable and `[data-repro-mask]` regions are masked in Studio screenshots. Other content, selectors and error text may still be sensitive. Studio does not save the tape in the project or upload it. Recording a remote view still involves that view's provider.

## Measure browser performance

Choose **Performance Lab** and run one or three samples per engine. Runs are sequential. The table reports the median and available sample count per metric. Expand individual runs to check for missing measurements or blocked requests.

![Performance report showing sample counts for three browser engines](studio-performance.png)

Load, DOM readiness and first byte use Navigation Timing. Transfer size uses reported transfer bytes and may be partial for cached or cross-origin responses. Resource count comes from Resource Timing. DOM nodes count elements. FPS, the slow-frame count and worst interval use animation callbacks during about 1.1 seconds of scripted scrolling. A slow interval exceeds 33.34 ms. These are headless estimates affected by machine load. The tool does not measure OS CPU or RAM, GPU presentation or real-device frame drops. A dash means unavailable.

## Check internal pages

**Auto Explorer** follows links breadth first from the entry page. Set a page limit (up to 20) and a depth (up to three links). Depth zero checks only the entry page. Each page gets a fresh context and a layout, rule and accessibility audit. Expand page results to review findings and blocked requests. Incomplete checks need investigation. The built-in demo only links within the same document.

Run this on an authorized staging site. The explorer deduplicates paths, ignores fragments, queries, downloads and common action paths, restricts requests to the same origin, blocks redirects and limits requests per page. It never submits forms. Pages still run scripts and even a GET can change server state. Avoid production sites with side-effecting GETs. Third-party fonts and other external resources can be missing. Authentication, button-only routes and hash routers need separate checks.

## Session boundaries

For the tools above except Time Travel, Studio opens the selected view's entry URL in temporary local contexts with the same viewport, theme, locale, timezone and motion preference. It reuses local browser processes when possible and closes temporary contexts after use. Existing logins, navigation, device emulation, throttling and live DOM edits are not copied. Requests are limited to GET, HEAD and OPTIONS. Service workers and WebSockets are blocked. Studio jobs are cancellable and time out after 150 seconds.
