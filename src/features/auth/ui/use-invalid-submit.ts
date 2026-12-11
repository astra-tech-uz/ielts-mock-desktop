import { useCallback, useEffect, useState, type RefObject } from "react";
import { gsap } from "gsap";
import { prefersReducedMotion } from "@/shared/lib/motion";

export type FieldErrors = Record<string, string>;

function messageFor(el: HTMLInputElement): string {
  const label = el.dataset.label ?? "This field";
  const v = el.validity;
  if (v.valueMissing) return `${label} is required.`;
  if (v.typeMismatch) return "Enter a valid email address.";
  if (v.tooShort) return `Use at least ${el.minLength} characters.`;
  return el.validationMessage || "Check this field.";
}

/**
 * Surfaces the browser's own constraint validation (required, type, minLength:
 * the rules already declared on the inputs) in the page instead of the native
 * bubble. On an invalid submit it shakes the card and focuses the first
 * invalid field. It never decides what is valid.
 */
export function useInvalidSubmit(form: RefObject<HTMLFormElement | null>) {
  const [errors, setErrors] = useState<FieldErrors>({});

  useEffect(() => {
    const f = form.current;
    if (!f) return;
    let pending: HTMLInputElement[] = [];
    const onInvalid = (e: Event) => {
      e.preventDefault(); // suppress the native bubble; we render our own
      pending.push(e.target as HTMLInputElement);
      if (pending.length > 1) return;
      queueMicrotask(() => {
        const bad = pending;
        pending = [];
        setErrors(Object.fromEntries(bad.map((el) => [el.dataset.field ?? el.id, messageFor(el)])));
        bad[0]?.focus();
        const card = f.closest(".auth-card");
        if (card && !prefersReducedMotion()) shake(card);
      });
    };
    f.addEventListener("invalid", onInvalid, true);
    return () => f.removeEventListener("invalid", onInvalid, true);
  }, [form]);

  const clear = useCallback(
    (id: string) =>
      setErrors((prev) => {
        if (!(id in prev)) return prev;
        const rest = { ...prev };
        delete rest[id];
        return rest;
      }),
    [],
  );
  return { errors, clearError: clear };
}

export function shake(target: Element) {
  gsap.to(target, {
    keyframes: { x: [-9, 8, -5, 3, 0] },
    duration: 0.45,
    ease: "power2.out",
    clearProps: "transform",
  });
}

