"use client";

import { revealStyle, useReduceMotion, useScrollDriver } from "@/lib/scroll/useScrollDriver";

// Minimal line icons, one per feature row — stroke-only so they sit quietly
// next to the number rather than competing with it; viewBox/stroke-width
// match the rest of the site's hand-drawn icon set (see FinalCtaFooter's
// social icons).
const FEATURE_ICONS: Record<string, React.ReactNode> = {
  depth: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 3L21 8L12 13L3 8L12 3Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M3 12L12 17L21 12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M3 16L12 21L21 16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  talk: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 5.5h16v11H9.5L5 20v-3.5H4v-11Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M8 10h8M8 13h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  ),
  ship: (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M13 3 5 13h5l-1 8 8-10h-5l1-8Z"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
    </svg>
  ),
};

const FEATURES = [
  {
    id: "ctaCard0",
    icon: "depth",
    title: "Team depth, founder price",
    body: "Design, development, AI, and automation in one team — no agency markup, no juggling contractors.",
  },
  {
    id: "ctaCard1",
    icon: "talk",
    title: "You talk to the builders",
    body: "No middlemen. The person you brief is the person building — faster decisions, better product.",
  },
  {
    id: "ctaCard2",
    icon: "ship",
    title: "Ships in weeks, not months",
    body: "No bloated process or 20-page proposals. We scope, design, and ship. You're live while others are still in discovery.",
  },
];

export function CtaSection() {
  const { setCtaSectionEl, revealed } = useScrollDriver();
  const reduceMotion = useReduceMotion();

  return (
    <section
      ref={setCtaSectionEl}
      className="relative flex flex-col items-start justify-center pt-[60vh] pb-[140px] text-left"
      style={{
        background:
          "linear-gradient(180deg, transparent, transparent, color-mix(in srgb, var(--color-midnight) 80%, transparent), var(--color-navy-deep), var(--color-brand))",
      }}
    >
      <div
        className="pointer-events-none absolute -bottom-[10%] -left-[8%] z-0 h-[90%] w-[70%] blur-[24px]"
        style={{ background: "radial-gradient(50% 50% at 42% 58%, rgba(74,150,215,0.22), transparent 70%)" }}
      />

      <div className="relative z-1 mx-auto w-full max-w-[1240px] px-10">
        <div className="pai-cta-split grid grid-cols-[0.85fr_1.15fr] gap-20 max-[900px]:grid-cols-1 max-[900px]:gap-12">
          <h2
            data-reveal="1"
            data-reveal-id="ctaHeadline"
            className="sticky top-[140px] m-0 self-start text-[56px] leading-[1.08] font-medium tracking-[-0.5px] text-white text-balance max-[900px]:static max-[900px]:text-[40px] max-[560px]:text-[32px]"
            style={revealStyle(revealed, "ctaHeadline", reduceMotion)}
          >
            We are a focused product team between a freelancer and an agency — built for founders with a real idea
            to ship.
          </h2>

          <div className="flex flex-col">
            {FEATURES.map((feature, i) => (
              <div
                key={feature.id}
                data-reveal="1"
                data-reveal-id={feature.id}
                className={`flex gap-6 py-9 ${i > 0 ? "border-t border-white/10" : ""}`}
                style={revealStyle(revealed, feature.id, reduceMotion)}
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/14 bg-white/5 text-white/85">
                  {FEATURE_ICONS[feature.icon]}
                </span>
                <div className="flex flex-col gap-2 pt-1">
                  <h3 className="m-0 text-[19px] leading-[1.3] font-medium text-white text-balance">
                    {feature.title}
                  </h3>
                  <p className="m-0 max-w-[480px] text-[14px] leading-[1.6] text-white/70">{feature.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
