import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, Check, Copy, FolderOpen, Puzzle, X } from "lucide-react";
import { api } from "./types";
import "./extension.css";

type Text = (en: string, fa: string) => string;
const browsers = {
  chrome: ["Chrome", "chrome://extensions"],
  edge: ["Edge", "edge://extensions"],
  firefox: ["Firefox", "about:debugging#/runtime/this-firefox"],
} as const;
type Browser = keyof typeof browsers;
type Prepared = {
  address: string;
  opened?: boolean;
  launched?: boolean;
  copied?: boolean;
};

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
  const [copied, mark] = useState<"page" | "path">();
  const [error, warn] = useState("");
  const firefox = browser === "firefox";
  const [name, url] = browsers[browser];
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  async function setup(launch: boolean) {
    wait(true);
    warn("");
    mark(undefined);
    ready(undefined);
    try {
      const folder = await api.call<Prepared>(
        launch ? "extension-launch" : "extension-setup",
        { browser, fa: document.documentElement.lang === "fa" },
      );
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
  function copyButton(kind: "page" | "path") {
    return (
      <button
        disabled={busy}
        onClick={async () => {
          try {
            await api.call("extension-copy", {
              browser,
              path: kind === "path",
            });
            mark(kind);
            warn("");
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
        {copied === kind ? <Check /> : <Copy />}
        {copied === kind
          ? t("Copied", "کپی شد")
          : kind === "page"
            ? t("Copy address", "کپی آدرس")
            : t("Copy path", "کپی مسیر")}
      </button>
    );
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
          disabled={busy}
          aria-label={t("Close setup", "بستن راهنما")}
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
      </section>
      <p>
        {t(
          "Choose your browser. Repro will prepare the files and copy the local path to your clipboard.",
          "مرورگرت رو انتخاب کن. ریپرو فایل‌ها رو آماده می‌کنه و مسیر محلی رو توی کلیپ‌بورد می‌ذاره.",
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
                mark(undefined);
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
      <div className="ext-next">
        {firefox
          ? t(
              "In Firefox, click Load Temporary Add-on and paste the manifest.json path into the file picker.",
              "توی فایرفاکس Load Temporary Add-on رو بزن و مسیر فایل manifest.json رو توی پنجرهٔ انتخاب فایل بچسبون.",
            )
          : t(
              "Open the guide in your browser. Under Manage extensions, enable Developer mode, click Load unpacked and select the copied folder.",
              "راهنما توی مرورگر باز می‌شه. در بخش Manage extensions، گزینهٔ Developer mode رو روشن کن، Load unpacked رو بزن و پوشهٔ کپی‌شده رو انتخاب کن.",
            )}
      </div>
      <button
        className="primary ext-launch"
        disabled={busy}
        onClick={() => setup(true)}
      >
        {busy
          ? t("Preparing…", "در حال آماده‌سازی…")
          : firefox
            ? t("Open Firefox installer", "باز کردن صفحهٔ نصب در فایرفاکس")
            : t("Continue in " + name, "ادامه در " + name)}{" "}
        <ArrowUpRight />
      </button>
      <div role="status">
        {result && (
          <>
            {result.launched === false && (
              <p className="ext-warning">
                {t(
                  "Could not start this browser. Open the address below manually.",
                  "مرورگر باز نشد. آدرس پایین رو دستی توی مرورگرت باز کن.",
                )}
              </p>
            )}
            {result.opened === false && (
              <p>
                {t("Open this location manually.", "این مسیر رو دستی باز کن.")}
              </p>
            )}
            {result.copied === false && (
              <p>
                {t(
                  "Clipboard unavailable. Select the path below.",
                  "کلیپ‌بورد در دسترس نیست. مسیر زیر رو انتخاب کن.",
                )}
              </p>
            )}
            <section dir="ltr" className="ext-url">
              <code>{result.address}</code>
              {copyButton("path")}
            </section>
          </>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      <section className="ext-fallback">
        <button disabled={busy} onClick={() => setup(false)}>
          <FolderOpen />
          {t("Open extension folder", "باز کردن پوشهٔ افزونه")}
        </button>
        <span />
        <code dir="ltr">{url}</code>
        {copyButton("page")}
      </section>
      <p>
        {t(
          "After installation, press Alt+Shift+U on a test page. Keep the extension folder in place.",
          "بعد از نصب، توی صفحهٔ تست Alt+Shift+U رو بزن. پوشهٔ افزونه رو جابه‌جا نکن.",
        )}
      </p>
    </dialog>
  );
}
