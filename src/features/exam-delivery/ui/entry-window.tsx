/** Live state of a sitting's entry window (calendar days), plus display helpers. */

export type EntryWindowState = "upcoming" | "open" | "closed" | null;

/** The viewer's local calendar day as "YYYY-MM-DD". */
export function localToday(now: Date = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

/** "2026-09-15" → "15 Sep 2026" in the viewer's locale (safe on a bare date). */
export function formatDay(day: string): string {
  return new Date(`${day}T00:00`).toLocaleDateString(undefined, { dateStyle: "medium" });
}

/**
 * "15 Sep 2026 → 20 Sep 2026" — the days candidates can enter. Whole-day
 * semantics: from the start of the opens day through the end of the closes
 * day. Gracefully one-sided when only a single bound exists.
 */
export function formatEntryWindow(
  opens: string | null | undefined,
  closes: string | null | undefined,
): string | null {
  if (opens && closes) {
    return opens === closes
      ? formatDay(opens)
      : `${formatDay(opens)} → ${formatDay(closes)}`;
  }
  if (opens) return `from ${formatDay(opens)}`;
  if (closes) return `until ${formatDay(closes)}`;
  return null;
}

/**
 * Live state of a sitting's entry window (opens day → closes day). `null` =
 * the sitting has no window — entry is unrestricted while the session is
 * scheduled. Comparison is on calendar days, so a window is "open" for the
 * whole of each scheduled day.
 */
export function entryWindowState(
  opens: string | null | undefined,
  closes: string | null | undefined,
  now: Date = new Date(),
): EntryWindowState {
  if (!opens && !closes) return null;
  const today = localToday(now);
  if (opens && today < opens) return "upcoming";
  if (closes && today > closes) return "closed";
  return "open";
}

const CHIP_TONE: Record<Exclude<EntryWindowState, null>, string> = {
  upcoming: "border-transparent bg-canvas text-muted",
  open: "border-transparent bg-navy/[0.06] font-medium text-navy",
  closed: "border-transparent bg-canvas text-muted/80",
};

const CHIP_STATE: Record<Exclude<EntryWindowState, null>, string> = {
  upcoming: "Entry opens",
  open: "Entry",
  closed: "Entry closed",
};

/** Compact chip for a sitting's entry days; renders nothing without one. */
export function EntryWindowChip({
  opens,
  closes,
  now,
}: {
  opens?: string | null;
  closes?: string | null;
  now?: Date;
}) {
  const state = entryWindowState(opens, closes, now);
  if (state === null) return null;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2 py-1 text-[11px] leading-none ${CHIP_TONE[state]}`}
    >
      <span className="font-semibold">{CHIP_STATE[state]}</span>
      <span className="font-semibold tabular-nums">{formatEntryWindow(opens, closes)}</span>
    </span>
  );
}
