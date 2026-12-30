export const repo = "https://github.com/The3ePe1r/Repro";
export const version = "1.0.0-rc.10";
export const release = repo + "/releases/tag/v" + version;
export const files = [
  { name: "Windows", kind: "EXE", suffix: "win-x64.exe" },
  { name: "macOS", kind: "DMG · Intel", suffix: "mac-x64.dmg" },
  { name: "Linux", kind: "AppImage", suffix: "linux-x86_64.AppImage" },
  { name: "Linux", kind: "Debian", suffix: "linux-amd64.deb" },
].map((f) => ({
  ...f,
  url:
    repo +
    "/releases/download/v" +
    version +
    "/Repro-" +
    version +
    "-" +
    f.suffix,
}));

export const copy = {
  en: {
    title: "Repro — A browser lab for frontend developers",
    desc: "Compare browsers, reproduce layout bugs on a fresh machine, and export Playwright checks. An open-source desktop app for macOS, Windows and Linux.",
    features: "Features",
    how: "How it works",
    faq: "FAQ",
    docs: "Docs",
    menu: "Menu",
    close: "Close",
    github: "GitHub",
    badge: "Open source",
    hero: "Compare your site across browsers and operating systems. Spot layout bugs and turn them into Playwright tests.",
    download: "Download",
    downloadFor: "Download for",
    demo: "Watch demo",
    choose: "Other downloads",
    support: "Platforms and browser engines",
    alt: "A lime green retro computer with a pixel bug on the screen.",
    lab: "Inside Repro",
    labTitle: "One URL. Different answers.",
    tabs: [
      [
        "Compare browsers",
        "See Chromium, Firefox and WebKit side by side. Mirror a scroll or click, then zoom in on the view that behaves differently.",
      ],
      [
        "Find bugs",
        "Scan a range of widths and languages. Repro groups failures by element, shows its computed CSS and exports a Playwright test.",
      ],
      [
        "Test a CSS fix",
        "Find the rule clipping a label, change its width and see all three browsers update. Review the Git patch before touching your code.",
      ],
      [
        "Repro Studio",
        "Overlay two browsers at the same width, inspect grid and flex spacing, or step through a recording to see when a layout first broke.",
      ],
      [
        "Fresh Machine",
        "Compare a clean local session with Chrome on a temporary GitHub runner. Here, the very same headline fits on one line on Windows and wraps on Linux.",
      ],
    ],
    pictures: [
      "Repro workspace showing a phone, tablet and desktop side by side.",
      "Firefox highlights clipped Persian text in a 375px viewport.",
      "Fix Sandbox shows Firefox clipping drop to zero after changing a button’s width to auto.",
      "Layout X-Ray highlights the flex header and its spacing in Chromium and Firefox.",
      "Local Linux and remote Windows captures show different line breaks.",
    ],
    expand: "Enlarge screenshot",
    walk: "Workflow",
    stepsTitle: "From report to repeatable test.",
    steps: [
      [
        "Open a project",
        "Paste a local or deployed URL. Start with the included demo if you just want to explore.",
      ],
      [
        "Reproduce the issue",
        "Choose the browsers, languages and widths to check. Reopen a finding in a clean session to verify it.",
      ],
      [
        "Keep the fix working",
        "Inspect the highlighted element, save the generated Playwright check and run it again after your fix.",
      ],
    ],
    caption:
      "Follow a Persian text clipping bug in Firefox, from the first scan to the exact button and its CSS.",
    faqTitle: "Before you install.",
    questions: [
      [
        "Is Repro free?",
        "Yes. The desktop app is open source under the MIT license. Optional cloud services use your own account and may have usage fees.",
      ],
      [
        "Do I need a browser extension?",
        "No. Bug Capture is optional and included with the app. Choose Set up extension on the welcome screen or in Preferences. Repro copies the local path and opens your browser. Chrome and Edge show a guide for Load unpacked. In Firefox 142+, choose Load Temporary Add-on and paste the file path. Repeat after restarting Firefox.",
      ],
      [
        "Do I need to upload my code?",
        "Local testing needs no Repro account or source upload. Use only sites you’re allowed to test. For a localhost comparison on GitHub, the remote machine starts the committed version of your project.",
      ],
      [
        "Can I catch the same bug after a push?",
        "Save Regression Radar for a finding and commit the workflow to your trusted project. GitHub Actions checks new commits. Give Bug Bisect a passing and a failing revision to narrow down when the bug appeared.",
      ],
      [
        "Can I test on my phone?",
        "Android USB is experimental. It uses ADB to capture one page on your authorized Android device. It restarts Chrome and may use existing cookies. Desktop previews simulate screen sizes. iOS devices aren’t supported.",
      ],
      [
        "What does Fresh Machine send to GitHub?",
        "It runs your configured workflow with a run identifier, OS and viewport preset. The remote screenshot and metrics are stored as an artifact for one day. Public repositories expose these reports. Local cookies and logins stay on your computer. Queue times vary. Repro stops waiting after 12 minutes.",
      ],
      [
        "Which installer should I use?",
        "Choose a Windows x64 EXE, macOS Intel DMG, or Linux x64 AppImage or Debian package. These are unsigned release candidates. Check SHA256SUMS on GitHub before installing.",
      ],
    ],
    start: "Get Repro",
    get: "Test your first page.",
    build: "Unsigned x64 release candidate",
    checks: "Verify downloads",
    source: "Source code",
    back: "Back to top",
    video: "Repro demo",
    studioDoc: "studio.md",
    studioGuide: "Explore all eight Studio tools",
    fixDoc: "fixes.md",
    fixGuide: "CSS Detective and Fix Sandbox",
    details: "Fresh Machine setup",
  },
  fa: {
    title: "ریپرو | آزمایشگاه مرورگر برای توسعه‌دهندگان فرانت‌اند",
    desc: "سایتت را روی چند مرورگر و یک سیستم‌عامل جدا امتحان کن، باگ‌های چیدمان را بازتولید کن و تست Playwright بگیر.",
    features: "امکانات",
    how: "چطور کار می‌کند؟",
    faq: "پرسش‌های رایج",
    docs: "مستندات",
    menu: "منو",
    close: "بستن",
    github: "گیت‌هاب",
    badge: "متن‌باز",
    hero: "سایتت رو توی مرورگرها و سیستم‌عامل‌های مختلف مقایسه کن، باگ‌های چیدمان رو پیدا کن و براشون تست Playwright بساز.",
    download: "دانلود ریپرو",
    downloadFor: "دانلود برای",
    demo: "تماشای دمو",
    choose: "نسخه‌های دیگر",
    support: "سیستم‌عامل‌ها و موتورهای مرورگر",
    alt: "کامپیوتر سبز قدیمی با تصویر یک حشرهٔ پیکسلی روی نمایشگر",
    lab: "داخل ریپرو",
    labTitle: "یک آدرس، چند نتیجهٔ متفاوت",
    tabs: [
      [
        "مقایسهٔ مرورگرها",
        "سایتت رو در Chromium، Firefox و WebKit کنار هم ببین. کلیک و اسکرول رو همگام کن و روی نمایی که متفاوت رفتار می‌کنه زوم کن.",
      ],
      [
        "کشف باگ",
        "چند عرض صفحه و زبان رو با هم بررسی کن. ریپرو خطاهای هر عنصر رو گروه‌بندی می‌کنه، CSS رو نشون می‌ده و تست Playwright می‌سازه.",
      ],
      [
        "امتحان تغییر CSS",
        "ببین کدوم قانون CSS متن دکمه رو بریده. عرضش رو تغییر بده و نتیجه رو توی سه مرورگر ببین. قبل از دست زدن به کدت، پچ گیت رو بررسی کن.",
      ],
      [
        "استودیوی ریپرو",
        "تصویر دو مرورگر رو در یک عرض روی هم بنداز، فاصله‌های گرید و فلکس رو ببین یا فریم‌های ضبط‌شده رو عقب ببر تا بفهمی چیدمان کجا به هم ریخته.",
      ],
      [
        "فِرِش ماشین",
        "سایتت رو توی مرورگر خودت و روی یه سیستم جدا در گیت‌هاب مقایسه کن. توی این نمونه، همون تیتر روی ویندوز یک خطه و روی لینوکس دو خط.",
      ],
    ],
    pictures: [
      "مقایسهٔ نمای موبایل، تبلت و دسکتاپ در ریپرو",
      "متن فارسی بریده‌شده روی دکمه در عرض ۳۷۵ پیکسل فایرفاکس",
      "رفع بریدگی متن دکمه در فایرفاکس با تغییر عرض به auto در Fix Sandbox",
      "نمایش فاصله‌های هدر فلکس و مقایسهٔ موقعیتش در کرومیوم و فایرفاکس",
      "تفاوت شکست خط تیتر در لینوکس و ویندوز",
    ],
    expand: "بزرگ‌نمایی تصویر",
    walk: "مراحل کار",
    stepsTitle: "از گزارش باگ تا تست تکرارپذیر",
    steps: [
      [
        "پروژه رو باز کن",
        "آدرس لوکال یا سایت منتشرشده رو وارد کن. اگه فقط می‌خوای برنامه رو امتحان کنی، از دموی داخل ریپرو شروع کن.",
      ],
      [
        "مشکل رو بازتولید کن",
        "مرورگرها، زبان‌ها و بازهٔ عرض رو انتخاب کن. نتیجه رو توی یه نشست جدید باز کن تا مطمئن شی مشکل تکرار می‌شه.",
      ],
      [
        "برای باگ تست بساز",
        "عنصر مشخص‌شده رو بررسی کن و تست Playwright رو ذخیره کن. بعد از اصلاح کد، دوباره تست بگیر.",
      ],
    ],
    caption:
      "بریدگی متن فارسی در فایرفاکس رو از اولین اسکن تا پیدا کردن دکمه و بررسی CSS دنبال کن.",
    faqTitle: "قبل از نصب",
    questions: [
      [
        "ریپرو رایگانه؟",
        "بله. برنامهٔ دسکتاپ با مجوز MIT متن‌بازه. سرویس‌های ابری اختیاری با حساب خودت کار می‌کنن و ممکنه هزینه داشته باشن.",
      ],
      [
        "باید کدم رو آپلود کنم؟",
        "برای تست روی دستگاه خودت به حساب ریپرو یا آپلود سورس نیاز نداری. فقط سایت‌هایی رو تست کن که اجازه داری. برای مقایسهٔ لوکال با گیت‌هاب، سیستم دوم نسخه‌ای رو اجرا می‌کنه که توی مخزن ثبت کردی.",
      ],
      [
        "باید افزونهٔ مرورگر نصب کنم؟",
        "اختیاریه. افزونهٔ Bug Capture همراه برنامه‌ست. از صفحهٔ شروع یا تنظیمات، «راه‌اندازی افزونه» رو بزن. ریپرو مسیر رو کپی می‌کنه و مرورگر رو باز می‌کنه. توی کروم و اج راهنمای Load unpacked رو می‌بینی. توی فایرفاکس ۱۴۲ به بالا Load Temporary Add-on رو بزن و مسیر فایل رو بچسبون. نصب فایرفاکس موقته.",
      ],
      [
        "اگه باگ دوباره برگرده، چطور متوجه بشم؟",
        "برای باگی که پیدا کردی فایل Regression Radar رو ذخیره و توی مخزن مورداعتمادت کامیت کن. گیت‌هاب کامیت‌های جدید رو بررسی می‌کنه. با دادن یه کامیت سالم و یه کامیت خراب به Bug Bisect می‌تونی پیدا کنی مشکل از کجا شروع شده.",
      ],
      [
        "می‌تونم روی گوشی واقعی هم تست کنم؟",
        "نمای موبایل روی دسکتاپ فقط اندازهٔ صفحه رو شبیه‌سازی می‌کنه. با قابلیت آزمایشی اتصال اندروید و ADB می‌تونی یه صفحه رو روی گوشی خودت ثبت کنی. کروم با تأییدت دوباره اجرا می‌شه و ممکنه از کوکی‌های قبلی استفاده کنه. فعلاً از iOS پشتیبانی نمی‌شه.",
      ],
      [
        "فِرِش ماشین چه اطلاعاتی به گیت‌هاب می‌فرسته؟",
        "گردش کار مخزن با شناسهٔ اجرا، سیستم‌عامل و اندازهٔ صفحه شروع می‌شه. گیت‌هاب تصویر و آمار اجرای دوم رو یک روز نگه می‌داره. گزارش مخزن عمومی قابل مشاهده است. کوکی و اطلاعات ورودت روی دستگاه خودت می‌مونه. زمان انتظار توی صف متغیره و ریپرو بعد از ۱۲ دقیقه دیگه منتظر نمی‌مونه.",
      ],
      [
        "کدوم نسخه رو نصب کنم؟",
        "برای ویندوز فایل EXE، برای مک اینتل DMG و برای لینوکس AppImage یا بستهٔ دبیان رو بگیر. همهٔ نسخه‌ها x64، پیش‌انتشار و بدون امضای دیجیتال هستن. قبل از نصب فایل رو با SHA256SUMS گیت‌هاب بررسی کن.",
      ],
    ],
    start: "دانلود ریپرو",
    get: "اولین صفحه‌ات رو تست کن",
    build: "پیش‌انتشار x64 بدون امضای دیجیتال",
    checks: "بررسی فایل‌های دانلود",
    source: "کد منبع",
    back: "بازگشت به بالا",
    video: "دموی ریپرو",
    studioDoc: "studio-fa.md",
    studioGuide: "راهنمای هشت ابزار استودیو",
    fixDoc: "fixes-fa.md",
    fixGuide: "راهنمای بررسی و اصلاح CSS",
    details: "راهنمای فِرِش ماشین",
  },
};
