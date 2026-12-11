import { useLayoutEffect, useRef } from "react";
import { MOTION, motion } from "@/shared/lib/motion";

/**
 * A single, restrained entrance: children of the container rise and fade in a
 * quick stagger. Used on dashboards, libraries and lists so data arriving
 * after a skeleton reads as one motion instead of a hard cut.
 *
 * Deliberately NOT ScrollTrigger/pinning/scrubbing: an exam product earns
 * trust through steadiness, and this is the one motion the surfaces need.
 * A no-op under prefers-reduced-motion, in a hidden tab, or before GSAP has
 * loaded (see shared/lib/motion) — content is never held back for it.
 *
 * `deps` re-runs the reveal when the content appears (e.g. after a query
 * resolves past the skeleton). Targets are `[data-reveal]` descendants, or the
 * container's direct children when `children` is true. At most 12 targets
 * animate; the rest appear at once so long lists never wait on a stagger.
 */
export function useStaggerReveal<T extends HTMLElement>(
  deps: unknown[] = [],
  { children = false }: { children?: boolean } = {},
) {
  const ref = useRef<T>(null);

  // useLayoutEffect, not useEffect: the tween hides the targets first, and in
  // an ordinary effect that reads as a one-frame flash of the final layout.
  useLayoutEffect(() => {
    const root = ref.current;
    const gsap = motion();
    if (!root || !gsap) return;

    const all = children
      ? Array.from(root.children)
      : Array.from(root.querySelectorAll("[data-reveal]"));
    const targets = all.slice(0, 12);
    if (!targets.length) return;

    const tween = gsap.from(targets, {
      autoAlpha: 0,
      y: 8,
      duration: MOTION.base,
      stagger: MOTION.stagger,
      clearProps: "opacity,visibility,transform",
    });
    return () => {
      tween.revert();
    };
    // The caller owns when the reveal re-runs (query state, route keys).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return ref;
}
