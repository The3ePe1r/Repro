# Debug tools on main

[Extension privacy policy](stores/privacy.md) · [Store information](stores/listing.md)

Use the desktop app and extension built from the same checkout. RC.8 installers predate these tools. After the [source setup](../README.md#build-from-source), run `npm run extensions`. Extract the matching ZIP in `release/`. In Chrome, enable Developer mode under Extensions and choose **Load unpacked**. In Firefox, open **about:debugging → This Firefox → Load Temporary Add-on** and pick the extracted manifest.

## Bug Capture

Click the extension icon or press **Alt+Shift+U** on a page you can test. Check the displayed path for private data. **Copy capture** and paste the JSON into **Bug Capture** on the Repro start screen. Choose **Review → Recreate view**. **Open in Repro** sends the same profile to a compatible installed desktop handler for review. If the profile is unavailable, the link sends only the address.

Repro uses its own engine build, viewport, pixel ratio, locale, timezone, theme, touch and motion settings. It restores relative scroll and reports the original horizontal overflow. The profile includes the origin and path. It omits queries, fragments, cookies, form data and login state. A URL path can still contain identifiers. The actual device, operating system and interaction history are not captured.

## Studio → Debug

Use authorized test sites and disposable test accounts. Even GET requests can change state.

- **API Mock Lab** matches one same-origin fetch/XHR method and exact path per live view, ignoring query strings. Try GET `/api/items` with malformed JSON. Apply the mock, reload the view and check the hit counter. Unmatched requests remain live. Remove the rule before continuing.
- **Source Detective** lists visible elements or accepts a unique CSS selector. Choose the project folder. Repro checks development metadata such as `data-repro-source="src/Card.tsx:42:5"` and ranks local matches for attributes, selectors and tags. These are leads. Dynamic classes and generated files may have no useful match. Click a match to open the location via the installed VS Code URL handler.
- **Auth Flow Lab** opens two isolated Firefox sessions. Sign in manually with different test accounts. Compare current screens or load the same path such as `/dashboard` and check a selector such as `#admin-tools`. Requests are real. External sign-in redirects and popups are unsupported. Screenshots may show account data. Clear the sessions when finished.
- **Memory Leak Hunter** opens a fresh page. Choose a unique, harmless button or summary outside a form. Compare the baseline with each click. All engines count live elements. Chromium adds JS heap after garbage collection, DOM nodes and event listeners. Repeat with a control before attributing growth to a leak.

![Memory samples after clicking a demo button five times](memory-lab.png)

<div dir="rtl">

## راهنمای فارسی

برای این ابزارها ریپرو رو از سورس اجرا کن. بعد از نصب وابستگی‌ها و مرورگرها با `npm ci` و `npm run browsers`، دستور `npm run extensions` رو بزن و برنامه رو با `npm start` باز کن. فایل ZIP مرورگرت رو از پوشهٔ release استخراج کن. توی کروم از بخش افزونه‌ها Developer mode و بعد Load unpacked رو بزن. توی فایرفاکس از about:debugging و بخش This Firefox فایل manifest.json رو به‌عنوان افزونهٔ موقت باز کن.

- **Bug Capture** رو روی صفحهٔ مشکل‌دار باز کن. اول مسیر رو برای اطلاعات خصوصی بررسی کن. با Copy capture گزارش رو کپی کن و توی صفحهٔ شروع ریپرو وارد کن. بعد از بررسی، نما رو بازسازی کن. کوکی، فرم، پارامترهای آدرس و وضعیت ورود منتقل نمی‌شن. ممکنه باگ به همین اطلاعات یا دستگاه اصلی وابسته باشه.
- برای چهار ابزار بعدی یه نما رو انتخاب کن و استودیو رو باز کن. توی **API Mock Lab** متد و مسیر دقیق مثل `/api/items` رو بده، خطای ۵۰۰ رو فعال کن و نما رو دوباره بارگذاری کن. شمارنده نشون می‌ده چند درخواست جواب آزمایشی گرفتن. بقیهٔ درخواست‌ها واقعی‌ان.
- توی **Source Detective** عنصر و پوشهٔ پروژه رو انتخاب کن. نتیجه‌های تخمینی رو بررسی کن و روی مورد دلخواه بزن تا فایل توی VS Code باز بشه.
- توی **Auth Flow Lab** توی دو پنجره با حساب‌های آزمایشی جدا وارد شو. یه مسیر مشترک رو مقایسه کن و بعد نشست‌ها رو ببند. ورود با انتقال به دامنهٔ دیگه پشتیبانی نمی‌شه.
- توی **Memory Leak Hunter** یه دکمهٔ بی‌خطر و تکرارپذیر رو انتخاب کن. رشد تعداد عناصر رو بعد از هر کلیک ببین. برای بررسی حافظهٔ جاوااسکریپت از کرومیوم استفاده کن. رشد حافظه به‌تنهایی نشتی رو ثابت نمی‌کنه.

</div>
