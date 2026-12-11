import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { getErrorMessage, isApiError } from "@/shared/api";
import { StatusScreen } from "./status-screen";
import { MockitoLoader } from "./mockito-loader";
import { Button } from "./button";

/** Consistent page heading with an optional right-aligned primary action. */
export function PageHeader({
  title,
  description,
  actions,
  className = "",
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}) {
  return (
    <header className={`flex flex-wrap items-start justify-between gap-4 ${className}`}>
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-navy">{title}</h1>
        {description && <div className="mt-1 max-w-3xl text-sm text-muted">{description}</div>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </header>
  );
}

/**
 * Page title that renames in place: click to edit, Enter or blur commits,
 * Escape cancels. Renaming belongs where the content is edited, not in a
 * row-level action menu on the library page.
 */
export function EditablePageTitle({
  value,
  onCommit,
  className = "",
}: {
  value: string;
  onCommit: (name: string) => void;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  // Set by the keyboard, so focus goes back to the title after Enter or Escape.
  const refocus = useRef(false);

  useEffect(() => {
    if (editing) {
      inputRef.current?.focus();
      inputRef.current?.select();
    } else if (refocus.current) {
      refocus.current = false;
      buttonRef.current?.focus();
    }
  }, [editing]);

  const commit = () => {
    const trimmed = draft.trim();
    if (trimmed && trimmed !== value) onCommit(trimmed);
    else setDraft(value);
    setEditing(false);
  };

  const shape =
    "-ml-2 h-11 w-full max-w-190 min-w-0 rounded-[10px] border px-2 text-left text-[26px] font-bold tracking-tight text-adm-ink";

  if (editing) {
    return (
      <input
        ref={inputRef}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            refocus.current = true;
            commit();
          }
          if (e.key === "Escape") {
            refocus.current = true;
            setDraft(value);
            setEditing(false);
          }
        }}
        maxLength={120}
        spellCheck={false}
        aria-label="Paper name"
        className={`${shape} border-adm-ink bg-surface shadow-[0_0_0_4px_rgba(20,32,61,0.09)] outline-none ${className}`}
      />
    );
  }

  return (
    <button
      ref={buttonRef}
      type="button"
      title="Click to rename"
      onClick={() => {
        setDraft(value);
        setEditing(true);
      }}
      className={`${shape} cursor-text truncate border-transparent transition-colors hover:border-adm-card hover:bg-surface focus-visible:border-adm-card focus-visible:bg-surface ${className}`}
    >
      {value}
    </button>
  );
}

/** One border-led surface for lists, tables, and focused tools. */
export function PagePanel({
  /** 28px inner padding (20px below sm) — panels that hold forms. */
  padded = false,
  className = "",
  ...rest
}: ComponentProps<"div"> & { padded?: boolean }) {
  return (
    <div
      className={`overflow-hidden rounded-2xl border border-hairline bg-surface shadow-[0_1px_2px_rgba(11,22,48,0.04)] ${
        padded ? "p-5 sm:p-7" : ""
      } ${className}`}
      {...rest}
    />
  );
}

/** Skeleton shapes matched to what is loading — a generic two-bar skeleton
 *  read as "something is coming", never as "this list". */
export type SkeletonVariant = "stack" | "table" | "rows" | "cards" | "detail";

function SkeletonRows({ rows, widths }: { rows: number; widths: string[] }) {
  return (
    <>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} aria-hidden className="flex items-center gap-4 px-5 py-3">
          <div className={`h-3.5 rounded bg-line ${widths[i % widths.length]}`} />
          <div className="ml-auto h-3.5 w-16 rounded bg-line/70" />
        </div>
      ))}
    </>
  );
}

function SkeletonFor({ variant, label }: { variant: SkeletonVariant; label: string }) {
  if (variant === "table") {
    // Header row + rows, the shape of every operational table.
    return (
      <div aria-hidden className="space-y-0">
        <div className="flex skeleton gap-4 border-b border-line bg-canvas px-5 py-2.5">
          {[32, 24, 10, 10].map((w, i) => (
            <div key={i} className="h-3 rounded bg-line/70" style={{ width: `${w}%` }} />
          ))}
        </div>
        <SkeletonRows rows={6} widths={["w-2/5", "w-1/3", "w-1/2", "w-2/5"]} />
      </div>
    );
  }
  if (variant === "rows") {
    // Two-line rows only, for a table whose real header is already on screen.
    return (
      <div aria-hidden>
        {["w-56", "w-44", "w-64", "w-48"].map((width) => (
          <div key={width} className="flex items-center gap-4 border-t border-adm-hair px-5 py-3.5">
            <div className="flex-1 space-y-2">
              <div className={`adm-skel h-3.5 max-w-full ${width}`} />
              <div className="adm-skel h-3 w-32" />
            </div>
            <div className="adm-skel h-3.5 w-1/4" />
          </div>
        ))}
      </div>
    );
  }
  if (variant === "cards") {
    // Card grid, the shape of the libraries and dashboards.
    return (
      <div aria-hidden className="grid gap-4 p-5 sm:grid-cols-2">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="skeleton space-y-2.5 rounded-lg border border-line bg-surface p-4">
            <div className="h-4 w-2/3 rounded bg-line" />
            <div className="h-3 w-1/3 rounded bg-line/70" />
            <div className="h-3 w-1/2 rounded bg-line/50" />
          </div>
        ))}
      </div>
    );
  }
  if (variant === "detail") {
    // A header block plus stacked fields, the shape of a detail page.
    return (
      <div aria-hidden className="skeleton space-y-5 p-5">
        <div className="space-y-2">
          <div className="h-6 w-1/2 rounded bg-line" />
          <div className="h-3 w-1/3 rounded bg-line/70" />
        </div>
        {Array.from({ length: 3 }, (_, i) => (
          <div key={i} className="space-y-1.5">
            <div className="h-3 w-24 rounded bg-line/70" />
            <div className={`h-9 rounded border border-line bg-surface ${["w-full", "w-2/3", "w-3/4"][i]}`} />
          </div>
        ))}
      </div>
    );
  }
  // "stack" — the original generic shape, kept for focused panels.
  return (
    <div aria-hidden className="skeleton space-y-3 p-5">
      <div className="h-4 w-2/5 rounded bg-line" />
      <div className="h-3 w-4/5 rounded bg-line/70" />
      <span className="sr-only">{`Loading ${label.toLowerCase()}`}</span>
    </div>
  );
}

/**
 * A skeleton on its own, for loads that are not a QueryState (a whole page,
 * a panel inside a dialog). `delayed` keeps it invisible for the first
 * ~200ms, so fast loads show nothing instead of a flash.
 */
export function PageSkeleton({
  variant = "detail",
  label = "Content",
  delayed = false,
  header = false,
  className = "",
}: {
  variant?: SkeletonVariant;
  label?: string;
  delayed?: boolean;
  /** Add a page-title placeholder above the panel. */
  header?: boolean;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={`${delayed ? "appear-late" : ""} ${className}`}
    >
      <span className="sr-only">{`Loading ${label.toLowerCase()}`}</span>
      {header && (
        <div aria-hidden className="skeleton mb-6 space-y-2">
          <div className="h-7 w-56 rounded bg-line" />
          <div className="h-3.5 w-80 max-w-full rounded bg-line/70" />
        </div>
      )}
      <div className="overflow-hidden rounded-2xl border border-hairline bg-surface">
        <SkeletonFor variant={variant} label={label} />
      </div>
    </div>
  );
}

/** A few quiet text bars, for inline loads inside cards and dialogs. */
export function SkeletonLines({
  lines = 2,
  label = "Content",
  className = "",
}: {
  lines?: number;
  label?: string;
  className?: string;
}) {
  const widths = ["w-2/5", "w-4/5", "w-3/5", "w-1/2"];
  return (
    <div role="status" aria-live="polite" className={`skeleton space-y-2.5 ${className}`}>
      <span className="sr-only">{`Loading ${label.toLowerCase()}`}</span>
      {Array.from({ length: lines }, (_, i) => (
        <div
          key={i}
          aria-hidden
          className={`h-3.5 rounded bg-line ${i ? "opacity-70" : ""} ${widths[i % widths.length]}`}
        />
      ))}
    </div>
  );
}

/** Shared loading and failure presentation for server-backed page content. */
export function QueryState({
  isLoading,
  isError,
  error,
  onRetry,
  label = "Content",
  variant = "stack",
  className = "",
}: {
  isLoading: boolean;
  isError: boolean;
  error?: unknown;
  onRetry?: () => void;
  label?: string;
  /** Match the skeleton to the surface shape so loading looks like the page. */
  variant?: SkeletonVariant;
  className?: string;
}) {
  if (isLoading) {
    return (
      <div
        // role="status" so assistive technology is told the content is
        // arriving; aria-label on a bare div is not reliably announced.
        role="status"
        aria-live="polite"
        className={className}
      >
        <span className="sr-only">{`Loading ${label.toLowerCase()}`}</span>
        <SkeletonFor variant={variant} label={label} />
      </div>
    );
  }

  // A 404 is not a failure to retry: the thing is gone, or the link is old.
  if (isError && isApiError(error) && error.httpStatus === 404) {
    return (
      <div className={className}>
        <StatusScreen
          compact
          eyebrow="Not found"
          title={`This ${label.toLowerCase()} no longer exists`}
          description="It may have been removed, or the link you followed is out of date."
        />
      </div>
    );
  }

  if (isError) {
    return (
      <div role="alert" className={`px-5 py-5 ${className}`}>
        <p className="text-sm font-semibold text-navy">{label} could not be loaded</p>
        <p className="mt-1 text-sm text-muted">{getErrorMessage(error)}</p>
        {onRetry && (
          <Button type="button" variant="secondary" className="mt-3" onClick={onRetry}>
            Try again
          </Button>
        )}
      </div>
    );
  }

  return null;
}

/**
 * The boot screen shown while the auth state machine resolves on a cold
 * load. The bare spinner it replaces read as "is it broken?" on a blank
 * canvas: the brand mark anchors the wait and makes the delay feel
 * intentional. Purely presentational — it never handles input.
 */
export function BootSplash() {
  // The brand loader: the glass fills and is sipped while the app starts.
  return <MockitoLoader />;
}

/** Built-in line icons for empty states — keyed by what the list holds. */
export type EmptyIcon = "inbox" | "papers" | "candidates" | "results" | "calendar";

/**
 * Three visual treatments so a dozen empty pages do not read as one template
 * stamped everywhere: centered badge (default), editorial split (icon and
 * text left-aligned, asymmetric), and spotlight (oversized badge with the
 * brand mark behind it).
 */
export type EmptyLayout = "centered" | "editorial" | "spotlight";

const EMPTY_ICONS: Record<EmptyIcon, ReactNode> = {
  inbox: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 12h-6l-2 3h-4l-2-3H2" />
      <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
    </svg>
  ),
  papers: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      <path d="M9 13h6" />
      <path d="M9 17h6" />
    </svg>
  ),
  candidates: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  ),
  results: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 3v16a2 2 0 0 0 2 2h16" />
      <path d="M7 16l4-6 4 3 5-8" />
    </svg>
  ),
  calendar: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
      <path d="M9 16l2 2 4-4" />
    </svg>
  ),
};

/** Empty state: icon badge + title + guidance, in three distinct layouts. */
export function EmptyState({
  title,
  description,
  action,
  icon = "inbox",
  layout = "editorial",
  compact = false,
  className = "",
}: {
  title: string;
  description: string;
  action?: ReactNode;
  /** Which line icon fits the list (papers, candidates, results…). */
  icon?: EmptyIcon;
  /** Visual treatment — the editorial split is the house style. */
  layout?: EmptyLayout;
  compact?: boolean;
  className?: string;
}) {
  const iconBadge = (
    <span
      aria-hidden
      className={`relative mx-auto flex items-center justify-center rounded-2xl border border-line bg-surface text-navy/70 shadow-[0_1px_2px_rgba(11,22,48,0.05)] ${
        layout === "spotlight" ? "size-20" : "size-16"
      }`}
    >
      <span className={layout === "spotlight" ? "size-9" : "size-7"}>
        {EMPTY_ICONS[icon]}
      </span>
      <span className="absolute -bottom-px left-1/2 h-0.5 w-8 -translate-x-1/2 rounded-full bg-brand/70" />
    </span>
  );

  const text = (
    <>
      <p className="text-sm font-semibold text-navy">{title}</p>
      <p
        className={`mt-1 text-sm text-muted ${
          layout === "editorial" ? "max-w-sm" : "mx-auto max-w-md"
        }`}
      >
        {description}
      </p>
      {action && (
        <div className={`mt-4 flex ${layout === "editorial" ? "" : "justify-center"}`}>
          {action}
        </div>
      )}
    </>
  );

  if (layout === "editorial") {
    // Asymmetric split: oversized, slightly rotated badge left, text right.
    return (
      <div
        className={`flex items-center gap-5 ${compact ? "px-5 py-6" : "px-5 py-10"} ${className}`}
      >
        <span className="-rotate-3">{iconBadge}</span>
        <div className="min-w-0">{text}</div>
      </div>
    );
  }

  if (layout === "spotlight") {
    // Centered, oversized, sitting in a soft brand halo.
    return (
      <div className={`text-center ${compact ? "px-5 py-8" : "px-5 py-14"} ${className}`}>
        <span
          aria-hidden
          className="mx-auto flex size-28 items-center justify-center rounded-full bg-brand/[0.05]"
        >
          {iconBadge}
        </span>
        <div className="mt-4">{text}</div>
      </div>
    );
  }

  return (
    <div className={`text-center ${compact ? "px-5 py-7" : "px-5 py-12"} ${className}`}>
      {iconBadge}
      <div className="mt-3">{text}</div>
    </div>
  );
}

/** Shared pagination control used by paginated operational tables. */
export function Pagination({
  page,
  pages,
  total,
  noun,
  label,
  showSinglePage = false,
  onPrevious,
  onNext,
}: {
  page: number;
  pages: number;
  total?: number;
  noun?: string;
  /** Replaces the "N items · Page 1 of 2" text. */
  label?: string;
  /** Keep the page count visible when the result set fits on one page. */
  showSinglePage?: boolean;
  onPrevious: () => void;
  onNext: () => void;
}) {
  // Nothing to page through: an empty list already shows its empty state,
  // and "0 candidates · Page 1 of 1 · Previous · Next" under it was noise.
  if (total === 0) return null;
  if (pages <= 1 && !showSinglePage) return null;

  const nounText = noun ?? "items";
  // "1 candidates" read as a bug; drop the plural "s" for a single row.
  const count =
    total == null
      ? null
      : `${total} ${total === 1 ? nounText.replace(/s$/, "") : nounText}`;
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-canvas px-5 py-3">
      <span className="text-xs tabular-nums text-muted">
        {label ?? `${count ? `${count} · ` : ""}Page ${page} of ${pages}`}
      </span>
      <div className="flex items-center gap-2">
        <PaginationButton disabled={page <= 1} onClick={onPrevious}>
          Previous
        </PaginationButton>
        <PaginationButton disabled={page >= pages} onClick={onNext}>
          Next
        </PaginationButton>
      </div>
    </div>
  );
}

function PaginationButton({ disabled, onClick, children }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="min-h-11 cursor-pointer rounded-md border border-line-strong bg-surface px-3 py-1.5 text-xs font-semibold text-navy transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-45"
    >
      {children}
    </button>
  );
}
