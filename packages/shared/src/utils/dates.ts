// Stay dates are plain calendar dates ("YYYY-MM-DD") in Indian Standard Time.
// Working with strings avoids time-zone shifts: a date never moves when read in another place.

const IST_OFFSET_MS = 330 * 60 * 1000;
const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

/** Today's date in India, whatever the server's own time zone is. */
export function todayInIndia(now: Date = new Date()): string {
  return new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  return new Date(new Date(`${date}T00:00:00Z`).getTime() + days * MS_PER_DAY)
    .toISOString()
    .slice(0, 10);
}

/** Number of nights from `from` to `to`. Negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round(
    (new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime()) / MS_PER_DAY,
  );
}

/** Each night of a stay: the arrival date up to, but not including, the departure date. */
export function eachNight(arrival: string, departure: string): string[] {
  const count = Math.max(0, daysBetween(arrival, departure));
  return Array.from({ length: count }, (_, index) => addDays(arrival, index));
}

/** Financial year label for an Indian date, for example "2026-27" (April to March). */
export function financialYear(date: string): string {
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const start = month >= 4 ? year : year - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, '0')}`;
}
