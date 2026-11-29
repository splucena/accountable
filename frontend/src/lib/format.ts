// Money, dates and percentages, in the brand's plain style.
import { differenceInCalendarDays, format, parseISO } from "date-fns";

const whole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});
const cents = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
});

/** `$12,500`, or `$12,500.50` when there are cents. Money always shows its currency. */
export function money(value: number): string {
  return Number.isInteger(value) ? whole.format(value) : cents.format(value);
}

function trim(value: number, digits: number): string {
  return value.toFixed(digits).replace(/\.?0+$/, "");
}

/** Short money for large figures: `$1.2M`, `$910k`, `$950`. */
export function moneyShort(value: number): string {
  const sign = value < 0 ? "-" : "";
  const size = Math.abs(value);
  if (size >= 1_000_000) return `${sign}$${trim(size / 1_000_000, 2)}M`;
  if (size >= 10_000) return `${sign}$${Math.round(size / 1000)}k`;
  if (size >= 1_000) return `${sign}$${trim(size / 1000, 1)}k`;
  return `${sign}${whole.format(Math.round(size))}`;
}

export function percent(value: number): string {
  return `${Math.round(value)}%`;
}

/** Change from `before` to `now` as a whole percentage, or null when there's nothing to compare. */
export function change(now: number, before: number): number | null {
  if (!before) return null;
  return Math.round(((now - before) / before) * 100);
}

/** Dates arrive as `YYYY-MM-DD` and are shown like `18 Nov 2026`. */
export function day(value: string | null | undefined): string {
  if (!value) return "";
  return format(parseISO(value), "d MMM yyyy");
}

export function shortDay(value: string): string {
  return format(parseISO(value), "EEE d MMM");
}

const SAMPLE_DATA = "Sample data";

interface Authorship {
  created_at: string;
  updated_at: string;
  created_by: string | null;
  updated_by: string | null;
}

/** "Added by jane@company.com on 18 Nov 2026"; sample data has no person (R56). */
export function addedLine(record: Authorship): string {
  return `Added by ${record.created_by ?? SAMPLE_DATA} on ${day(record.created_at.slice(0, 10))}`;
}

/**
 * Whether anyone has changed the record since it was added. Times are kept to the
 * second, so a change by someone else in the same second counts too.
 */
export function wasChanged(record: Authorship): boolean {
  return (
    record.updated_at !== record.created_at ||
    record.updated_by !== record.created_by
  );
}

/** "Last changed by jane@company.com on 20 Nov 2026" (R56). */
export function changedLine(record: Authorship): string {
  return `Last changed by ${record.updated_by ?? SAMPLE_DATA} on ${day(record.updated_at.slice(0, 10))}`;
}

/** Who added a timeline entry, for its small "by" text (R56). */
export function byWho(record: Authorship): string {
  return record.created_by ?? SAMPLE_DATA;
}

/** Date and time like `Today, 11:20`, `Yesterday, 09:45`, `Tue, 16:05` or `3 Nov 2026, 10:30`. */
export function when(value: string, today: string = localToday()): string {
  const moment = parseISO(value);
  const days = differenceInCalendarDays(parseISO(today), moment);
  const time = format(moment, "HH:mm");
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Yesterday, ${time}`;
  if (days > 1 && days < 7) return `${format(moment, "EEE")}, ${time}`;
  return `${format(moment, "d MMM yyyy")}, ${time}`;
}

/** The follow-up label for a state the backend worked out (Concern 12). */
export function followUpLabel(
  state: string | null,
  date: string | null,
  today: string = localToday(),
): string {
  if (!state || !date) return "";
  const days = Math.abs(
    differenceInCalendarDays(parseISO(today), parseISO(date)),
  );
  switch (state) {
    case "overdue":
      return days === 1 ? "1 day overdue" : `${days} days overdue`;
    case "today":
      return "Due today";
    case "done":
      return `Done · ${day(date)}`;
    default:
      return `Due ${shortDay(date)}`;
  }
}

/** Today in the browser, for display only. Due, overdue and late come from the backend. */
export function localToday(): string {
  return format(new Date(), "yyyy-MM-dd");
}

/** `YYYY-MM-DDTHH:mm` for a datetime-local input. */
export function toDateTimeInput(value: Date | string): string {
  const moment = typeof value === "string" ? parseISO(value) : value;
  return format(moment, "yyyy-MM-dd'T'HH:mm");
}

export function monthName(month: string): string {
  return format(parseISO(`${month}-01`), "MMM");
}

export function greeting(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}
