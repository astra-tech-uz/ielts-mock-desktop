import type { ComponentPropsWithRef, LabelHTMLAttributes, SelectHTMLAttributes } from "react";

/*
 * border-line-strong (3.36:1) rather than border-line (1.27:1) so the control
 * boundary meets WCAG 1.4.11; placeholder:text-slate-600 (7.58:1) rather than
 * slate-400 (2.56:1) so hint text meets WCAG AA for text.
 */
const base =
  "h-10 w-full rounded-[10px] border border-line-strong bg-surface px-3.5 text-sm text-navy placeholder:text-slate-600 focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/15 aria-invalid:border-adm-fail disabled:opacity-50";

export function Input({ className = "", ...rest }: ComponentPropsWithRef<"input">) {
  return <input className={`${base} ${className}`} {...rest} />;
}

export function Select({ className = "", children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    // appearance-none + a painted chevron: the native control's arrow is the
    // one element that looked unstyled next to every branded control. The
    // caller's width classes style the wrapper so the chevron anchors to the
    // control, not the text.
    <span className={`relative inline-block w-full ${className}`}>
      <select
        className={`${base} cursor-pointer appearance-none pr-9`}
        {...rest}
      >
        {children}
      </select>
      <svg
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted"
      >
        <path d="m5 7.5 5 5 5-5" />
      </svg>
    </span>
  );
}

export function Field({
  label,
  hint,
  error,
  children,
  ...rest
}: LabelHTMLAttributes<HTMLLabelElement> & {
  label: string;
  /**
   * Optional helper text. Rendered below the label and above the control, so
   * it reads as a label extension rather than as an error.
   */
  hint?: string;
  /** Optional validation message. Rendered below the control. */
  error?: string;
}) {
  return (
    <label className="block" {...rest}>
      <span className="block text-sm font-semibold text-navy">{label}</span>
      {hint && (
        <span className="mt-1 block text-[12.5px] leading-snug text-muted">
          {hint}
        </span>
      )}
      {/* 10px between the label/helper block and the control itself. */}
      <div className="mt-2.5">{children}</div>
      {error && (
        <span role="alert" className="mt-1.5 block text-xs font-medium text-brand-dark">
          {error}
        </span>
      )}
    </label>
  );
}

/** Multiline control: 14/16px padding, 120px min height, vertical resize
 *  only, 10px radius, visible focus ring — the calm counterpart to Input. */
export function Textarea({ className = "", ...rest }: ComponentPropsWithRef<"textarea">) {
  return (
    <textarea
      className={`${base} h-auto min-h-[120px] resize-y px-4 py-3.5 leading-normal ${className}`}
      {...rest}
    />
  );
}
