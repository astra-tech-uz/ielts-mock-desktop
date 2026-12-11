import type { ButtonHTMLAttributes } from "react";

const variants = {
  primary: "bg-navy text-white hover:bg-navy-light active:scale-[0.98]",
  secondary: "bg-canvas text-navy hover:bg-line active:scale-[0.98]",
  outline: "border border-adm-field bg-surface text-navy hover:border-navy active:scale-[0.98]",
  danger: "bg-brand text-white hover:bg-brand-dark active:scale-[0.98]",
  ghost: "text-muted hover:bg-canvas hover:text-navy",
} as const;

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: keyof typeof variants;
  loading?: boolean;
}

export function Button({ variant = "primary", loading, className = "", children, disabled, ...rest }: ButtonProps) {
  return (
    <button
      className={`inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      aria-disabled={disabled || loading || undefined}
      {...rest}
    >
      {loading && (
        <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />
      )}
      {children}
    </button>
  );
}
