# Debug tools on main

[Extension privacy policy](stores/privacy.md) · [Store information](stores/listing.md)

## Set up the optional extension

Repro RC.9 and newer include Bug Capture. Choose **Set up extension** on the welcome screen or under **Preferences** or **Bug Capture**. Dismissing the suggestion hides it on future launches. Repro never edits your browser profile. No store account or separate download is needed.

1. In RC.10, choose a browser and press the green button. Repro prepares the local files, replaces the clipboard with the folder or manifest path, and launches the browser. Keep the extension folder in place.
2. **Chrome or Edge** opens a local guide. From the browser menu, go to **Extensions → Manage extensions**, turn on **Developer mode**, click **Load unpacked** and paste the folder path into the chooser. **Firefox 142+** opens **This Firefox**. Choose **Load Temporary Add-on**, paste the path to `manifest.json` and confirm. Repeat after restarting Firefox.
3. If the browser is missing, installed in an unusual location, or blocks opening the setup page, use **Open extension folder** and open the displayed address manually. Use **Copy path** again if needed. RC.9 only provides manual setup.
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

۱. از نسخهٔ RC.10 مرورگر رو انتخاب کن و دکمهٔ سبز رو بزن. ریپرو فایل‌ها رو آماده می‌کنه، مسیر پوشه یا فایل رو جای محتوای فعلی کلیپ‌بورد می‌ذاره و مرورگر رو باز می‌کنه.

۲. توی Chrome یا Edge راهنمای آفلاین باز می‌شه. از منوی مرورگر به Extensions و بعد Manage extensions برو. Developer mode رو روشن کن، Load unpacked رو بزن و مسیر پوشه رو بچسبون و تأیید کن. توی Firefox نسخهٔ ۱۴۲ به بالا، روی Load Temporary Add-on بزن و مسیر فایل manifest.json رو بچسبون. نصب فایرفاکس موقته و بعد از شروع دوبارهٔ مرورگر باید تکرارش کنی.

۳. اگه مرورگر باز نشد، از «باز کردن پوشهٔ افزونه» و آدرسی که ریپرو نشون می‌ده استفاده کن. با «کپی مسیر» می‌تونی مسیر نصب رو دوباره بگیری. پوشه رو جابه‌جا نکن.

برای به‌روزرسانی افزونه، پوشه رو دوباره از داخل ریپرو باز کن و توی بخش افزونه‌های مرورگر Reload رو بزن. حذف افزونه هم از همون بخش انجام می‌شه. بدون افزونه هم می‌تونی از ریپرو استفاده کنی.

![راهنمای راه‌اندازی فارسی](extension-setup-fa.png)

- **Bug Capture** رو روی صفحهٔ مشکل‌دار باز کن. اول مسیر رو برای اطلاعات خصوصی بررسی کن. با Copy capture گزارش رو کپی کن و توی صفحهٔ شروع ریپرو وارد کن. بعد از بررسی، نما رو بازسازی کن. کوکی، فرم، پارامترهای آدرس و وضعیت ورود منتقل نمی‌شن. ممکنه باگ به همین اطلاعات یا دستگاه اصلی وابسته باشه.
- برای چهار ابزار بعدی یه نما رو انتخاب کن و استودیو رو باز کن. توی **API Mock Lab** متد و مسیر دقیق مثل `/api/items` رو بده، خطای ۵۰۰ رو فعال کن و نما رو دوباره بارگذاری کن. شمارنده نشون می‌ده چند درخواست جواب آزمایشی گرفتن. بقیهٔ درخواست‌ها واقعی‌ان.
- توی **Source Detective** عنصر و پوشهٔ پروژه رو انتخاب کن. نتیجه‌های تخمینی رو بررسی کن و روی مورد دلخواه بزن تا فایل توی VS Code باز بشه.
- توی **Auth Flow Lab** توی دو پنجره با حساب‌های آزمایشی جدا وارد شو. یه مسیر مشترک رو مقایسه کن و بعد نشست‌ها رو ببند. ورود با انتقال به دامنهٔ دیگه پشتیبانی نمی‌شه.
- توی **Memory Leak Hunter** یه دکمهٔ بی‌خطر و تکرارپذیر رو انتخاب کن. رشد تعداد عناصر رو بعد از هر کلیک ببین. برای بررسی حافظهٔ جاوااسکریپت از کرومیوم استفاده کن. رشد حافظه به‌تنهایی نشتی رو ثابت نمی‌کنه.

</div>
