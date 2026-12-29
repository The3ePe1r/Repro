# Repro Bug Capture privacy policy

This policy covers the Repro Bug Capture browser extension for Chrome and Firefox, version 1.1.1.

## When you open the popup

The extension reads the active HTTP or HTTPS tab to prepare a frontend bug report. It uses temporary access to that tab and a packaged script. It does not monitor other tabs or run in the background.

The browser provides the tab URL. Repro excludes the query string and fragment from the displayed and exported address and rejects URLs with embedded credentials. The origin and path may still include names, account identifiers, tokens or internal addresses. Review them before exporting.

The profile contains the origin and path, browser engine family, viewport width and height, pixel ratio, browser locale, time zone, light or dark theme, touch support, reduced-motion preference, relative vertical scroll position and horizontal overflow. The extension does not capture page text, screenshots, cookies, form values or request bodies.

## Where the report goes

- **Copy capture** writes the displayed profile as JSON to your system clipboard. Your clipboard manager or operating system may retain or sync it. Replace or clear it when done.
- **Open in Repro** passes the profile to the application registered for the local `repro://` protocol. If a profile is unavailable, the popup indicates that only the address will be passed. Verify the handler before accepting the browser prompt. The browser, operating system or local logs may retain the link.
- If you then choose to recreate the view, the desktop app loads the address. The site and its resources receive normal browser requests. The desktop app has its own workspace and report storage.

The popup keeps its working data in memory and discards it when closed. The extension has no analytics, remote code or publisher-operated collection endpoint. It does not sell data, use it for advertising or send reports to the developer. Exported copies remain under the control of the destination you select. Remove copies from the clipboard, desktop workspace or any service where you shared them.

[Contact the maintainer](https://github.com/The3ePe1r/Repro/issues/new) for questions. Issues are public. Do not include private URLs, captures or credentials.
