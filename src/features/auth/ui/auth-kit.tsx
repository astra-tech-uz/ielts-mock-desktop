import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
  type ReactNode,
} from "react";
import { gsap } from "gsap";
import { prefersReducedMotion } from "@/shared/lib/motion";

/**
 * Presentation-only building blocks for the auth screens. They carry no auth
 * logic: forms keep their own state and mutations and just render these.
 */

/** Error text that slides in; also used for the server-error alert. */
export function AuthError({
  id,
  children,
  className = "auth-error",
}: {
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.from(el, { y: -4, opacity: 0, duration: 0.25, ease: "power2.out", clearProps: "opacity,transform" });
    }, el);
    return () => ctx.revert();
  }, []);
  return (
    <p ref={ref} id={id} role="alert" className={className}>
      {children}
    </p>
  );
}

/* ---------- fields ---------- */

const Eye = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);
const EyeOff = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M9.9 5.2A10 10 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6A16.6 16.6 0 0 0 2 12s3.6 7 10 7a9.7 9.7 0 0 0 5.4-1.6" />
    <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2M3 3l18 18" />
  </svg>
);

type InputProps = Omit<ComponentPropsWithoutRef<"input">, "id" | "className"> & {
  label: string;
  /** Key used for this field's error message (matches the form's state key). */
  field: string;
  error?: string;
  /** Renders a show/hide button inside the field (use with type="password"). */
  revealable?: boolean;
};

export function AuthField({ label, field, error, revealable, type, ...rest }: InputProps) {
  const id = useId();
  const errId = `${id}-error`;
  const [shown, setShown] = useState(false);
  const effectiveType = revealable && shown ? "text" : type;
  return (
    <div className="a-item">
      <label htmlFor={id} className="auth-label">
        {label}
      </label>
      <div className="auth-input-wrap">
        <input
          {...rest}
          id={id}
          type={effectiveType}
          data-label={label}
          data-field={field}
          className={`auth-input${revealable ? " has-toggle" : ""}`}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errId : undefined}
        />
        {revealable && (
          <button
            type="button"
            className="auth-toggle"
            aria-label={shown ? "Hide password" : "Show password"}
            aria-pressed={shown}
            onClick={() => setShown((s) => !s)}
          >
            {shown ? EyeOff : Eye}
          </button>
        )}
      </div>
      {error && <AuthError id={errId}>{error}</AuthError>}
    </div>
  );
}

/* ---------- submit ---------- */

export type SubmitState = "idle" | "loading" | "success";

export function AuthSubmit({
  state,
  labels,
}: {
  state: SubmitState;
  labels: { idle: string; loading: string; success: string };
}) {
  const check = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    if (state !== "success" || !check.current || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        check.current,
        { scale: 0, rotation: -25 },
        { scale: 1, rotation: 0, duration: 0.5, ease: "back.out(2.4)", clearProps: "transform" },
      );
    });
    return () => ctx.revert();
  }, [state]);

  return (
    <button
      type="submit"
      className="auth-submit a-item"
      disabled={state !== "idle"}
      aria-busy={state === "loading" || undefined}
    >
      {state === "loading" && <span className="auth-spinner" aria-hidden />}
      {state === "success" && (
        <svg ref={check} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      )}
      <span>{labels[state]}</span>
    </button>
  );
}
