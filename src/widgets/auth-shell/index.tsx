import { useLayoutEffect, useRef, type ReactNode } from "react";
import { gsap } from "gsap";
import { MockitoLockup } from "@/shared/ui";
import { prefersReducedMotion } from "@/shared/lib/motion";
import "./auth.css";

/** Shared public authentication layout. Features own forms; this widget owns framing only. */
export function AuthShell({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const root = useRef<HTMLElement>(null);

  // Page-load timeline. Everything is visible at rest: GSAP only animates
  // *from* a hidden state and clears its inline styles when each tween ends.
  useLayoutEffect(() => {
    const el = root.current;
    if (!el || prefersReducedMotion()) return;
    const ctx = gsap.context(() => {
      const clear = "opacity,transform";
      const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
      tl.from(".auth-logo", { y: -10, opacity: 0, duration: 0.6, clearProps: clear }, 0);
      const slash = el.querySelector<SVGPathElement>(".mk-slash");
      if (slash) {
        const len = slash.getTotalLength();
        tl.fromTo(
          slash,
          { strokeDasharray: len, strokeDashoffset: len },
          {
            strokeDashoffset: 0,
            duration: 0.7,
            ease: "power2.inOut",
            clearProps: "strokeDasharray,strokeDashoffset",
          },
          0.2,
        );
      }
      tl.from(".auth-card", { y: 18, opacity: 0, duration: 0.7, clearProps: clear }, 0.25);
      tl.from(
        ".a-item",
        { y: 10, opacity: 0, duration: 0.5, stagger: 0.07, clearProps: clear },
        0.5,
      );
      tl.from(".auth-footer", { opacity: 0, duration: 0.5, clearProps: "opacity" }, ">-0.1");
    }, el);
    return () => ctx.revert();
  }, []);

  const tilt = (deg: number) => {
    if (prefersReducedMotion()) return;
    const mark = root.current?.querySelector(".auth-logo svg");
    if (!mark) return;
    gsap.to(mark, {
      rotation: deg,
      duration: 0.5,
      ease: "back.out(3)",
      transformOrigin: "50% 60%",
      overwrite: "auto",
      clearProps: deg === 0 ? "transform" : undefined,
    });
  };

  return (
    <main ref={root} className="auth-page">
      <div className="auth-column">
        {/* The tilt targets the cup only; the wordmark stays still. */}
        <div
          className="auth-logo-wrap"
          onMouseEnter={() => tilt(-8)}
          onMouseLeave={() => tilt(0)}
        >
          <MockitoLockup className="auth-logo" />
        </div>
        {children}
        <p className="auth-footer">
          Need help? Ask your exam center.
          {footer}
        </p>
      </div>
    </main>
  );
}
