import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { createPortal } from "react-dom";

export interface ChoiceOption {
  value: string;
  /** The exam letter or numeral: "A", "iv". */
  mark: string;
  text: string;
}

/** Fired on the hidden select when its value is set from code (a restored answer). */
export const CHOICE_SYNC_EVENT = "choice-sync";

const GAP = 6;
const EDGE = 8;
const EXIT_MS = 140;

/**
 * The answer picker for matching questions in the exam.
 *
 * A native `<select>` stays underneath, visually hidden, as the one source of
 * truth: the exam renderer reads it, restores saved answers into it and
 * listens for its `change` event, exactly as before. This component only
 * draws the control and the list and writes the choice back to it.
 *
 * The list opens in a portal (so a scrolling pane never clips it) and copies
 * the exam's colour theme and text size from the control, so reverse and
 * khaki contrast and the large text setting look the same in the list.
 */
export function ChoiceSelect({
  questionId,
  ariaLabel,
  options,
  placeholder = "Choose…",
}: {
  questionId: string;
  ariaLabel: string;
  options: ChoiceOption[];
  placeholder?: string;
}) {
  const selectRef = useRef<HTMLSelectElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const [value, setValue] = useState("");
  const [open, setOpen] = useState(false);
  const [present, setPresent] = useState(false);
  const [active, setActive] = useState(0);
  if (open && !present) setPresent(true);

  // Follow the hidden select when an answer is restored into it.
  useEffect(() => {
    const select = selectRef.current;
    if (!select) return;
    const sync = () => setValue(select.value);
    sync();
    select.addEventListener(CHOICE_SYNC_EVENT, sync);
    select.addEventListener("change", sync);
    return () => {
      select.removeEventListener(CHOICE_SYNC_EVENT, sync);
      select.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    if (open || !present) return;
    const t = window.setTimeout(() => setPresent(false), EXIT_MS);
    return () => window.clearTimeout(t);
  }, [open, present]);

  const selected = options.find((o) => o.value === value);

  const show = () => {
    if (selectRef.current?.matches(":disabled")) return;
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const close = () => setOpen(false);
  const pick = (option: ChoiceOption | undefined) => {
    const select = selectRef.current;
    if (!option || !select) return;
    if (select.value !== option.value) {
      select.value = option.value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
    }
    setValue(option.value);
    close();
    buttonRef.current?.focus({ preventScroll: true });
  };

  // Place the list under the control (or above it when there is more room),
  // in the control's own colours and text size.
  const place = () => {
    const button = buttonRef.current;
    const panel = panelRef.current;
    if (!button || !panel) return;
    const a = button.getBoundingClientRect();
    const style = getComputedStyle(button);
    panel.style.color = style.color;
    panel.style.fontSize = style.fontSize;
    const bg = style.getPropertyValue("--exam-bg").trim() || "#ffffff";
    panel.style.background = bg;
    panel.style.setProperty("--exam-bg", bg);
    const w = Math.max(a.width, 260);
    const h = panel.offsetHeight;
    const below = window.innerHeight - a.bottom - GAP - EDGE;
    const above = a.top - GAP - EDGE;
    const top = h > below && above > below;
    panel.dataset.side = top ? "top" : "bottom";
    panel.style.width = `${w}px`;
    panel.style.maxHeight = `${Math.max(160, top ? above : below)}px`;
    const y = top ? a.top - GAP - Math.min(h, above) : a.bottom + GAP;
    panel.style.top = `${Math.max(EDGE, y)}px`;
    panel.style.left = `${Math.max(EDGE, Math.min(a.right - w, window.innerWidth - w - EDGE))}px`;
  };
  useLayoutEffect(() => {
    if (present) place();
  });

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!panelRef.current?.contains(target) && !buttonRef.current?.contains(target)) close();
    };
    document.addEventListener("pointerdown", onDown, true);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    panelRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
    return () => {
      document.removeEventListener("pointerdown", onDown, true);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  });

  const onKeyDown = (event: KeyboardEvent) => {
    const k = event.key;
    if (k === "ArrowDown" || k === "ArrowUp") {
      event.preventDefault();
      if (!open) return show();
      const step = k === "ArrowDown" ? 1 : -1;
      setActive((i) => (i + step + options.length) % options.length);
    } else if (k === "Home" || k === "End") {
      if (!open) return;
      event.preventDefault();
      setActive(k === "Home" ? 0 : options.length - 1);
    } else if (k === "Enter" || k === " ") {
      event.preventDefault();
      if (open) pick(options[active]);
      else show();
    } else if (k === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (k === "Tab") {
      close();
    } else if (open && /^[a-z0-9]$/i.test(k)) {
      // Typing a letter jumps to that option: "C" in a list of letters.
      const i = options.findIndex((o) => o.mark.toLowerCase().startsWith(k.toLowerCase()));
      if (i >= 0) setActive(i);
    }
  };

  return (
    <span className="relative inline-flex w-[min(20rem,48%)] shrink-0">
      <select
        ref={selectRef}
        data-question-id={questionId}
        defaultValue=""
        aria-label={ariaLabel}
        tabIndex={-1}
        aria-hidden
        // A jump from the question palette focuses the question: hand it on.
        onFocus={() => buttonRef.current?.focus()}
        className="sr-only"
      >
        <option value="" disabled>
          {placeholder}
        </option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.mark} — {o.text}
          </option>
        ))}
      </select>
      <button
        ref={buttonRef}
        type="button"
        role="combobox"
        aria-label={selected ? `${ariaLabel}: ${selected.mark}, ${selected.text}` : ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        onClick={() => (open ? close() : show())}
        onKeyDown={onKeyDown}
        className={`flex min-h-10 w-full cursor-pointer items-center gap-2.5 rounded-xl border bg-transparent py-1.5 pr-2.5 pl-2 text-left transition-[border-color,box-shadow] focus-visible:outline-none ${
          open
            ? "border-current/60 ring-[3px] ring-current/10"
            : selected
              ? "border-current/35 hover:border-current/55"
              : "border-current/20 hover:border-current/40"
        } focus-visible:border-current/60 focus-visible:ring-[3px] focus-visible:ring-current/10`}
      >
        {selected ? (
          <>
            <span className="inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md bg-current/10 px-1 text-[0.8em] font-bold">
              {selected.mark}
            </span>
            <span className="min-w-0 flex-1 truncate text-[0.95em]">{selected.text}</span>
          </>
        ) : (
          <span className="min-w-0 flex-1 truncate pl-1 text-[0.95em] opacity-55">{placeholder}</span>
        )}
        <svg
          viewBox="0 0 20 20"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden
          className={`size-4 shrink-0 opacity-60 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
        >
          <path d="m5 7.5 5 5 5-5" />
        </svg>
      </button>

      {present &&
        createPortal(
          <div
            ref={panelRef}
            className={`fixed z-[60] flex flex-col overflow-hidden rounded-xl border border-current/15 shadow-[0_18px_44px_-18px_rgba(11,22,48,0.45)] ${
              open ? "pop-in" : "pop-out"
            }`}
          >
            <ul
              id={listId}
              role="listbox"
              aria-label={ariaLabel}
              onMouseDown={(e) => e.preventDefault()}
              className="overflow-y-auto overscroll-contain p-1.5"
            >
              {options.map((o, i) => {
                const isSel = o.value === value;
                return (
                  <li
                    key={o.value}
                    id={`${listId}-${i}`}
                    role="option"
                    aria-selected={isSel}
                    data-active={i === active}
                    onMouseMove={() => setActive(i)}
                    onClick={() => pick(o)}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-lg px-2 py-2 transition-colors ${
                      i === active ? "bg-current/[0.07]" : ""
                    }`}
                  >
                    <span
                      className={`mt-px inline-flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md px-1 text-[0.8em] font-bold ${
                        isSel ? "bg-current" : "bg-current/10"
                      }`}
                    >
                      <span className={isSel ? "text-[var(--exam-bg)]" : ""}>{o.mark}</span>
                    </span>
                    <span className={`min-w-0 flex-1 pt-0.5 text-[0.95em] leading-snug ${isSel ? "font-semibold" : ""}`}>
                      {o.text}
                    </span>
                    <svg
                      viewBox="0 0 20 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth={2.2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden
                      className={`mt-1 size-4 shrink-0 ${isSel ? "" : "invisible"}`}
                    >
                      <path d="m4 10.5 4 4 8-9" />
                    </svg>
                  </li>
                );
              })}
            </ul>
          </div>,
          document.body,
        )}
    </span>
  );
}
