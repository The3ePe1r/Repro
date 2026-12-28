import React, { useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { local } from "./types";

const system = window.matchMedia("(prefers-reduced-motion: reduce)");
const ease = "cubic-bezier(.22, 1, .36, 1)";
const animations = new WeakMap<HTMLElement, Animation>();

export function useMotion() {
  const [reduced, setReduced] = useState(
    () => local("motion", "system") === "reduce",
  );
  useLayoutEffect(() => {
    const sync = () => {
      const off = system.matches || reduced;
      document.documentElement.dataset.motion = off ? "reduce" : "full";
      if (off)
        document.getAnimations().forEach((a) => {
          if (a.id === "repro") a.cancel();
        });
    };
    sync();
    localStorage.setItem("repro-motion", reduced ? "reduce" : "system");
    system.addEventListener("change", sync);
    return () => system.removeEventListener("change", sync);
  }, [reduced]);
  return { reduced, setReduced };
}
const enabled = () => document.documentElement.dataset.motion === "full";

// Capture only the moving surfaces. The actual layout changes once, even if
// another interaction interrupts the animation halfway through.
export function moveWorkspace(change: () => void) {
  if (!enabled()) return change();
  const surfaces = Array.from(
    document.querySelectorAll<HTMLElement>(
      ".stage > article, .workspace > aside",
    ),
  );
  const pictures = surfaces.map((el) =>
    el.querySelector<HTMLElement>(".screen img"),
  );
  const before = surfaces.map((el) => el.getBoundingClientRect());
  const previous = pictures.map((pic) => pic?.getBoundingClientRect());
  flushSync(change);
  surfaces.forEach((el) => animations.get(el)?.cancel());
  pictures.forEach((pic) => pic && animations.get(pic)?.cancel());
  const current = pictures.map((pic) => pic?.getBoundingClientRect());
  const after = surfaces.map((el) => el.getBoundingClientRect());
  surfaces.forEach((el, i) => {
    const a = before[i],
      b = after[i];
    if (!b.width || !el.isConnected) return;
    const panel = el.tagName === "ASIDE";
    const dx = a.left - b.left,
      dy = a.top - b.top;
    if (!dx && !dy && a.width === b.width && a.height === b.height) return;
    // Cancel the card's unequal scale on the page image. Only the framing
    // changes, so a layout bug never appears to stretch during zoom.
    const pic = pictures[i],
      from = previous[i],
      to = current[i];
    if (
      pic &&
      from?.width &&
      to?.width &&
      a.width &&
      a.height &&
      b.height &&
      (a.width !== b.width || a.height !== b.height)
    ) {
      const keys = Array.from({ length: 17 }, (_, index) => {
        const t = 1 - index / 16;
        const width = 1 + (a.width / b.width - 1) * t;
        const height = 1 + (a.height / b.height - 1) * t;
        const scale = 1 + (from.width / to.width - 1) * t;
        return { transform: `scale(${scale / width},${scale / height})` };
      });
      animations.set(
        pic,
        pic.animate(keys, { id: "repro", duration: 240, easing: ease }),
      );
    }
    const frames = a.width
      ? [
          {
            transformOrigin: "top left",
            transform: `translate(${dx}px,${dy}px) scale(${a.width / b.width},${panel ? 1 : a.height / b.height})`,
          },
          {
            transformOrigin: "top left",
            transform: "translate(0,0) scale(1,1)",
          },
        ]
      : [
          { opacity: 0, transform: "translateY(8px)" },
          { opacity: 1, transform: "none" },
        ];
    animations.set(
      el,
      el.animate(frames, { id: "repro", duration: 240, easing: ease }),
    );
  });
}

export function TabRail({
  children,
  tab,
}: {
  children: React.ReactNode;
  tab: number;
}) {
  const rail = useRef<HTMLElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const nav = rail.current!,
      line = marker.current!;
    const active = nav.querySelector<HTMLElement>(
      'button[aria-pressed="true"]',
    )!;
    const align = () => {
      line.style.transform = `translateX(${active.offsetLeft}px) scaleX(${active.offsetWidth})`;
    };
    align();
    active.scrollIntoView({
      block: "nearest",
      inline: "nearest",
      behavior: enabled() ? "smooth" : "instant",
    });
    const observer = new ResizeObserver(align);
    observer.observe(nav);
    nav
      .querySelectorAll("button")
      .forEach((button) => observer.observe(button));
    return () => observer.disconnect();
  }, [tab]);
  return (
    <nav className="tabs" ref={rail}>
      <div aria-hidden="true" ref={marker} className="tab-indicator" />
      {children}
    </nav>
  );
}

// Retain the outgoing layer briefly, without leaving any controls interactive.
export function Presence({
  children,
}: {
  children: React.ReactElement | false | null | "";
}) {
  const last = useRef<React.ReactElement | null>(null);
  const [, refresh] = useState(0);
  useLayoutEffect(() => {
    if (children) {
      last.current = children;
      return;
    }
    if (!last.current) return;
    const clear = () => {
      last.current = null;
      refresh((n) => n + 1);
    };
    if (!enabled()) return clear();
    const timer = window.setTimeout(clear, 145);
    return () => clearTimeout(timer);
  }, [children]);
  if (children) return children;
  return last.current
    ? React.cloneElement(
        last.current as React.ReactElement<React.HTMLAttributes<HTMLElement>>,
        { inert: true, "aria-hidden": true },
      )
    : null;
}
