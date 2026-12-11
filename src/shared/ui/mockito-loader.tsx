import { useId, useState } from "react";
import { BRAND_RED, MockitoWordmark } from "./brand";

/**
 * Mockito's own loading mark: the mocktail glass from the logo fills, a few
 * bubbles rise, and the straw sips it down again. Pure CSS (see `.mk-load`
 * in index.css), so it runs before GSAP or any chunk has loaded; under
 * reduced motion the glass simply sits half full.
 *
 * `index.html` draws the same glass before the app's JavaScript arrives.
 * Keep the two in step when either changes.
 */
export function MockitoGlass({ className = "size-14" }: { className?: string }) {
  const clip = useId();
  return (
    <svg viewBox="0 0 32 32" fill="none" className={`mk-load ${className}`} aria-hidden>
      <defs>
        <clipPath id={clip}>
          <path d="M11.9 7.4h8.2l-1.45 17.1a1.6 1.6 0 0 1-1.6 1.5h-2.1a1.6 1.6 0 0 1-1.6-1.5z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${clip})`}>
        <g className="mk-level">
          <path
            className="mk-wave"
            d="M0 10q2-1.3 4 0t4 0 4 0 4 0 4 0 4 0 4 0 4 0 4 0V34H0z"
            fill={BRAND_RED}
            fillOpacity="0.3"
          />
          <circle className="mk-bubble" cx="14.6" cy="24" r="0.8" fill="#fff" fillOpacity="0.95" />
          <circle className="mk-bubble mk-bubble-2" cx="17.4" cy="24" r="0.6" fill="#fff" fillOpacity="0.95" />
          <circle className="mk-bubble mk-bubble-3" cx="16" cy="24" r="0.5" fill="#fff" fillOpacity="0.95" />
        </g>
      </g>
      <path d="M9 6h14" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
      <path
        d="M10.5 6l1.5 18.6a3 3 0 0 0 3 2.9h2a3 3 0 0 0 3-2.9L21.5 6"
        stroke="currentColor"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path className="mk-straw" d="M14.5 25.5L20 3.5" stroke={BRAND_RED} strokeWidth="2.3" strokeLinecap="round" />
    </svg>
  );
}

/**
 * The whole-app loading screen: the glass and the wordmark, centred. It
 * fades in only once a wait is long enough to notice, so a warm start shows
 * nothing. When the page has already been open that long (the static splash
 * from index.html was on screen), it shows at once so the two never blink.
 */
export function MockitoLoader({ label = "Loading Mockito", fullScreen = true }: { label?: string; fullScreen?: boolean }) {
  // Read once: whether the page is new enough that the splash was not yet showing.
  const [late] = useState(() => typeof performance === "undefined" || performance.now() < 450);
  return (
    <div
      role="status"
      aria-live="polite"
      className={`${late ? "appear-late" : ""} flex flex-col items-center justify-center gap-3 text-navy ${
        fullScreen ? "min-h-svh bg-canvas" : "py-16"
      }`}
    >
      <span className="sr-only">{label}</span>
      <MockitoGlass />
      <MockitoWordmark className="text-[15px] font-bold tracking-tight text-navy/80" />
    </div>
  );
}
