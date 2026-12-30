# Debug tools on main

[Extension privacy policy](stores/privacy.md) · [Store information](stores/listing.md)

## Set up the optional extension

Repro RC.9 and newer include Bug Capture. Choose **Set up extension** on the welcome screen or under **Preferences** or **Bug Capture**. Dismissing the suggestion hides it on future launches. Repro never edits your browser profile. No store account or separate download is needed.

1. Choose a browser, then **Open extension folder**. This prepares files in Repro’s local data directory. Keep this folder in place.
2. **Copy address** and paste it into that browser’s address bar.
3. For **Chrome** or **Edge**, turn on **Developer mode**, choose **Load unpacked** and select the whole folder. For **Firefox 142+**, select **Load Temporary Add-on** and choose the folder’s `manifest.json`. Firefox removes the temporary extension on restart.
4. Open an HTTP(S) test page and use the extension icon. If your browser administrator blocks local extensions, follow your organization’s policy. The desktop app also works without the extension.

After a Repro update, reopen the folder from setup to refresh the files and click **Reload** in the browser's extension manager. Remove Bug Capture there to uninstall it. Only enable unpacked extensions from sources you trust.

![Browser selection and instructions in Repro](extension-setup.png)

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

از نسخهٔ RC.9 فایل‌های افزونه همراه برنامه هستن. توی صفحهٔ شروع روی **راه‌اندازی افزونه** بزن. اگه پیشنهاد رو بستی، از تنظیمات یا **Bug Capture** دوباره به راهنما دسترسی داری.

۱. مرورگر رو انتخاب کن و **باز کردن پوشهٔ افزونه** رو بزن. پوشه رو جابه‌جا نکن.

۲. **کپی آدرس** رو بزن و آدرس رو توی همون مرورگر باز کن.

۳. توی Chrome یا Edge گزینهٔ Developer mode رو روشن کن، Load unpacked رو بزن و کل پوشه رو انتخاب کن. توی Firefox نسخهٔ ۱۴۲ به بالا، Load Temporary Add-on رو بزن و فایل manifest.json رو انتخاب کن. بعد از شروع دوبارهٔ فایرفاکس باید این مرحله رو تکرار کنی.

برای به‌روزرسانی افزونه، پوشه رو دوباره از داخل ریپرو باز کن و توی بخش افزونه‌های مرورگر Reload رو بزن. حذف افزونه هم از همون بخش انجام می‌شه. بدون افزونه هم می‌تونی از ریپرو استفاده کنی.

![راهنمای راه‌اندازی فارسی](extension-setup-fa.png)

- **Bug Capture** رو روی صفحهٔ مشکل‌دار باز کن. اول مسیر رو برای اطلاعات خصوصی بررسی کن. با Copy capture گزارش رو کپی کن و توی صفحهٔ شروع ریپرو وارد کن. بعد از بررسی، نما رو بازسازی کن. کوکی، فرم، پارامترهای آدرس و وضعیت ورود منتقل نمی‌شن. ممکنه باگ به همین اطلاعات یا دستگاه اصلی وابسته باشه.
- برای چهار ابزار بعدی یه نما رو انتخاب کن و استودیو رو باز کن. توی **API Mock Lab** متد و مسیر دقیق مثل `/api/items` رو بده، خطای ۵۰۰ رو فعال کن و نما رو دوباره بارگذاری کن. شمارنده نشون می‌ده چند درخواست جواب آزمایشی گرفتن. بقیهٔ درخواست‌ها واقعی‌ان.
- توی **Source Detective** عنصر و پوشهٔ پروژه رو انتخاب کن. نتیجه‌های تخمینی رو بررسی کن و روی مورد دلخواه بزن تا فایل توی VS Code باز بشه.
- توی **Auth Flow Lab** توی دو پنجره با حساب‌های آزمایشی جدا وارد شو. یه مسیر مشترک رو مقایسه کن و بعد نشست‌ها رو ببند. ورود با انتقال به دامنهٔ دیگه پشتیبانی نمی‌شه.
- توی **Memory Leak Hunter** یه دکمهٔ بی‌خطر و تکرارپذیر رو انتخاب کن. رشد تعداد عناصر رو بعد از هر کلیک ببین. برای بررسی حافظهٔ جاوااسکریپت از کرومیوم استفاده کن. رشد حافظه به‌تنهایی نشتی رو ثابت نمی‌کنه.

</div>
