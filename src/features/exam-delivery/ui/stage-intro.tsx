import type { ReactNode } from "react";

type Module = "listening" | "reading" | "writing";

/**
 * Inline lucide-style stroke icons. Kept inline (no extra dependency) so
 * the bundle stays small and the icons inherit `currentColor` cleanly.
 */
const ICONS: Record<Module, ReactNode> = {
  listening: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Headphones */}
      <path d="M4 13a8 8 0 0 1 16 0" />
      <path d="M4 13v3a2 2 0 0 0 2 2h1a1 1 0 0 0 1-1v-4a1 1 0 0 0-1-1H4z" />
      <path d="M20 13v3a2 2 0 0 1-2 2h-1a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1h3z" />
    </svg>
  ),
  reading: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Open book */}
      <path d="M12 6.5c-1.5-1.5-4-2-7-2v13c3 0 5.5.5 7 2" />
      <path d="M12 6.5c1.5-1.5 4-2 7-2v13c-3 0-5.5.5-7 2" />
      <path d="M12 6.5v13" />
    </svg>
  ),
  writing: (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {/* Fountain pen nib */}
      <path d="M16 4l4 4-9 9-5 1 1-5z" />
      <path d="M14 6l4 4" />
      <path d="M9 14l-3 6" />
    </svg>
  ),
};

const ARROW_ICON = (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2.5}
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="5" y1="12" x2="19" y2="12" />
    <polyline points="12 5 19 12 12 19" />
  </svg>
);

/** Per-module accent tokens. Single source of truth so all three intros
 *  feel like part of the same design system. */
const ACCENT: Record<
  Module,
  {
    /** Tailwind classes for the icon badge background. */
    badge: string;
    /** Tailwind classes for the warning's left accent bar + tone. */
    warning: string;
    /** Tailwind classes for the CTA. */
    cta: string;
    ctaHover: string;
  }
> = {
  listening: {
    badge: "bg-navy text-white",
    warning: "border-l-brand bg-brand/[0.05] text-ink/80",
    cta: "bg-navy",
    ctaHover: "hover:bg-navy-light",
  },
  reading: {
    badge: "bg-navy text-white",
    warning: "border-l-navy/40 bg-canvas text-ink/80",
    cta: "bg-navy",
    ctaHover: "hover:bg-navy-light",
  },
  writing: {
    badge: "bg-navy text-white",
    warning: "border-l-navy/40 bg-canvas text-ink/80",
    cta: "bg-navy",
    ctaHover: "hover:bg-navy-light",
  },
};

export interface StageStat {
  /** Big number / short value rendered in tabular numerals. */
  value: string;
  /** Small uppercase label below the value. */
  label: string;
}

export interface StageIntroProps {
  module: Module;
  /** Big card heading (e.g. "Listening test"). */
  title: string;
  /** One-line subtitle under the title. */
  subtitle: string;
  /** 1-2 sentence description. Kept brief - the card is intentionally
   *  compact so it doesn't compete with the actual test content. */
  description: string;
  /** 3 stat tiles (time / count / format). */
  stats: [StageStat, StageStat, StageStat];
  /** Bold call-to-action label. */
  ctaLabel: string;
  onCta: () => void;
  loading?: boolean;
  /** Single bold warning the candidate must read (compact one-liner). */
  warning?: string;
  /** Optional control under the warning (the Listening sound check). */
  extra?: ReactNode;
}

/**
 * Shared intro screen for the three delivery stages. Designed to be
 * minimal: a single bordered card with a small icon, title, one-paragraph
 * description, a 3-stat row, a quiet one-line warning, and one CTA.
 * No chips, no decorative stripes, no tip lists - the test content is
 * what matters once the candidate clicks through.
 */
export function StageIntro({
  module,
  title,
  subtitle,
  description,
  stats,
  ctaLabel,
  onCta,
  loading,
  warning,
  extra,
}: StageIntroProps) {
  const a = ACCENT[module];
  return (
    <div className="mx-auto w-full max-w-xl">
      {/* Height-aware padding. The card is ~448px tall, so on a short viewport
          (a 13" laptop at 500px, or a tablet in landscape with browser chrome
          subtracted) `p-8` pushed the CTA below the fold — the one control the
          screen exists for. Vertical padding now scales with the viewport and
          the gaps tighten in the same proportion, so the CTA stays reachable
          from ~440px of height upward without the card feeling cramped when
          there is room.

          Vertical ONLY. Horizontal padding is deliberately left alone: measure
          is a function of width, and clamping it on height made the card
          change width as the window resized, which read as a layout jump. */}
      <div className="modal-panel rounded-3xl border border-hairline bg-surface p-[clamp(1rem,4vh,2rem)] shadow-[0_24px_60px_-28px_rgba(11,22,48,0.28)] sm:p-[clamp(1.5rem,4.5vh,2.5rem)]">
        {/* Header: small icon + title + subtitle */}
        <div className="flex items-start gap-3.5">
          <div
            className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${a.badge}`}
          >
            <span className="block size-5">{ICONS[module]}</span>
          </div>
          <div className="min-w-0 flex-1 space-y-1 pt-0.5">
            <h2 className="text-[1.4rem] font-semibold leading-tight tracking-tight text-navy">
              {title}
            </h2>
            <p className="text-[13px] font-medium leading-snug text-muted">
              {subtitle}
            </p>
          </div>
        </div>

        {/* Description */}
        <p className="mt-[clamp(0.75rem,2.5vh,1.25rem)] text-[14px] leading-[1.65] text-ink/75">
          {description}
        </p>

        {/* Stat row */}
        <dl className="mt-[clamp(0.75rem,2.5vh,1.5rem)] grid grid-cols-3 divide-x divide-line/70 overflow-hidden rounded-2xl bg-canvas">
          {stats.map((s) => (
            <div
              key={s.label}
              className="px-3 py-[clamp(0.5rem,1.8vh,0.75rem)] text-center"
            >
              <dd className="text-xl font-semibold tabular-nums leading-none text-navy">
                {s.value}
              </dd>
              <dt className="mt-1.5 text-[11px] font-medium text-muted">
                {s.label}
              </dt>
            </div>
          ))}
        </dl>

        {/* Warning - one quiet line with a left accent bar */}
        {warning && (
          <p
            className={`mt-[clamp(0.75rem,2.5vh,1.25rem)] rounded-r-lg border-l-2 px-3.5 py-2.5 text-[13px] leading-relaxed ${a.warning}`}
          >
            {warning}
          </p>
        )}

        {extra}

        {/* CTA */}
        <button
          type="button"
          onClick={onCta}
          disabled={loading}
          className={`group mt-[clamp(0.75rem,2.5vh,1.5rem)] flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl ${a.cta} px-5 py-3 text-[15px] font-semibold text-white shadow-[0_1px_2px_rgba(11,22,48,0.25)] ${a.ctaHover} active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60`}
        >
          <span>{loading ? "Starting..." : ctaLabel}</span>
          {!loading && (
            <span className="block size-4 transition-transform duration-150 group-hover:translate-x-0.5">
              {ARROW_ICON}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}
