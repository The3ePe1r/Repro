import { useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  AnimatePresence,
  motion,
  MotionConfig,
  useReducedMotion,
} from "motion/react";
import { annotate } from "rough-notation";
import {
  ArrowDownToLine,
  ArrowUpRight,
  ArrowUp,
  ChevronDown,
  CirclePlay,
  Globe2,
  Menu,
  Maximize2,
  Play,
  Plus,
  X,
  Check,
  ScanSearch,
  FlaskConical,
  Scan,
  Layers,
  PanelsTopLeft,
} from "lucide-react";
import { FaWindows, FaApple, FaLinux } from "react-icons/fa6";
import {
  SiGithub,
  SiFirefoxbrowser,
  SiGooglechrome,
  SiSafari,
} from "react-icons/si";
import { copy, files, repo, release, version } from "./copy";
import machine from "./machine.png?w=1300&quality=89&format=webp";
import compact from "./machine.png?w=740&quality=86&format=webp";
import workspace from "../../docs/workspace.jpg";
import finding from "../../docs/reproduced.png";
import sandbox from "../../docs/sandbox.png";
import studio from "../../docs/studio.png";
import fresh from "../../docs/fresh-machine.png";
import demo from "../../docs/find-bugs.mp4";
import tour from "../../docs/product-demo.mp4";
import "@fontsource-variable/inter-tight";
import "@fontsource-variable/vazirmatn";
import "@fontsource/ibm-plex-mono/latin-500.css";
import "./base.css";

const easing = [0.2, 0.75, 0.2, 1] as const;
const shots = [workspace, finding, sandbox, studio, fresh];
const icons = [PanelsTopLeft, ScanSearch, FlaskConical, Scan, Layers];
const platforms = [FaWindows, FaApple, FaLinux, FaLinux];
const logos = [
  [FaWindows, "Windows"],
  [FaApple, "macOS"],
  [FaLinux, "Linux"],
  [SiGooglechrome, "Chromium"],
  [SiFirefoxbrowser, "Firefox"],
  [SiSafari, "WebKit"],
] as const;
type Lang = "en" | "fa";
type Words = typeof copy.en;
function getLang(): Lang {
  const url = new URL(location.href).searchParams.get("lang");
  if (url === "fa" || url === "en") return url;
  try {
    const saved = localStorage.getItem("repro-language");
    if (saved === "en" || saved === "fa") return saved;
  } catch {}
  return navigator.language.startsWith("fa") ? "fa" : "en";
}
function systemIndex() {
  const s = navigator.userAgent;
  if (
    /Android|iPad|iPhone/.test(s) ||
    (/Mac/.test(s) && navigator.maxTouchPoints > 1)
  )
    return -1;
  if (/Windows/.test(s)) return 0;
  if (/Macintosh/.test(s)) return 1;
  if (/Linux/.test(s)) return 2;
  return -1;
}
function setLocale(lang: Lang) {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "fa" ? "rtl" : "ltr";
  document.title = copy[lang].title;
  document
    .querySelector("meta[name=description]")
    ?.setAttribute("content", copy[lang].desc);
}
function Brand() {
  return (
    <a className="wordmark" dir="ltr" href="#top" aria-label="Repro">
      <img src="./repro.svg" width="39" height="39" alt="" />
      Repro
    </a>
  );
}
function Reveal({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? false : { opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -20px 0px" }}
      transition={{ ease: easing, duration: 0.53, delay }}
    >
      {children}
    </motion.div>
  );
}
function Mark({ children }: { children: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const quiet = useReducedMotion();
  useEffect(() => {
    const node = ref.current!;
    const mark = annotate(node, {
      type: "highlight",
      color: "#c1f551",
      iterations: 1,
      padding: 2,
      animate: !quiet,
      animationDuration: 550,
      rtl: document.documentElement.dir === "rtl",
    });
    let live = true;
    document.fonts.ready.then(() => {
      if (!live) return;
      mark.show();
      node.classList.add("inked");
    });
    return () => {
      live = false;
      mark.remove();
      node.classList.remove("inked");
    };
  }, [children, quiet]);
  return (
    <span className="ink">
      <span ref={ref}>{children}</span>
    </span>
  );
}
function Header({
  lang,
  change,
  t,
}: {
  lang: Lang;
  change: () => void;
  t: Words;
}) {
  const [menu, toggle] = useState(false);
  const quiet = useReducedMotion();
  useEffect(() => {
    function close(e: KeyboardEvent) {
      if (e.key === "Escape") toggle(false);
    }
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, []);
  const links = (
    <>
      <a href="#features">{t.features}</a>
      <a href="#workflow">{t.how}</a>
      <a href="#faq">{t.faq}</a>
      <a href={repo + "#run-locally"}>
        {t.docs}
        <ArrowUpRight size={15} />
      </a>
    </>
  );
  return (
    <header>
      <div className="wrap navrow">
        <Brand />
        <nav className="desktop-links">{links}</nav>
        <div className="actions">
          <button
            className="lang"
            onClick={() => {
              toggle(false);
              change();
            }}
            lang={lang === "en" ? "fa" : "en"}
          >
            <Globe2 size={18} />
            {lang === "en" ? "فارسی" : "English"}
          </button>
          <a className="git" href={repo} aria-label={t.github}>
            <SiGithub size={19} />
            <span>{t.github}</span>
            <ArrowUpRight size={15} />
          </a>
          <button
            className="hamburger"
            aria-label={menu ? t.close : t.menu}
            aria-expanded={menu}
            onClick={() => toggle(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </div>
      </div>
      <AnimatePresence>
        {menu && (
          <motion.nav
            className="mobile"
            onClick={() => toggle(false)}
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: quiet ? 0 : 0.2 }}
          >
            {links}
            <a href="#download">{t.download}</a>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}
function Installer({ t }: { t: Words }) {
  const [show, pop] = useState(false);
  const ref = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  const idx = systemIndex(),
    file = files[idx];
  useEffect(() => {
    function outside(e: Event) {
      if (!ref.current?.contains(e.target as Node)) pop(false);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape" && show) {
        pop(false);
        trigger.current?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [show]);
  return (
    <div className="download" ref={ref}>
      <a
        className="primary"
        href={idx >= 0 ? file.url : "#download"}
        onClick={() => pop(false)}
      >
        <ArrowDownToLine size={20} />
        <span>
          {file ? t.downloadFor : t.download}{" "}
          {file && (
            <bdi dir="ltr">
              {file.name}
              {idx === 1 ? " Intel" : ""}
            </bdi>
          )}
        </span>
      </a>
      <button
        ref={trigger}
        className="picker"
        aria-expanded={show}
        aria-label={t.choose}
        onClick={() => pop(!show)}
      >
        <ChevronDown size={18} />
      </button>
      <AnimatePresence>
        {show && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.17 }}
            className="flyout"
            onClick={() => pop(false)}
          >
            {files.map((f, i) => {
              const Icon = platforms[i];
              return (
                <a dir="ltr" key={f.kind} href={f.url}>
                  <Icon />
                  {f.name}
                  <small>{f.kind}</small>
                  {idx === i ? (
                    <Check size={16} />
                  ) : (
                    <ArrowDownToLine size={16} />
                  )}
                </a>
              );
            })}
            <a className="checks" href={release}>
              {t.checks}
              <ArrowUpRight size={15} />
            </a>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
function Hero({ t, fa, watch }: { t: Words; fa: boolean; watch: () => void }) {
  const quiet = useReducedMotion();
  return (
    <>
      <section className="wrap hero">
        <div className="copy">
          <a className="version" href={release}>
            <i />
            {t.badge}
            <span />
            <bdi dir="ltr">v{version}</bdi>
            <ArrowUpRight size={14} />
          </a>
          <h1>
            {fa ? (
              <>
                سایتت رو از
                <br />
                دید <Mark>کاربر</Mark> ببین
              </>
            ) : (
              <>
                See what
                <br />
                <Mark>users</Mark> see.
              </>
            )}
          </h1>
          <p>{t.hero}</p>
          <div className="hero-buttons">
            <Installer t={t} />
            <button className="play" onClick={watch}>
              <CirclePlay size={23} strokeWidth={1.7} />
              {t.demo}
            </button>
          </div>
        </div>
        <div className="art" dir="ltr">
          <div className="field" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (
              <Plus key={i} size={15} strokeWidth={1.35} />
            ))}
          </div>
          <motion.div
            className="computer"
            initial={quiet ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.58, ease: easing }}
          >
            <img
              className="machine"
              width="1402"
              height="1122"
              src={machine}
              srcSet={compact + " 740w, " + machine + " 1300w"}
              sizes="(max-width: 820px) 96vw, 50vw"
              alt={t.alt}
              fetchPriority="high"
            />
            <button className="crt" onClick={watch} aria-label={t.demo}>
              <span>
                <Play fill="currentColor" size={40} />
              </span>
            </button>
          </motion.div>
        </div>
      </section>
      <div className="strip">
        <div className="wrap systems" dir="ltr" aria-label={t.support}>
          {logos.map(([Icon, label]) => (
            <div key={label}>
              <Icon />
              {label}
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
function Features({ t, expand }: { t: Words; expand: (i: number) => void }) {
  const [i, switchTo] = useState(0);
  const quiet = useReducedMotion();
  return (
    <section className="wrap section" id="features">
      <Reveal>
        <div className="eyebrow">{t.lab}</div>
        <h2>{t.labTitle}</h2>
      </Reveal>
      <Reveal className="feature-board">
        <div className="feature-copy">
          {t.tabs.map(([title, body], k) => {
            const Icon = icons[k];
            return (
              <div
                className={"option " + (k === i ? "selected" : "")}
                key={title}
              >
                <button
                  aria-expanded={k === i}
                  aria-disabled={k === i}
                  onClick={() => switchTo(k)}
                >
                  <Icon size={22} />
                  {title}
                  {k === i ? <Check size={18} /> : <Plus size={18} />}
                </button>
                <AnimatePresence initial={false}>
                  {k === i && (
                    <motion.div
                      className="option-body"
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ ease: easing, duration: quiet ? 0 : 0.28 }}
                    >
                      <p>{body}</p>
                      {k === 2 && (
                        <a href={repo + "/blob/main/docs/" + t.fixDoc}>
                          {t.fixGuide} <ArrowUpRight size={15} />
                        </a>
                      )}
                      {k === 3 && (
                        <a href={repo + "/blob/main/docs/" + t.studioDoc}>
                          {t.studioGuide} <ArrowUpRight size={15} />
                        </a>
                      )}
                      {k === 4 && (
                        <a href={repo + "/blob/main/docs/fresh-machine.md"}>
                          {t.details} <ArrowUpRight size={15} />
                        </a>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
        <button
          className="stage"
          onClick={() => expand(i)}
          aria-label={t.expand}
        >
          <AnimatePresence initial={false}>
            <motion.img
              key={i}
              src={shots[i]}
              alt={t.pictures[i]}
              loading="lazy"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.23 }}
            />
          </AnimatePresence>
          <span>
            <Maximize2 size={16} />
          </span>
        </button>
      </Reveal>
    </section>
  );
}
function Workflow({ t, watch }: { t: Words; watch: () => void }) {
  return (
    <section className="flow" id="workflow">
      <div className="wrap section">
        <Reveal>
          <div className="eyebrow">{t.walk}</div>
          <h2>{t.stepsTitle}</h2>
        </Reveal>
        <div className="steps">
          {t.steps.map(([name, body], i) => (
            <Reveal delay={i * 0.06} key={name}>
              <span className="number">0{i + 1}</span>
              <h3>{name}</h3>
              <p>{body}</p>
            </Reveal>
          ))}
        </div>
        <button className="film" onClick={watch}>
          <CirclePlay size={26} />
          {t.demo}
          <small dir="ltr">00:16</small>
        </button>
      </div>
    </section>
  );
}
function FAQ({ t }: { t: Words }) {
  const [opened, open] = useState<number | null>(null);
  const quiet = useReducedMotion();
  return (
    <section id="faq" className="wrap section questions">
      <div>
        <div className="eyebrow">{t.faq}</div>
        <h2>{t.faqTitle}</h2>
      </div>
      <div>
        {t.questions.map(([q, a], i) => (
          <div key={i} className="question">
            <button
              aria-expanded={opened === i}
              onClick={() => open(opened === i ? null : i)}
            >
              {q}
              <Plus />
            </button>
            <AnimatePresence initial={false}>
              {opened === i && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ ease: easing, duration: quiet ? 0 : 0.22 }}
                >
                  <p>{a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        ))}
      </div>
    </section>
  );
}
function Downloads({ t }: { t: Words }) {
  return (
    <section className="get" id="download">
      <div className="wrap section">
        <div className="eyebrow">{t.start}</div>
        <h2>{t.get}</h2>
        <div className="builds">
          {files.map((f, i) => {
            const Icon = platforms[i];
            return (
              <a key={f.kind} dir="ltr" href={f.url}>
                <Icon />
                {f.name} <small>{f.kind}</small>
                <ArrowDownToLine size={17} />
              </a>
            );
          })}
        </div>
        <p>
          <bdi>v{version}</bdi> · {t.build} ·{" "}
          <a href={release}>
            {t.checks} <ArrowUpRight size={14} />
          </a>
        </p>
      </div>
    </section>
  );
}
function Viewer({
  t,
  item,
  close,
}: {
  t: Words;
  item: number;
  close: () => void;
}) {
  const el = useRef<HTMLDialogElement>(null);
  const [movie, video] = useState(item === -2 ? 1 : 0);
  useEffect(() => {
    const d = el.current!;
    const previous = document.activeElement;
    d.showModal();
    return () => {
      d.close();
      if (previous instanceof HTMLElement)
        previous.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={el}
      className="viewer"
      aria-label={item < 0 ? t.video : t.pictures[item]}
      onCancel={close}
      onClick={(e) => {
        if (e.currentTarget === el.current && e.target === e.currentTarget)
          close();
      }}
    >
      <div>
        <div className="viewer-bar">
          {item < 0 ? (
            <>
              <button aria-pressed={!movie} onClick={() => video(0)}>
                {t.features}
              </button>
              <button aria-pressed={!!movie} onClick={() => video(1)}>
                {t.tabs[1][0]}
              </button>
            </>
          ) : (
            <span>{t.pictures[item]}</span>
          )}
          <button aria-label={t.close} className="close" onClick={close}>
            <X />
          </button>
        </div>
        {item < 0 ? (
          <video
            key={movie}
            aria-label={movie ? t.caption : t.video}
            src={movie ? demo : tour}
            autoPlay
            muted
            controls
            preload="metadata"
            playsInline
          />
        ) : (
          <img src={shots[item]} alt={t.pictures[item]} />
        )}
      </div>
    </dialog>
  );
}
const first = getLang();
setLocale(first);
function App() {
  const [lang, choose] = useState<Lang>(first),
    [viewer, show] = useState<number | null>(null);
  const t = copy[lang],
    fa = lang === "fa";
  function change() {
    const next = fa ? "en" : "fa";
    const url = new URL(location.href);
    url.searchParams.set("lang", next);
    history.replaceState(null, "", url);
    try {
      localStorage.setItem("repro-language", next);
    } catch {}
    setLocale(next);
    choose(next);
  }
  return (
    <MotionConfig reducedMotion="user">
      <div id="top">
        <Header lang={lang} t={t} change={change} />
        <main>
          <Hero key={lang} t={t} fa={fa} watch={() => show(-1)} />
          <Features t={t} expand={show} />
          <Workflow t={t} watch={() => show(-2)} />
          <FAQ t={t} />
          <Downloads t={t} />
        </main>
        <footer className="wrap">
          <Brand />
          <a href={repo}>
            {t.source} <ArrowUpRight size={15} />
          </a>
          <a href={repo + "/blob/main/LICENSE"}>MIT</a>
          <a href="#top">
            {t.back} <ArrowUp size={17} />
          </a>
        </footer>
        {viewer !== null && (
          <Viewer t={t} item={viewer} close={() => show(null)} />
        )}
      </div>
    </MotionConfig>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
