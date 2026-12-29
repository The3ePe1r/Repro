# Repro Bug Capture

[Chrome Developer Dashboard](https://chrome.google.com/webstore/devconsole) · [Firefox Developer Hub](https://addons.mozilla.org/developers/addon/submit/distribution) · [Privacy policy](https://github.com/The3ePe1r/Repro/blob/main/docs/stores/privacy.md) · [Support](https://github.com/The3ePe1r/Repro/issues)

## English listing

**Summary**

Capture a page’s viewport, scroll position and browser settings to help reproduce layout bugs in Repro.

**Description**

A teammate reports a broken layout. Which viewport, theme and scroll position were they using? Open Repro Bug Capture on the affected tab to see the details together.

1. Click the extension icon or use Alt+Shift+U.
2. Review the address and browser settings. Check for private information in the path.
3. Choose Copy capture to put the JSON report on your clipboard. Share it with your developer or paste it into Bug Capture in Repro.
4. With a compatible desktop installation, choose Open in Repro and review the profile before recreating the view.

The popup shows the engine family, viewport, pixel ratio, locale, time zone, theme, touch support, motion preference, scroll percentage and horizontal overflow. It excludes query strings, fragments, cookies and form values from the report.

Copying works independently. Recreating the view requires a desktop build that includes Bug Capture. The RC.8 installers do not support capture profiles. For now, use the source instructions at https://github.com/The3ePe1r/Repro#build-from-source and paste the JSON. A capture cannot restore login state, page history, the exact browser version or a physical device. Restricted pages and unsupported viewport sizes may prevent capture.

## متن فارسی معرفی

وقتی چیدمان صفحه روی سیستم هم‌تیمی‌ات به هم می‌ریزه، با Repro Bug Capture می‌تونه ابعاد صفحه، تم، زبان، موقعیت اسکرول و تنظیمات مرورگرش رو توی یک گزارش کپی کنه. قبل از اشتراک‌گذاری، مسیر صفحه رو برای اطلاعات خصوصی بررسی کن. کوکی، مقادیر فرم، پارامترهای آدرس و بخش بعد از # وارد گزارش نمی‌شن.

برای کپی کردن گزارش نیازی به برنامهٔ دسکتاپ نداری. برای بازسازی نما، گزارش رو در بخش Bug Capture نسخهٔ سورس ریپرو وارد کن. نصب‌کننده‌های RC.8 هنوز این قابلیت رو ندارن.

## Submission notes for the publisher

- Use the matching ZIP for each store. Select Developer Tools or Web Development, desktop only. The license is MIT. The supported popup language is English.
- Single purpose — export the current page's layout conditions for reproducing frontend bugs.
- **activeTab** grants temporary access to the tab the user explicitly invokes the extension on. The extension reads the tab URL to identify the affected page.
- **scripting** lets the bundled snapshot function read viewport and scroll measurements and browser preferences on that tab. No persistent host access, remote executable code, analytics or background worker.
- Disclose address and activity handling, including the page path, scroll and browser environment. Firefox declares browsingActivity and websiteActivity for local export. Review the actual store form and publisher certifications before submitting. The public policy URL is https://github.com/The3ePe1r/Repro/blob/main/docs/stores/privacy.md
- Upload the matching real browser screenshot, 128px icon and Chrome small promotional tile. The companion screenshots show the desktop source build. Avoid claiming RC.8 supports import.
- Use a publisher-owned contact address. Registration, identity checks and publisher agreements belong to the account holder. Do not copy keys or credentials into the repository.

## Reviewer steps

No login is needed. Use a normal HTTP(S) page, for example https://example.org/?test=1#section, and open the toolbar action. The popup should show https://example.org/ without the query or fragment. Click Copy capture, paste into a plain-text editor and compare the dimensions with the browser viewport. Inspect the bundled popup.js for all executable code. For optional desktop testing, follow https://github.com/The3ePe1r/Repro/blob/main/docs/experiments.md and import the JSON from the welcome screen. Direct opening requires the compatible local protocol handler.
