import type { ReactNode } from "react";
import { useLayoutEffect, useRef } from "react";
import { useNavigate } from "react-router";
import { MOTION, motion } from "@/shared/lib/motion";

type Art = "missing" | "locked";

/**
 * Quiet line drawings: a sheet with a dashed, empty answer area (missing), or
 * the same sheet under a padlock (locked). Strokes carry `data-draw` so the
 * entrance can draw them in.
 */
const ART: Record<Art, ReactNode> = {
  missing: (
    <svg viewBox="0 0 120 120" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="60" cy="60" r="54" className="fill-navy/5" />
      <path data-draw d="M38 26h32l14 14v54a4 4 0 0 1-4 4H38a4 4 0 0 1-4-4V30a4 4 0 0 1 4-4Z" className="stroke-navy/70" strokeWidth={2.5} />
      <path data-draw d="M70 26v14h14" className="stroke-navy/70" strokeWidth={2.5} />
      <path data-draw d="M44 52h28M44 62h20" className="stroke-navy/35" strokeWidth={2.5} />
      <rect x="44" y="72" width="28" height="12" rx="3" className="stroke-navy/35" strokeWidth={2} strokeDasharray="4 4" />
      <circle data-draw cx="84" cy="82" r="10" className="stroke-brand/70" strokeWidth={2.5} />
      <path data-draw d="m91 89 8 8" className="stroke-brand/70" strokeWidth={2.5} />
    </svg>
  ),
  locked: (
    <svg viewBox="0 0 120 120" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="60" cy="60" r="54" className="fill-navy/5" />
      <path data-draw d="M38 26h32l14 14v54a4 4 0 0 1-4 4H38a4 4 0 0 1-4-4V30a4 4 0 0 1 4-4Z" className="stroke-navy/70" strokeWidth={2.5} />
      <path data-draw d="M44 46h28M44 56h20" className="stroke-navy/35" strokeWidth={2.5} />
      <rect data-draw x="70" y="74" width="24" height="18" rx="4" className="stroke-brand/70" strokeWidth={2.5} />
      <path data-draw d="M75 74v-5a7 7 0 0 1 14 0v5" className="stroke-brand/70" strokeWidth={2.5} />
    </svg>
  ),
};

/**
 * One calm screen for "this is not here" and "this is not for you": a line
 * drawing, a short label, a plain explanation, and a way back. Used by the
 * 404 and 403 routes, and inline by QueryState when the API answers 404.
 *
 * Entrance: the drawing's strokes draw in and the text settles with a short
 * stagger (GSAP, ~0.6s total). Nothing loops; reduced motion shows it at once.
 */
export function StatusScreen({
  art = "missing",
  eyebrow,
  title,
  description,
  homeHref,
  homeLabel = "Go to my workspace",
  showBack = true,
  compact = false,
}: {
  art?: Art;
  eyebrow: string;
  title: string;
  description: ReactNode;
  homeHref?: string;
  homeLabel?: string;
  showBack?: boolean;
  /** Inline inside a panel rather than a full screen. */
  compact?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useLayoutEffect(() => {
    const root = ref.current;
    const gsap = motion();
    if (!root || !gsap) return;
    const strokes = root.querySelectorAll<SVGGeometryElement>("[data-draw]");
    const ctx = gsap.context(() => {
      strokes.forEach((path) => {
        const length = path.getTotalLength();
        gsap.set(path, { strokeDasharray: length, strokeDashoffset: length });
      });
      const tl = gsap.timeline();
      tl.from("[data-art]", { autoAlpha: 0, scale: 0.96, duration: MOTION.base });
      tl.to(strokes, { strokeDashoffset: 0, duration: 0.5, stagger: 0.05, ease: "power1.inOut" }, 0.05);
      tl.from("[data-line]", { autoAlpha: 0, y: 6, duration: MOTION.base, stagger: 0.05 }, 0.1);
      tl.set(strokes, { clearProps: "strokeDasharray,strokeDashoffset" });
    }, root);
    return () => ctx.revert();
  }, []);

  const Heading = compact ? "h2" : "h1";
  const canGoBack = showBack && typeof window !== "undefined" && window.history.length > 1;

  return (
    <div
      ref={ref}
      className={
        compact
          ? "flex flex-col items-center px-6 py-12 text-center"
          : "flex min-h-[70svh] flex-col items-center justify-center px-4 py-16 text-center"
      }
    >
      <div data-art className={compact ? "size-24" : "size-32"}>
        {ART[art]}
      </div>
      <p data-line className="mt-6 text-xs font-semibold uppercase tracking-[0.14em] text-muted">
        {eyebrow}
      </p>
      <Heading data-line className={`mt-2 font-semibold tracking-tight text-navy ${compact ? "text-xl" : "text-2xl sm:text-3xl"}`}>
        {title}
      </Heading>
      <div data-line className="mt-3 max-w-md text-sm leading-relaxed text-muted">
        {description}
      </div>
      {(canGoBack || homeHref) && (
        <div data-line className="mt-7 flex flex-wrap items-center justify-center gap-2">
          {canGoBack && (
            <button
              type="button"
              onClick={() => void navigate(-1)}
              className="inline-flex min-h-11 cursor-pointer items-center rounded-lg border border-line-strong bg-surface px-4 text-sm font-semibold text-navy transition-colors hover:bg-canvas"
            >
              Go back
            </button>
          )}
          {homeHref && (
            <a
              href={homeHref}
              onClick={(event) => {
                event.preventDefault();
                void navigate(homeHref);
              }}
              className="inline-flex min-h-11 items-center rounded-lg bg-navy px-4 text-sm font-semibold text-white transition-colors hover:bg-navy-light"
            >
              {homeLabel}
            </a>
          )}
        </div>
      )}
    </div>
  );
}
