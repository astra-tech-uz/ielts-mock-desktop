/**
 * Sitting dates are calendar days ("2026-12-06"), not instants.
 * `new Date("2026-12-06")` is midnight UTC, which west of UTC is the previous
 * evening — comparing that against local midnight hid a sitting on its own
 * day. Compare and display them as plain days instead.
 */

/** Today in the browser's time zone, as YYYY-MM-DD. */
export function localToday(): string {
  return new Date().toLocaleDateString("en-CA");
}

/** The YYYY-MM-DD part of a date or timestamp string. */
export function dayOf(value: string): string {
  return value.slice(0, 10);
}

/** A calendar day for display, without a time-zone shift. */
export function formatDay(
  value: string,
  style: "medium" | "long" | "full" = "medium",
): string {
  return new Date(`${dayOf(value)}T00:00:00`).toLocaleDateString(undefined, {
    dateStyle: style,
  });
}
