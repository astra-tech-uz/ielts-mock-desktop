import type { InputHTMLAttributes } from "react";

/** A native checkbox, kept for keyboard and screen readers, drawn in the app's style. */
export function Checkbox({ className = "", ...rest }: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  return (
    <span className={`relative inline-grid size-[18px] shrink-0 place-items-center ${className}`}>
      <input
        type="checkbox"
        className="peer absolute inset-0 m-0 cursor-pointer appearance-none rounded-[6px] border border-adm-field bg-surface transition-colors duration-200 checked:border-adm-ink checked:bg-adm-ink hover:border-adm-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-adm-ink"
        {...rest}
      />
      <svg
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.6}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        className="pointer-events-none relative size-3.5 text-white [stroke-dasharray:20] [stroke-dashoffset:20] transition-[stroke-dashoffset] duration-200 ease-out peer-checked:[stroke-dashoffset:0]"
      >
        <path d="m4.5 10.5 3.5 3.5 7.5-8" />
      </svg>
    </span>
  );
}
