"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ctaBgGradient, heroBgGradient } from "./gradients";

type ScrollDriverState = {
  activeProject: number;
  overLightWork: boolean;
  /** General "is nav currently over a light-background section" — true while
   * any `[data-nav-bg="light"]` element spans the nav's vertical position.
   * `overLightWork` itself no longer forces this: the pinned work gallery
   * used to have a white background (hence the name), but now has a dark
   * navy one (#0B3E91, see WorkGallery.tsx), so nav correctly falls back to
   * its dark-background (white text) treatment while pinned over it,
   * matching every other dark section on the page. */
  navOnLight: boolean;
  /** True while the page is still scrolled within the hero section (top <
   * one viewport height) — Nav uses this to hide its own pill/CTA chrome
   * background entirely while the hero's own dark background is right
   * behind it, letting the links/button sit directly on the hero instead
   * of inside a pill. Goes `false` as soon as the user scrolls past the
   * hero into the next section, same as `logoMode` flipping to "cta" is
   * driven by scroll position rather than by section membership. */
  atHero: boolean;
  logoMode: "hero" | "cta";
  revealed: Record<string, boolean>;
};

type ScrollDriverContextValue = ScrollDriverState & {
  setHeroBgEl: (el: HTMLDivElement | null) => void;
  setGlHostEl: (el: HTMLDivElement | null) => void;
  setPinEl: (el: HTMLDivElement | null) => void;
  setPinInnerEl: (el: HTMLDivElement | null) => void;
  setTrackEl: (el: HTMLDivElement | null) => void;
  setCtaSectionEl: (el: HTMLDivElement | null) => void;
  /** Targets a plain wrapper *inside* the backdrop div but *around* the
   * section — see `FinalCtaFooter.tsx` for why it's neither the outer
   * backdrop div (would get clipped along with the section, hiding it in
   * the exact gap it exists to fill) nor the section itself (its own
   * React-managed `style` prop fights this ref's direct DOM mutations). */
  setFooterEl: (el: HTMLDivElement | null) => void;
  setProjectCount: (n: number) => void;
  goto: (index: number) => void;
  gotoId: (id: string) => void;
};

const ScrollDriverContext = createContext<ScrollDriverContextValue | null>(null);

const REVEAL_DELAYS: Record<string, number> = {
  ctaCard1: 90,
  ctaCard2: 180,
  pricingRow2Card0: 0,
  pricingRow2Card1: 110,
  footerCol0: 80,
  footerCol1: 160,
  footerCol2: 240,
};

export function revealStyle(
  revealed: Record<string, boolean>,
  id: string,
  reduceMotion: boolean
): CSSProperties {
  if (reduceMotion) return { opacity: 1, transform: "none" };
  const shown = !!revealed[id];
  const delay = REVEAL_DELAYS[id] ?? 0;
  const t = `0.7s cubic-bezier(0.22,1,0.36,1) ${delay}ms`;
  return {
    opacity: shown ? 1 : 0,
    transform: shown ? "translateY(0) scale(1)" : "translateY(26px) scale(0.98)",
    transition: `opacity ${t}, transform ${t}`,
  };
}

export function fadeStyle(
  revealed: Record<string, boolean>,
  id: string,
  reduceMotion: boolean,
  ms = 900
): CSSProperties {
  if (reduceMotion) return { opacity: 1, transform: "none" };
  const shown = !!revealed[id];
  const t = `${ms}ms cubic-bezier(0.22,1,0.36,1)`;
  return {
    opacity: shown ? 1 : 0,
    transform: shown ? "translateY(0)" : "translateY(36px)",
    transition: `opacity ${t}, transform ${t}`,
  };
}

export function ScrollDriverProvider({
  children,
  workBgHex,
}: {
  children: ReactNode;
  /** Overrides the default #0B3E91 target the fixed hero/CTA background
   * gradients settle to — pass the page's actual WorkGallery `bgHex` so
   * the two stay in sync (e.g. home-playground's experiment). */
  workBgHex?: string;
}) {
  const heroBgElRef = useRef<HTMLDivElement | null>(null);
  const glHostElRef = useRef<HTMLDivElement | null>(null);
  const pinElRef = useRef<HTMLDivElement | null>(null);
  const pinInnerElRef = useRef<HTMLDivElement | null>(null);
  const trackElRef = useRef<HTMLDivElement | null>(null);
  const ctaSectionElRef = useRef<HTMLDivElement | null>(null);
  const footerElRef = useRef<HTMLDivElement | null>(null);
  const projectCountRef = useRef(0);
  const reduceMotionRef = useRef(false);
  const workBgHexRef = useRef(workBgHex);
  useEffect(() => {
    workBgHexRef.current = workBgHex;
  }, [workBgHex]);

  const [state, setState] = useState<ScrollDriverState>({
    activeProject: -1,
    overLightWork: false,
    navOnLight: false,
    atHero: true,
    logoMode: "hero",
    revealed: {},
  });
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    reduceMotionRef.current =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let ticking = false;

    const update = () => {
      const vh = window.innerHeight || 1;
      const vw = window.innerWidth || 1;
      let top = window.scrollY || window.pageYOffset || 0;
      const se = document.scrollingElement;
      if (se && se.scrollTop > top) top = se.scrollTop;

      // hero parallax
      document.querySelectorAll<HTMLElement>("[data-para]").forEach((el) => {
        const s = parseFloat(el.dataset.para || "0");
        const r = el.getBoundingClientRect();
        const d = r.top + r.height / 2 - vh / 2;
        el.style.transform = `translate3d(0, ${(-d * s).toFixed(1)}px, 0)`;
      });

      // hero fade-out
      const o = Math.max(0, 1 - top / (vh * 0.62));
      document.querySelectorAll<HTMLElement>("[data-fade]").forEach((el) => {
        el.style.opacity = o.toFixed(2);
      });

      // fixed background gradient morph + 3D logo position/opacity
      let logoMode: "hero" | "cta" = "hero";
      if (heroBgElRef.current) {
        const p = Math.max(0, Math.min(1, top / vh));
        const pBg = Math.max(0, Math.min(1, top / (vh * 0.62)));
        let bg = heroBgGradient(pBg, workBgHexRef.current);
        let glOpacity = Math.max(0, 1 - p * 1.6);
        let glTransform = `translate3d(0, ${(-top * 0.55).toFixed(1)}px, 0)`;

        if (ctaSectionElRef.current) {
          const r = ctaSectionElRef.current.getBoundingClientRect();
          const rt = r.top / vh;

          if (pinInnerElRef.current) {
            const out = Math.max(0, Math.min(1, (rt - 0.45) / 0.45));
            pinInnerElRef.current.style.opacity = out.toFixed(3);
            pinInnerElRef.current.style.transform = `translateY(${((1 - out) * -64).toFixed(1)}px)`;
          }

          // `rt` only ever gets more negative as you scroll past the CTA
          // section's *top*, so a `q` built from `rt` alone clamps at 1 and
          // *stays* there for the rest of the page — `bg` would stay locked
          // on `ctaBgGradient(1)` (near-black) behind every later section,
          // forever. Normally invisible (every later section — Work
          // Gallery, Testimonials, Pricing — paints its own opaque white
          // background over this fixed one), but it showed through as a
          // solid black band right above the footer, in the gap the
          // footer's own clip-path-driven "uncover" reveal leaves
          // temporarily uncovered while the footer is still scrolling in
          // ("transisi footer, ada masalah" — elements clashing: the
          // footer's rounded panel entering on top of this leftover black
          // band instead of white).
          //
          // First fix folded `testimonialsSection`'s position into `q`
          // itself (not just `glOpacity`) — but that fadeOut was tuned for
          // the subtle GL logo, starting as soon as Testimonials is within
          // 1.1 viewport-heights *below* the viewport, i.e. well before
          // it's actually visible. Applied to `bg` too, it prematurely
          // washed the CTA section's own dark background back to white
          // while its content (e.g. "We are a focused product team...")
          // was still on screen, mid-section — this section is tall
          // (`pt-[60vh]` + content + `pb-[140px]`), so `rt` is already deep
          // negative well before a viewer has actually scrolled past it.
          //
          // Fixed properly by making `q` symmetric on the CTA section's
          // *own* box instead of coupling it to an unrelated section:
          // `qEnter` rises as the section's top approaches/passes the
          // reveal line (unchanged), `qExit` falls only once the section's
          // *bottom* (`rb`) has scrolled above the viewport — i.e. once the
          // section has actually fully passed, regardless of how tall it
          // is or where Testimonials happens to sit. `glOpacity` keeps its
          // own Testimonials-based fadeOut below (fine for a subtle visual
          // fade, just no longer driving `bg`).
          const rb = r.bottom / vh;
          const qEnter = Math.max(0, Math.min(1, (0.5 - rt) / 0.42));
          const qExit = Math.max(0, Math.min(1, (rb + 0.1) / 0.42));
          const q = Math.min(qEnter, qExit);

          if (q > 0) {
            bg = ctaBgGradient(q, workBgHexRef.current);
            logoMode = "cta";
            glOpacity = q;
            glTransform = "translate3d(0,0,0)";
          }

          // GL logo only (not `bg`/`q` — see above): fades out a bit early
          // as Testimonials approaches, purely cosmetic for the 3D mark.
          const testimonialsSection = document.getElementById("testimonials");
          if (testimonialsSection) {
            const fr = testimonialsSection.getBoundingClientRect();
            const frt = fr.top / vh;
            const fadeOut = Math.max(0, Math.min(1, (1.1 - frt) / 0.6));
            glOpacity *= 1 - fadeOut;
          }
        }

        heroBgElRef.current.style.background = bg;
        if (glHostElRef.current) {
          glHostElRef.current.style.opacity = glOpacity.toFixed(3);
          glHostElRef.current.style.transform = glTransform;
        }
      }

      // pinned horizontal work gallery
      let active = -1;
      let overLightWork = false;
      const n = projectCountRef.current;
      if (pinElRef.current && trackElRef.current && n > 1) {
        const travel = (n - 1) * vh;
        const pinTop = pinElRef.current.getBoundingClientRect().top;
        overLightWork = pinTop <= vh * 0.55 && pinTop > -(travel + 2);
        const progress = Math.max(0, Math.min(1, -pinTop / travel));
        trackElRef.current.style.transform = `translate3d(${(-progress * (n - 1) * vw).toFixed(1)}px, 0, 0)`;
        if (overLightWork) active = Math.round(progress * (n - 1));
      }

      // nav text/logo contrast — any section can mark itself
      // [data-nav-bg="light"] to get "dark text/logo over light
      // backgrounds" behavior. Probe near the nav's own vertical center
      // (it's an 80px/68px bar pinned at top:0) rather than mid-viewport,
      // so this reflects what's actually behind the nav bar itself. The
      // pinned work gallery is dark (#0B3E91) and intentionally doesn't
      // mark itself light, so nav keeps its white-text treatment there.
      let navOnLight = false;
      const probeY = 40;
      document.querySelectorAll<HTMLElement>('[data-nav-bg="light"]').forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.top <= probeY && r.bottom > probeY) navOnLight = true;
      });

      const atHero = top < vh;

      // footer "rise": a small slide-up (no clip-path) synced to how far the
      // footer has scrolled into view, so it reads as rising into place
      // rather than just appearing mid-scroll like any other section.
      // Previously also carried a clip-path wipe that hid the top of the
      // section (rounded corners included) until the scroll had resolved
      // enough — reported as the rounded corner staying visibly "cut off"
      // ("masih terpotong ... harusnya rounded si footer ini terlihat
      // terus"). Dropped the clip entirely so the section (and its rounded
      // top) is always rendered whole; the element's own z-index (set on
      // its outer wrapper in FinalCtaFooter.tsx) keeps it layered above the
      // section above as it rises over the tail end of that scroll range.
      if (footerElRef.current) {
        if (reduceMotionRef.current) {
          footerElRef.current.style.transform = "none";
        } else {
          const r = footerElRef.current.getBoundingClientRect();
          const revealDistance = vh * 0.4;
          const raw = Math.max(0, Math.min(1, (vh - r.top) / revealDistance));
          const fp = 1 - (1 - raw) * (1 - raw); // ease-out, resolves faster early
          footerElRef.current.style.transform = `translate3d(0, ${((1 - fp) * 22).toFixed(1)}px, 0)`;
        }
      }

      // The fixed hero/CTA background (`heroBgElRef`, z-0, painted behind
      // every section) settles to a near-black navy for the rest of the
      // page once the hero and CTA section are behind you (see
      // `heroBgGradient`/`ctaBgGradient` above) — normally hidden since
      // every later section paints an opaque background over it, but the
      // footer's own clip-path "uncover" (just above) briefly leaves a gap
      // where nothing has been painted yet, showing this near-black layer
      // through as a stray dark band right above the footer's own (lighter)
      // navy gradient ("kenapa ada black bar ... saat mau masuk ke section
      // footer"). Fading this fixed layer's opacity out well before the
      // footer reaches that gap — rather than chasing the CTA/work-gallery
      // color math further — removes the seam regardless of whatever color
      // it's currently settled on.
      if (heroBgElRef.current && footerElRef.current) {
        if (reduceMotionRef.current) {
          const r = footerElRef.current.getBoundingClientRect();
          heroBgElRef.current.style.opacity = r.top < vh * 1.3 ? "0" : "1";
        } else {
          const r = footerElRef.current.getBoundingClientRect();
          const fadeRaw = Math.max(0, Math.min(1, (vh * 1.3 - r.top) / (vh * 0.6)));
          heroBgElRef.current.style.opacity = (1 - fadeRaw).toFixed(3);
        }
      }

      // reveal-on-scroll
      let revealed = stateRef.current.revealed;
      if (!reduceMotionRef.current) {
        const next: Record<string, boolean> = { ...revealed };
        let changed = false;
        document.querySelectorAll<HTMLElement>("[data-reveal-id]").forEach((el) => {
          const id = el.dataset.revealId;
          if (!id) return;
          const r = el.getBoundingClientRect();
          const visible = r.bottom > 0 && r.top < vh * 0.92;
          if (next[id] !== visible) {
            next[id] = visible;
            changed = true;
          }
        });
        if (changed) revealed = next;
      }

      setState((prev) => {
        if (
          prev.activeProject === active &&
          prev.overLightWork === overLightWork &&
          prev.navOnLight === navOnLight &&
          prev.atHero === atHero &&
          prev.logoMode === logoMode &&
          prev.revealed === revealed
        ) {
          return prev;
        }
        return { activeProject: active, overLightWork, navOnLight, atHero, logoMode, revealed };
      });
    };

    const scheduleUpdate = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        update();
      });
    };

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    update();

    // Snap-to-slide for the pinned horizontal work gallery: once the user
    // stops scrolling partway between two project slides ("nanggung di
    // tengah" — stuck mid-transition, text/gallery half off to one side
    // instead of resting at either slide), auto-smooth-scroll to whichever
    // slide boundary is nearest, on request. Debounced on scroll-idle
    // (rather than reacting to every scroll tick) so it never fights an
    // in-progress scroll/trackpad gesture — it only fires once motion has
    // actually stopped. `isSnappingRef` suppresses re-triggering while that
    // corrective smooth-scroll is itself still playing out (it emits its
    // own scroll events).
    let snapTimeout: number | null = null;
    let isSnapping = false;
    const maybeSnapToSlide = () => {
      if (isSnapping || reduceMotionRef.current) return;
      const n = projectCountRef.current;
      if (!pinElRef.current || n < 2) return;
      const vh = window.innerHeight || 1;
      const travel = (n - 1) * vh;
      const pinTop = pinElRef.current.getBoundingClientRect().top;
      // Outside the pinned range entirely (not yet reached, or already
      // scrolled past) — nothing to snap.
      if (pinTop > 0 || pinTop < -travel) return;
      const progress = Math.max(0, Math.min(1, -pinTop / travel));
      const nearest = Math.round(progress * (n - 1));
      const deltaPx = Math.abs(nearest - progress * (n - 1)) * vh;
      if (deltaPx < 2) return; // already resting at a slide
      const documentTop = pinTop + (window.scrollY || window.pageYOffset || 0);
      isSnapping = true;
      window.scrollTo({ top: documentTop + nearest * vh, behavior: "smooth" });
      window.setTimeout(() => {
        isSnapping = false;
      }, 700);
    };
    const scheduleSnapCheck = () => {
      if (isSnapping) return;
      if (snapTimeout) window.clearTimeout(snapTimeout);
      snapTimeout = window.setTimeout(maybeSnapToSlide, 100);
    };
    window.addEventListener("scroll", scheduleSnapCheck, { passive: true });

    return () => {
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      window.removeEventListener("scroll", scheduleSnapCheck);
      if (snapTimeout) window.clearTimeout(snapTimeout);
    };
  }, []);

  const goto = useCallback((index: number) => {
    window.scrollTo({ top: (index + 1) * window.innerHeight, behavior: "smooth" });
  }, []);

  const gotoId = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) {
      // `offsetTop` is relative to the nearest *positioned* ancestor, not
      // the document — several sections (e.g. FinalCtaFooter's own
      // `position: relative` wrapper around `#contact`) sit inside one, so
      // offsetTop alone under-reports how far down the page they actually
      // are. getBoundingClientRect() + the current scroll offset gives the
      // real document-relative position regardless of what's positioned in
      // between.
      const top = el.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top, behavior: "smooth" });
    } else {
      // Nav is shared across routes; on a page that doesn't have this
      // section (e.g. /work), fall back to the homepage anchor instead of
      // doing nothing.
      window.location.href = `/#${id}`;
    }
  }, []);

  const value: ScrollDriverContextValue = {
    ...state,
    setHeroBgEl: (el) => {
      heroBgElRef.current = el;
    },
    setGlHostEl: (el) => {
      glHostElRef.current = el;
    },
    setPinEl: (el) => {
      pinElRef.current = el;
    },
    setPinInnerEl: (el) => {
      pinInnerElRef.current = el;
    },
    setTrackEl: (el) => {
      trackElRef.current = el;
    },
    setCtaSectionEl: (el) => {
      ctaSectionElRef.current = el;
    },
    setFooterEl: (el) => {
      footerElRef.current = el;
    },
    setProjectCount: (n) => {
      projectCountRef.current = n;
    },
    goto,
    gotoId,
  };

  return <ScrollDriverContext.Provider value={value}>{children}</ScrollDriverContext.Provider>;
}

export function useScrollDriver() {
  const ctx = useContext(ScrollDriverContext);
  if (!ctx) throw new Error("useScrollDriver must be used within ScrollDriverProvider");
  return ctx;
}

function subscribeReduceMotion(callback: () => void) {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}
function getReduceMotionSnapshot() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
function getReduceMotionServerSnapshot() {
  return false;
}

export function useReduceMotion() {
  return useSyncExternalStore(subscribeReduceMotion, getReduceMotionSnapshot, getReduceMotionServerSnapshot);
}
