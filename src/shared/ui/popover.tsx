import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

const EXIT_MS = 140;
const GAP = 6;
const EDGE = 8;

/**
 * A floating panel anchored to a control. Rendered in a portal with fixed
 * positioning so a dialog's scroll area never clips it, flipped above the
 * anchor when there is more room there. Animates in and out (see .pop-in).
 */
export function Popover({
  open,
  anchorRef,
  onClose,
  width,
  align = "start",
  children,
}: {
  open: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  onClose: () => void;
  /** Fixed width in px. Defaults to the anchor's width. */
  width?: number;
  /** Which edge of the anchor the panel lines up with. */
  align?: "start" | "end";
  children: ReactNode;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  // Stays mounted for the length of the exit after it closes.
  const [present, setPresent] = useState(open);
  if (open && !present) setPresent(true);

  useEffect(() => {
    if (open || !present) return;
    const id = window.setTimeout(() => setPresent(false), EXIT_MS);
    return () => window.clearTimeout(id);
  }, [open, present]);

  // Written straight to the node: runs after every render because filtering
  // changes the panel's height.
  const place = () => {
    const anchor = anchorRef.current?.getBoundingClientRect();
    const panel = panelRef.current;
    if (!anchor || !panel) return;
    const w = width ?? anchor.width;
    const h = panel.offsetHeight;
    const below = window.innerHeight - anchor.bottom - GAP - EDGE;
    const above = anchor.top - GAP - EDGE;
    const top = h > below && above > below;
    const y = top ? anchor.top - GAP - h : anchor.bottom + GAP;
    panel.dataset.side = top ? "top" : "bottom";
    panel.style.width = `${w}px`;
    panel.style.top = `${Math.max(EDGE, Math.min(y, window.innerHeight - h - EDGE))}px`;
    panel.style.left = `${Math.max(EDGE, Math.min(align === "end" ? anchor.right - w : anchor.left, window.innerWidth - w - EDGE))}px`;
  };
  useLayoutEffect(() => {
    if (open) place();
  });

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panelRef.current?.contains(target) && !anchorRef.current?.contains(target)) onClose();
    };
    document.addEventListener("pointerdown", onDown, true);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  });

  if (!present) return null;

  return createPortal(
    <div
      ref={panelRef}
      className={`fixed z-[60] rounded-xl border border-adm-card bg-surface shadow-[0_16px_40px_-16px_rgba(20,32,61,0.35)] ${
        open ? "pop-in" : "pop-out"
      }`}
    >
      {children}
    </div>,
    document.body,
  );
}
