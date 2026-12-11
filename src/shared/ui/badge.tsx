import type { HTMLAttributes } from "react";

const tones = {
  gray: "bg-canvas text-muted",
  green: "bg-green-100 text-green-700",
  amber: "bg-amber-100 text-amber-700",
  red: "bg-red-100 text-red-700",
  blue: "bg-blue-100 text-blue-700",
  navy: "bg-navy/10 text-navy",
  brand: "bg-brand/10 text-brand-dark",
} as const;

export type BadgeTone = keyof typeof tones;

export function Badge({
  tone = "gray",
  className = "",
  ...rest
}: HTMLAttributes<HTMLSpanElement> & { tone?: BadgeTone }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${tones[tone]} ${className}`}
      {...rest}
    />
  );
}

/** Plain status metadata: no dot, pill, border, or background. */
const statusStyles: Record<string, string> = {
  draft: "text-muted",
  published: "text-navy",
  completed: "text-navy",
  locked: "text-amber-800",
  in_progress: "text-brand-dark",
  scheduled: "text-muted",
  cancelled: "text-brand-dark",
};

export function StatusBadge({ status }: { status: string }) {
  const style = statusStyles[status] ?? statusStyles.draft;

  return (
    <span className={`inline-block text-xs font-medium first-letter:uppercase ${style}`}>{status.replace(/_/g, " ")}</span>
  );
}
