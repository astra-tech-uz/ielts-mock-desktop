import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { Popover } from "./popover";

export type ComboboxOption = {
  value: string;
  label: string;
  /** Quiet text on the right of the row, also searched. */
  hint?: string;
};

/**
 * A select you can type into. The field is the search box: type to filter,
 * Up and Down to move, Enter to pick, Escape to close.
 */
export function Combobox({
  options,
  value,
  onChange,
  ariaLabel,
  placeholder = "Search…",
  emptyText = "No matches",
  searchable = true,
  size = "md",
  disabled = false,
  title,
}: {
  options: ComboboxOption[];
  value: string | null;
  onChange: (value: string) => void;
  ariaLabel: string;
  placeholder?: string;
  emptyText?: string;
  /** Off for a handful of fixed choices: the field is then not typed into. */
  searchable?: boolean;
  /** `sm` for tables and editor toolbars. */
  size?: "sm" | "md";
  disabled?: boolean;
  title?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const anchorRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const id = useId();

  const selected = options.find((o) => o.value === value) ?? null;
  const q = query.trim().toLowerCase();
  const filtered = q
    ? options.filter((o) => `${o.label} ${o.hint ?? ""}`.toLowerCase().includes(q))
    : options;

  const show = () => {
    if (open || disabled) return;
    setQuery("");
    setActive(Math.max(0, options.findIndex((o) => o.value === value)));
    setOpen(true);
  };
  const close = () => {
    setOpen(false);
    setQuery("");
  };
  const pick = (option: ComboboxOption | undefined) => {
    if (!option) return;
    onChange(option.value);
    close();
  };

  // While closed and focused the label stays selected, so new text replaces it.
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (searchable && !open && input && document.activeElement === input) input.select();
  }, [open, value, searchable]);

  useEffect(() => {
    if (!open) return;
    listRef.current?.querySelector('[data-active="true"]')?.scrollIntoView({ block: "nearest" });
  }, [open, active]);

  const onKeyDown = (event: KeyboardEvent) => {
    // Typing on a closed field starts a new search instead of editing the label.
    if (searchable && !open && event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) show();
    if (!searchable && event.key === " ") {
      event.preventDefault();
      if (open) pick(filtered[active]);
      else show();
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) return show();
      const step = event.key === "ArrowDown" ? 1 : -1;
      if (filtered.length) setActive((i) => (i + step + filtered.length) % filtered.length);
      return;
    }
    if (event.key === "Enter") {
      // Never submit the surrounding form from a picker.
      event.preventDefault();
      if (open) pick(filtered[active]);
      else show();
      return;
    }
    if (event.key === "Escape" && open) {
      // Closes the list only, not the dialog around it.
      event.preventDefault();
      event.stopPropagation();
      close();
      return;
    }
    if (event.key === "Tab") close();
  };

  return (
    <div ref={anchorRef} className="relative">
      <input
        ref={inputRef}
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={open}
        aria-controls={id}
        aria-autocomplete={searchable ? "list" : "none"}
        readOnly={!searchable}
        disabled={disabled}
        title={title}
        aria-activedescendant={open && filtered[active] ? `${id}-${active}` : undefined}
        value={open ? query : (selected?.label ?? "")}
        placeholder={open ? (selected?.label ?? placeholder) : placeholder}
        spellCheck={false}
        autoComplete="off"
        onClick={() => (open && !searchable ? close() : show())}
        // Selected, so pasted or dictated text replaces the label too.
        onFocus={(e) => {
          if (searchable) e.currentTarget.select();
        }}
        onChange={(e) => {
          setQuery(e.target.value);
          setActive(0);
          setOpen(true);
        }}
        onKeyDown={onKeyDown}
        onBlur={close}
        className={`w-full cursor-pointer truncate border border-line-strong bg-surface pr-8 text-navy transition-[border-color,box-shadow] placeholder:text-slate-600 focus:border-navy focus:ring-2 focus:ring-navy/15 focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${
          size === "sm" ? "h-9 rounded-lg pl-2.5 text-xs font-semibold" : "h-10 rounded-[10px] pl-3.5 text-sm"
        } ${searchable ? "focus:cursor-text" : "caret-transparent"}`}
      />
      <svg
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.75}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
        // Inside a <label> the click would otherwise be forwarded to the field.
        onClick={(e) => e.preventDefault()}
        onMouseDown={(e) => {
          e.preventDefault();
          if (disabled) return;
          if (open) close();
          else {
            inputRef.current?.focus();
            show();
          }
        }}
        className={`absolute top-1/2 right-2.5 size-4 -translate-y-1/2 cursor-pointer text-adm-muted transition-[rotate] duration-200 ${
          open ? "rotate-180" : ""
        }`}
      >
        <path d="m5 7.5 5 5 5-5" />
      </svg>

      <Popover open={open} anchorRef={anchorRef} onClose={close}>
        <ul
          ref={listRef}
          id={id}
          role="listbox"
          aria-label={ariaLabel}
          // Keeps focus in the field while clicking or scrolling the list.
          onMouseDown={(e) => e.preventDefault()}
          className="max-h-60 overflow-y-auto overscroll-contain p-1"
        >
          {filtered.length === 0 && <li className="px-2.5 py-3 text-sm text-adm-muted">{emptyText}</li>}
          {filtered.map((option, index) => (
            <li
              key={option.value}
              id={`${id}-${index}`}
              role="option"
              aria-selected={option.value === value}
              data-active={index === active}
              onMouseMove={() => setActive(index)}
              onClick={() => pick(option)}
              className={`flex min-h-9 cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm text-adm-ink transition-colors ${
                index === active ? "bg-adm-soft" : ""
              }`}
            >
              <span className={`min-w-0 flex-1 truncate ${option.value === value ? "font-semibold" : ""}`}>
                {option.label}
              </span>
              {option.hint && <span className="shrink-0 text-xs text-adm-muted">{option.hint}</span>}
              <svg
                viewBox="0 0 20 20"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden
                className={`size-4 shrink-0 ${option.value === value ? "" : "invisible"}`}
              >
                <path d="m4 10.5 4 4 8-9" />
              </svg>
            </li>
          ))}
        </ul>
      </Popover>
    </div>
  );
}
