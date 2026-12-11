import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";

const MIN_WIDTH = 190;
const MAX_WIDTH = 360;
const DEFAULT_WIDTH = 248;
const STEP = 16;
const KEY = "mockito-nav";

type Nav = { hidden: boolean; width: number };

const clamp = (width: number) => Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.round(width)));

function saved(): Nav {
  try {
    const value = JSON.parse(window.localStorage.getItem(KEY) ?? "") as Partial<Nav>;
    return { hidden: value.hidden === true, width: clamp(Number(value.width) || DEFAULT_WIDTH) };
  } catch {
    return { hidden: false, width: DEFAULT_WIDTH };
  }
}

const panelIcon = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden className="size-[18px]">
    <path d="M5 4h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 4v16" />
  </svg>
);

/**
 * The menu column on wide screens. Its edge drags to resize it, and dragging
 * past the narrowest width hides it; the button at the top left, or a drag from
 * the edge, brings it back. Arrow keys work on the edge, a double click resets.
 * Pages can make room for the button with `group-data-[nav=hidden]/shell:`.
 */
export function DesktopNav({
  brand,
  menu,
  children,
}: {
  brand: ReactNode;
  menu: ReactNode;
  /** The page beside the menu. */
  children: ReactNode;
}) {
  const [nav, setNav] = useState(saved);
  const [dragging, setDragging] = useState(false);
  // Hiding by drag keeps the width the drag started from.
  const startWidth = useRef(nav.width);
  const showRef = useRef<HTMLButtonElement>(null);
  const hideRef = useRef<HTMLButtonElement>(null);

  const update = (next: Nav) => {
    setNav(next);
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable: the choice just isn't remembered */
    }
  };
  // The button just pressed disappears, so hand focus to its counterpart.
  const toggle = (hidden: boolean) => {
    update({ ...nav, hidden });
    // After the slide: the menu cannot take focus while it is still invisible.
    window.setTimeout(() => (hidden ? showRef : hideRef).current?.focus(), 200);
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    startWidth.current = nav.width;
    setDragging(true);
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    // The menu starts at the left edge, so the pointer's x is its width.
    if (e.clientX < MIN_WIDTH / 2) update({ hidden: true, width: startWidth.current });
    else update({ hidden: false, width: clamp(e.clientX) });
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = { ArrowLeft: -STEP, ArrowRight: STEP }[e.key];
    if (!step) return;
    e.preventDefault();
    if (nav.hidden) {
      if (step > 0) update({ ...nav, hidden: false });
    } else if (step < 0 && nav.width <= MIN_WIDTH) update({ ...nav, hidden: true });
    else update({ hidden: false, width: clamp(nav.width + step) });
  };

  return (
    <div data-nav={nav.hidden ? "hidden" : "shown"} className={`group/shell min-[820px]:flex ${dragging ? "select-none" : ""}`}>
      {/* Stays mounted, so reopening is one quick slide from the left rather than
          the menu's first-load entrance again. The column clips a fixed-width,
          right-aligned body, which is what makes it slide. */}
      <aside
        inert={nav.hidden}
        style={{ width: nav.hidden ? 0 : nav.width }}
        className={`on-dark sticky top-0 hidden h-svh shrink-0 justify-end overflow-hidden bg-adm-ink text-white min-[820px]:flex ${
          nav.hidden ? "invisible" : "visible"
        } ${dragging ? "" : "transition-[width,visibility] duration-[180ms] ease-out motion-reduce:transition-none"}`}
      >
        <div style={{ width: nav.width }} className="flex h-full shrink-0 flex-col overflow-x-hidden overflow-y-auto">
            <div className="flex items-center justify-between gap-2 pt-7 pr-3 pb-6 pl-7">
              <div className="flex items-center gap-2">{brand}</div>
              <button
                ref={hideRef}
                type="button"
                aria-label="Hide menu"
                title="Hide menu"
                onClick={() => toggle(true)}
                className="grid size-8 shrink-0 cursor-pointer place-items-center rounded-lg text-adm-side-muted hover:bg-white/[0.08] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-white"
              >
                {panelIcon}
              </button>
            </div>
            {menu}
        </div>
      </aside>

      <div className={`sticky top-0 z-30 hidden h-svh w-0 shrink-0 min-[820px]:block`}>
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize menu"
          aria-valuenow={nav.hidden ? 0 : nav.width}
          aria-valuemin={0}
          aria-valuemax={MAX_WIDTH}
          tabIndex={0}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => setDragging(false)}
          onPointerCancel={() => setDragging(false)}
          onDoubleClick={() => update({ hidden: false, width: DEFAULT_WIDTH })}
          onKeyDown={onKeyDown}
          title="Drag to resize or hide. Double click to reset."
          className={`group absolute inset-y-0 w-2 cursor-col-resize touch-none focus-visible:outline-none ${nav.hidden ? "left-0" : "-left-1"}`}
        >
          <span
            aria-hidden
            className={`absolute inset-y-0 w-0.5 group-hover:bg-adm-field group-focus-visible:bg-adm-ink ${nav.hidden ? "left-0" : "left-[3px]"} ${dragging ? "!bg-adm-ink" : ""}`}
          />
        </div>
      </div>

      {nav.hidden && (
        <button
          ref={showRef}
          type="button"
          aria-label="Show menu"
          title="Show menu"
          onClick={() => toggle(false)}
          className="fixed top-2 left-2 z-30 hidden size-8 cursor-pointer place-items-center rounded-lg border border-adm-card bg-surface text-adm-ink shadow-[0_1px_2px_rgba(20,32,61,0.08)] hover:bg-adm-soft focus-visible:outline-2 focus-visible:outline-adm-ink min-[820px]:grid"
        >
          {/* Not the panel icon: the AI page has panel toggles right beside this. */}
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" aria-hidden className="size-[18px]">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      )}

      {children}
    </div>
  );
}
