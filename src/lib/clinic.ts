// The only place that knows the clinic's "today". Nothing else reads the setting or the real clock.
export const CLINIC_TODAY = process.env.CLINIC_TODAY || "2026-12-15";
export const CLINIC_TZ = "Asia/Karachi";
export const CLINIC_NOW = dateTime(CLINIC_TODAY, "09:00");
export const SLOT_MINUTES = 30;

/** Clinic date and time as a timestamp. Pakistan is always UTC+5. */
export function dateTime(date: string, time: string): string {
  return `${date}T${time}:00+05:00`;
}

/** The date `days` after `from`, as YYYY-MM-DD. */
export function dateAt(days: number, from = CLINIC_TODAY): string {
  const day = new Date(`${from}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

/** 1 = Monday ... 7 = Sunday */
export function weekday(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
}

export function isPast(date: string, time: string): boolean {
  return Date.parse(dateTime(date, time)) < Date.parse(CLINIC_NOW);
}

function format(date: string, style: "long" | "short"): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: style, day: "numeric", month: style, year: "numeric", timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`)).replaceAll(",", "");
}

/** Friday 18 December 2026 at 11:00 */
export function fullDate(date: string, time: string): string {
  return `${format(date, "long")} at ${time}`;
}

/** Fri 18 Dec 2026, 11:00 */
export function shortDate(date: string, time: string): string {
  return `${format(date, "short")}, ${time}`;
}

/** Tue 15 Dec 2026 */
export function clinicDateLabel(date = CLINIC_TODAY): string {
  return format(date, "short");
}
