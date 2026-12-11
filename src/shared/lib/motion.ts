/**
 * The one motion layer for the app.
 *
 * GSAP is loaded lazily and kept out of the first-paint bundle: `preloadMotion`
 * fetches it when the browser is idle after boot, and every helper here reads
 * the already-loaded module synchronously. Until it arrives (or when the user
 * asks for reduced motion) the helpers do nothing and content simply appears —
 * motion is a finish, never a gate on what the candidate can see.
 *
 * Only `opacity` and `transform` are animated, so every tween composites on
 * the GPU and never triggers layout.
 */
import type { gsap as GsapType } from "gsap";

type Gsap = typeof GsapType;

let gsapRef: Gsap | null = null;
let loading: Promise<Gsap> | null = null;

/** Shared, calm timings. Nothing in the product moves for longer than this. */
export const MOTION = {
  fast: 0.16,
  base: 0.26,
  slow: 0.4,
  ease: "power2.out",
  easeIn: "power1.in",
  stagger: 0.04,
} as const;

export function loadGsap(): Promise<Gsap> {
  if (gsapRef) return Promise.resolve(gsapRef);
  loading ??= import("gsap").then((mod) => {
    gsapRef = mod.gsap;
    gsapRef.defaults({ ease: MOTION.ease, duration: MOTION.base });
    return gsapRef;
  });
  return loading;
}

/** Fetch GSAP once the main thread is idle; call once at boot. */
export function preloadMotion() {
  if (typeof window === "undefined") return;
  const idle =
    window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 600));
  idle(() => void loadGsap());
}

let reducedQuery: MediaQueryList | null = null;
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  reducedQuery ??= window.matchMedia("(prefers-reduced-motion: reduce)");
  return reducedQuery.matches;
}

/**
 * GSAP when it is loaded and motion is welcome, otherwise null. Callers treat
 * null as "show the final state now".
 */
export function motion(): Gsap | null {
  if (!gsapRef || prefersReducedMotion()) return null;
  // A hidden tab never paints, so a tween there only delays the final state.
  if (document.visibilityState === "hidden") return null;
  return gsapRef;
}
