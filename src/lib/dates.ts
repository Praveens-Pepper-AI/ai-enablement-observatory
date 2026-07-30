/** Date helpers. Everything in the app speaks ISO `YYYY-MM-DD` strings. */

export const MS_PER_DAY = 86_400_000;

export function toIsoDate(value: Date | number): string {
  const date = typeof value === "number" ? new Date(value) : value;
  return date.toISOString().slice(0, 10);
}

export function parseIsoDate(iso: string): number {
  return Date.parse(`${iso}T00:00:00.000Z`);
}

export function addDays(iso: string, days: number): string {
  return toIsoDate(parseIsoDate(iso) + days * MS_PER_DAY);
}

export function daysBetween(fromIso: string, toIsoValue: string): number {
  return Math.round((parseIsoDate(toIsoValue) - parseIsoDate(fromIso)) / MS_PER_DAY);
}

export function isBefore(a: string, b: string): boolean {
  return parseIsoDate(a) < parseIsoDate(b);
}

export function isOnOrBefore(a: string, b: string): boolean {
  return parseIsoDate(a) <= parseIsoDate(b);
}

export function isOnOrAfter(a: string, b: string): boolean {
  return parseIsoDate(a) >= parseIsoDate(b);
}

export function clampIso(iso: string, min: string, max: string): string {
  if (isBefore(iso, min)) return min;
  if (isBefore(max, iso)) return max;
  return iso;
}

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** `2026-07-27` → `27 Jul 2026`. Locale-independent so SSR and CSR agree. */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—";
  const [year, month, day] = iso.slice(0, 10).split("-");
  if (!year || !month || !day) return "—";
  const monthLabel = MONTHS[Number(month) - 1] ?? month;
  return `${Number(day)} ${monthLabel} ${year}`;
}

/** `2026-07-27` → `27 Jul`. For dense chart axes. */
export function formatDateShort(iso: string): string {
  const [, month, day] = iso.slice(0, 10).split("-");
  if (!month || !day) return iso;
  return `${Number(day)} ${MONTHS[Number(month) - 1] ?? month}`;
}

export function formatRelativeDays(days: number): string {
  if (days <= 0) return "today";
  if (days === 1) return "1 day ago";
  if (days < 60) return `${days} days ago`;
  const months = Math.round(days / 30.44);
  if (months < 24) return `${months} months ago`;
  return `${(days / 365.25).toFixed(1)} years ago`;
}
