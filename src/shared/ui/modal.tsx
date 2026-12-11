import type { ReactNode } from "react";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MOTION, motion } from "@/shared/lib/motion";

// The exit freezes the last open content in a ref and renders from it while
// the dialog fades out; reading that ref during render is the point.
/* eslint-disable react/refs */

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  /**
   * One line under the title saying what the dialog is for. Empty modals
   * read as unfinished; this is the cheapest fix that stays honest.
   */
  description?: string;
  children: ReactNode;
  /** Footer (usually action buttons). If omitted, no footer is rendered. */
  footer?: ReactNode;
  /** Width preset. Default `md`. */
  size?: "sm" | "md" | "lg" | "wide" | "xl";
  /** A mark before the title, such as an avatar. */
  leading?: ReactNode;
  /** An X in place of the word "Close". */
  closeIcon?: boolean;
}

const SIZE: Record<NonNullable<ModalProps["size"]>, string> = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  wide: "max-w-[36rem]",
  xl: "max-w-4xl",
};

/**
 * Accessible modal dialog. Renders into a portal, traps Tab focus inside,
 * closes on Escape, and locks body scroll while open. Opens with the CSS
 * `modal-panel` entrance; closes with a short GSAP fade-and-settle so the
 * dialog no longer snaps out of existence. The dialog stays mounted (inert)
 * for those ~150ms, then unmounts.
 */
export function Modal({ open, onClose, title, description, children, footer, size = "md", leading, closeIcon = false }: ModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // Mounted while open, and for the length of the exit after it closes.
  const [present, setPresent] = useState(open);
  if (open && !present) setPresent(true);
  // Callers often clear the data a dialog shows in the same update that
  // closes it; render the last open content during the exit so it fades out
  // as it was instead of flashing empty.
  const shown = useRef({ title, description, children, footer, leading });
  if (open) shown.current = { title, description, children, footer, leading };
  const view = shown.current;

  useLayoutEffect(() => {
    if (open || !present) return;
    const gsap = motion();
    const panel = dialogRef.current;
    const backdrop = backdropRef.current;
    if (!gsap || !panel || !backdrop) {
      setPresent(false);
      return;
    }
    const finish = () => setPresent(false);
    const tl = gsap.timeline({ onComplete: finish });
    tl.to(panel, { autoAlpha: 0, y: 6, scale: 0.99, duration: MOTION.fast, ease: MOTION.easeIn }, 0);
    tl.to(backdrop, { autoAlpha: 0, duration: MOTION.fast, ease: MOTION.easeIn }, 0.02);
    // GSAP ticks on animation frames, which stop in a background tab. A timer
    // guarantees the (invisible, inert) overlay never outlives its exit.
    const fallback = window.setTimeout(finish, 400);
    return () => {
      window.clearTimeout(fallback);
      tl.kill();
      // Reopened mid-exit: the dialog must not stay faded out.
      gsap.set([panel, backdrop], { clearProps: "all" });
    };
  }, [open, present]);

  // Read through a ref: callers often pass a new function every render, and
  // re-running the effect below would yank focus back to the first field.
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeRef.current();
        return;
      }
      if (event.key !== "Tab" || !dialogRef.current) return;
      const focusable = [
        ...dialogRef.current.querySelectorAll<HTMLElement>(
          "button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])",
        ),
      ].filter((element) => element.offsetParent !== null);
      if (!focusable.length) {
        event.preventDefault();
        dialogRef.current.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const target = dialogRef.current?.querySelector<HTMLElement>("[data-autofocus]") ?? dialogRef.current;
    target?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, [open]);

  if (!present) return null;

  return createPortal(
    <div
      ref={backdropRef}
      // Closing: inert, so a second click cannot land on a dialog that is
      // already on its way out.
      inert={!open}
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy/40 p-4 modal-backdrop"
      onMouseDown={(event) => {
        if (open && event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={`modal-panel flex max-h-[calc(100dvh-2rem)] w-full ${SIZE[size]} flex-col overflow-hidden rounded-2xl border border-line-strong bg-surface shadow-xl outline-none`}
      >
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-line px-5 py-3">
          {view.leading}
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="text-base font-bold break-words text-navy">
              {view.title}
            </h2>
            {view.description && (
              <p className="mt-0.5 text-xs text-muted">{view.description}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="min-h-11 min-w-11 shrink-0 cursor-pointer rounded-md px-3 py-2 text-sm text-muted hover:bg-canvas hover:text-navy"
          >
            {closeIcon ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden className="mx-auto size-4">
                <path d="M6 6l12 12M18 6 6 18" />
              </svg>
            ) : (
              "Close"
            )}
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 text-sm text-navy">{view.children}</div>
        {view.footer && (
          <div className="flex shrink-0 flex-wrap justify-end gap-2 border-t border-line px-5 py-3">{view.footer}</div>
        )}
      </div>
    </div>,
    document.body,
  );
}
