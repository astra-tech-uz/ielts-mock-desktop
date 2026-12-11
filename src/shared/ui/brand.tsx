import type { CSSProperties } from "react";

/**
 * Brand primitives — the single source of the Mockito identity in the UI.
 *
 * The mark is a mocktail highball glass drawn in the same stroke language as
 * the rest of the app: `currentColor` for the glass so it inherits navy on
 * light surfaces and white on the dark sidebar, with one red accent — the
 * straw — hard-coded to the logo crimson (#E8192C) so it stays identical to
 * the PDF certificate renderer.
 *
 * The wordmark mirrors the typeset lockup in `certificates/pdf.service.ts`:
 * "mockit" in the surrounding text colour and the final "o" in brand red.
 * Keep the two in sync when either changes.
 */

export const BRAND_RED = "#E8192C";

export function MockitoMark({ className = "size-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" className={className} aria-hidden>
      <path
        d="M9 6h14"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path
        d="M10.5 6l1.5 18.6a3 3 0 0 0 3 2.9h2a3 3 0 0 0 3-2.9L21.5 6"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M14.5 25.5L20 3.5"
        stroke={BRAND_RED}
        strokeWidth="2.6"
        strokeLinecap="round"
        className="mk-slash"
      />
    </svg>
  );
}

export function MockitoWordmark({
  className = "text-lg font-bold tracking-tight",
  style,
}: {
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <span className={className} style={style}>
      mockit<span style={{ color: BRAND_RED }}>o</span>
    </span>
  );
}

/**
 * Mark + wordmark lockup for standalone brand moments (auth screen).
 * Everything is sized in `em` so the caller drives the whole lockup with a
 * single font-size — e.g. `text-[clamp(1.75rem,6vh,4.5rem)]` scales mark and
 * wordmark together with the viewport, keeping their proportions fixed.
 */
export function MockitoLockup({ className }: { className?: string }) {
  return (
    <div className={`flex items-center gap-0.35em ${className ?? ""}`}>
      <MockitoMark className="h-[1.15em] w-[1.15em] text-navy" />
      <MockitoWordmark className="text-[1em] font-extrabold tracking-tight" />
    </div>
  );
}
