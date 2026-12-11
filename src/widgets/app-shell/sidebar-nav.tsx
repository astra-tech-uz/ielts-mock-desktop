import { useLayoutEffect, useRef } from "react";
import { NavLink } from "react-router";
import { gsap } from "gsap";
import { prefersReducedMotion } from "@/shared/lib/motion";
import { Icon, type IconName } from "./nav-icons";

export type NavItem = { to: string; label: string; icon: IconName; end?: boolean };
export type NavGroup = { title?: string; items: NavItem[] };

/**
 * The primary navigation. A single highlight element slides between items on
 * hover (GSAP y/height); with reduced motion each item falls back to a plain
 * CSS hover background.
 */
export function SidebarNav({
  groups,
  onNavigate,
}: {
  groups: NavGroup[];
  onNavigate: () => void;
}) {
  const navRef = useRef<HTMLElement>(null);
  const hlRef = useRef<HTMLSpanElement>(null);
  const shown = useRef(false);
  const animated = !prefersReducedMotion();

  // Entrance: items fade in from the left with a short stagger.
  useLayoutEffect(() => {
    const el = navRef.current;
    if (!el || !animated) return;
    const ctx = gsap.context(() => {
      gsap.from("[data-nav-item]", {
        x: -10,
        opacity: 0,
        duration: 0.45,
        stagger: 0.03,
        ease: "power3.out",
        clearProps: "opacity,transform",
      });
    }, el);
    return () => ctx.revert();
  }, [animated]);

  const moveTo = (item: HTMLElement) => {
    const hl = hlRef.current;
    if (!hl || !animated) return;
    const props = { y: item.offsetTop, height: item.offsetHeight };
    if (!shown.current) {
      gsap.set(hl, props); // first entry: appear in place, then fade in
      shown.current = true;
    } else {
      gsap.to(hl, { ...props, duration: 0.28, ease: "power3.out", overwrite: "auto" });
    }
    gsap.to(hl, { opacity: 1, duration: 0.2, overwrite: false });
  };
  const leave = () => {
    if (!animated) return;
    shown.current = false;
    gsap.to(hlRef.current, { opacity: 0, duration: 0.2, ease: "power2.out", overwrite: "auto" });
  };

  return (
    <nav
      ref={navRef}
      aria-label="Main"
      onMouseLeave={leave}
      className="relative flex-1 px-4 pb-4"
    >
      <span
        ref={hlRef}
        aria-hidden
        className="pointer-events-none absolute top-0 right-4 left-4 rounded-lg bg-white/[0.06] opacity-0"
      />
      {groups.map((group, index) => (
        <div key={group.title ?? `group-${index}`} className="flex flex-col gap-0.5">
          {group.title && (
            <p className="mt-[18px] mb-1 px-3 text-[11px] font-bold tracking-[0.08em] text-adm-side-muted uppercase">
              {group.title}
            </p>
          )}
          {!group.title && index > 0 && <div className="h-[18px]" aria-hidden />}
          {group.items.map(({ to, label, icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              data-nav-item
              onClick={onNavigate}
              onMouseEnter={(e) => moveTo(e.currentTarget)}
              onFocus={(e) => moveTo(e.currentTarget)}
              className={({ isActive }) =>
                `relative flex h-10 items-center gap-3 rounded-lg px-3 text-[13.5px] font-medium focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-white ${
                  isActive
                    ? "bg-white/[0.09] text-white before:absolute before:top-2.5 before:bottom-2.5 before:left-0 before:w-[3px] before:rounded-full before:bg-adm-accent"
                    : `text-adm-side-text hover:text-white ${animated ? "" : "hover:bg-white/[0.06]"}`
                }`
              }
            >
              <Icon name={icon} />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  );
}
