import { useEffect, useRef, useState } from "react";
import { Check, Copy, FolderOpen, Puzzle, X } from "lucide-react";
import { api } from "./types";
import "./extension.css";
type Text = (en: string, fa: string) => string;
const browsers = {
  chrome: ["Chrome", "chrome://extensions"],
  edge: ["Edge", "edge://extensions"],
  firefox: ["Firefox", "about:debugging#/runtime/this-firefox"],
} as const;
type Browser = keyof typeof browsers;
type Prepared = { address: string; opened: boolean };

export function ExtensionSetup({
  t,
  close,
  prepared,
}: {
  t: Text;
  close: () => void;
  prepared: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [browser, choose] = useState<Browser>("chrome");
  const [result, ready] = useState<Prepared>();
  const [busy, wait] = useState(false);
  const [copied, mark] = useState(false);
  const [error, warn] = useState("");
  const firefox = browser === "firefox";
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  async function setup() {
    wait(true);
    warn("");
    ready(undefined);
    try {
      const folder = await api.call<Prepared>("extension-setup", { browser });
      ready(folder);
      prepared();
    } catch {
      warn(
        t(
          "Could not prepare the extension. Check write access or reinstall Repro.",
          "آماده‌سازی افزونه انجام نشد. دسترسی نوشتن رو بررسی کن یا ریپرو رو دوباره نصب کن.",
        ),
      );
    } finally {
      wait(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="bug-review ext-setup"
      onClose={close}
      aria-labelledby="ext-heading"
    >
      <section>
        <Puzzle />
        <h2 id="ext-heading">
          {t("Set up Bug Capture", "راه‌اندازی افزونهٔ Bug Capture")}
        </h2>
        <span />
        <button
          aria-label={t("Close setup", "بستن راهنما")}
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
      </section>
      <p>
        {t(
          "The files are bundled with Repro. Only you can enable the extension in your browser.",
          "فایل‌های افزونه همراه ریپرو هستن. فعال‌سازی در مرورگر با خودته.",
        )}
      </p>
      <section className="ext-tabs" dir="ltr">
        {(Object.keys(browsers) as Browser[]).map((k) => (
          <button
            key={k}
            disabled={busy}
            aria-pressed={k === browser}
            onClick={() => {
              if (browser !== k) {
                choose(k);
                ready(undefined);
                mark(false);
                warn("");
              }
            }}
          >
            {browsers[k][0]}
          </button>
        ))}
      </section>
      {firefox && (
        <p className="ext-warning">
          {t(
            "Firefox 142+ · Temporary installation. Repeat after restarting Firefox.",
            "فایرفاکس ۱۴۲ به بالا · نصب موقته و بعد از شروع دوبارهٔ فایرفاکس باید این مراحل رو تکرار کنی.",
          )}
        </p>
      )}
      <ol>
        <li>
          {t(
            "Prepare the extension in a local folder.",
            "فایل‌های افزونه رو در یک پوشهٔ محلی آماده کن.",
          )}
          <button className="primary" onClick={setup} disabled={busy}>
            <FolderOpen />
            {busy
              ? t("Preparing…", "در حال آماده‌سازی…")
              : result
                ? t("Reopen folder", "باز کردن دوبارهٔ پوشه")
                : t("Open extension folder", "باز کردن پوشهٔ افزونه")}
          </button>
          <div role="status">
            {result && (
              <>
                {!result.opened && (
                  <p>
                    {t(
                      "Open this location manually.",
                      "این مسیر رو دستی باز کن.",
                    )}
                  </p>
                )}
                <code dir="ltr">{result.address}</code>
              </>
            )}
          </div>
          {error && <p role="alert">{error}</p>}
        </li>
        <li>
          {t(
            "Paste this address into the selected browser.",
            "این آدرس رو توی مرورگر انتخابی وارد کن.",
          )}
          <section dir="ltr" className="ext-url">
            <code>{browsers[browser][1]}</code>
            <button
              onClick={async () => {
                try {
                  await api.call("extension-copy", { browser });
                  mark(true);
                } catch {
                  warn(
                    t(
                      "Select and copy the address manually.",
                      "آدرس رو دستی کپی کن.",
                    ),
                  );
                }
              }}
            >
              {copied ? <Check /> : <Copy />}
              {copied ? t("Copied", "کپی شد") : t("Copy address", "کپی آدرس")}
            </button>
          </section>
        </li>
        <li>
          {firefox
            ? t(
                "Choose Load Temporary Add-on and select manifest.json in the folder above.",
                "گزینهٔ Load Temporary Add-on رو بزن و فایل manifest.json رو از پوشهٔ بالا انتخاب کن.",
              )
            : t(
                "Turn on Developer mode, click Load unpacked and select the entire folder above.",
                "Developer mode رو روشن کن، Load unpacked رو بزن و کل پوشهٔ بالا رو انتخاب کن.",
              )}
        </li>
      </ol>
      <p>
        {t(
          "On a test page, click the extension or press Alt+Shift+U. Review the path before sharing. To remove it, use your browser’s extensions page.",
          "روی صفحهٔ تست، افزونه رو باز کن یا Alt+Shift+U بزن. قبل از اشتراک‌گذاری مسیر رو بررسی کن. برای حذف، به بخش افزونه‌های مرورگر برو.",
        )}
      </p>
    </dialog>
  );
}
