import { dateAt, weekday } from "../clinic";
import type { Doctor } from "../types";

const days = [
  "mon(?:day)?|pee?r|pir",
  "tue(?:sday|s)?|mangal",
  "wed(?:nesday)?|bud+h?|budhwar",
  "thu(?:rsday|rs|r)?|jum+[ea]?r[ea]+t",
  "fri(?:day)?|jum+[ah]+|jumme|juma",
  "sat(?:urday)?|hafta|haftay",
  "sun(?:day)?|itwar|itwaar",
];
const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
const month = "(?:" + months.join("|") + ")\\w*";
export const dates = new RegExp(
  "\\b(?:day after tomorrow|tomorrow|today|yesterday|aaj|aj|kall?|parso+n?|next week|(?:next |this |aglay |agle |agli )?(?:" +
    days.join("|") +
    ")|\\d{4}-\\d\\d-\\d\\d|\\d{1,2}/\\d{1,2}(?:/\\d{4})?|(?:the )?\\d{1,2}(?:st|nd|rd|th)(?: " +
    month +
    "(?: \\d{4})?)?|\\d{1,2} " +
    month +
    "(?: \\d{4})?|" +
    month +
    " \\d{1,2}(?:st|nd|rd|th)?(?:,? \\d{4})?)\\b",
  "gi",
);
const pad = (n: number) => String(n).padStart(2, "0");
export function resolveDate(input: string, today: string): string[] {
  const s = input.toLowerCase().replace(/\s+/g, " ");
  if (/day after tomorrow|parso/.test(s)) return [dateAt(2, today)];
  if (/\b(tomorrow|kall?)\b/.test(s)) return [dateAt(1, today)];
  if (/\b(today|a?aj)\b/.test(s)) return [today];
  if (s.includes("yesterday")) return [dateAt(-1, today)];
  const i = days.findIndex((pattern) => new RegExp("\\b(?:" + pattern + ")\\b").test(s));
  const numbers = s.match(/\d+/g)?.map(Number) || [];
  if (!numbers.length && i >= 0) {
    const diff = i + 1 - weekday(today);
    const first = dateAt((diff + 7) % 7, today);
    if (/\b(next|agl\w*)\b/.test(s)) {
      if (diff > 0) return [first, dateAt(7, first)];
      if (diff === 0) return [dateAt(7, today)];
    }
    return [first];
  }
  if (!numbers.length) return [];
  const [y, m] = today.split("-").map(Number);
  const named = months.findIndex((a) => s.includes(a)) + 1;
  const [year, mon, day] =
    numbers[0] > 999 ? numbers : [numbers.find((n) => n > 999) || y, named || numbers[1] || m, numbers[0]];
  let iso = year + "-" + pad(mon) + "-" + pad(day);
  // "5 January" said in December means the coming January.
  if (iso < today && named && !numbers.some((n) => n > 999)) iso = year + 1 + iso.slice(4);
  return year >= 1000 &&
    year <= 9999 &&
    mon >= 1 &&
    mon <= 12 &&
    day >= 1 &&
    day <= 31 &&
    dateAt(0, iso) === iso
    ? [iso]
    : [];
}
export function resolveTime(input: string, doctor?: Pick<Doctor, "opens" | "closes">): string | null {
  const s = input.toLowerCase().replace(/\./g, "");
  if (/\bnoon\b/.test(s)) return "12:00";
  const match = s.match(/\b(\d{1,2})(?::(\d{2}))?(?![\d:])/);
  if (!match) return null;
  let hour = Number(match[1]);
  const min = /half past|sa+rh?[ae]y?|sa+d[h]?[ae]y?|sa+hr[ae]/.test(s.replace(/shaam|sham/g, ""))
    ? 30
    : Number(match[2] || 0);
  const pm = /pm|sha+m|dop[ae]?h[ae]r|afternoon|evening|raat/.test(s);
  const am = /am\b|sub[ha]+|morning/.test(s) && !pm;
  if (hour > 23 || min > 59 || ((am || pm) && (hour > 12 || !hour))) return null;
  const fmt = (h: number) => pad(h) + ":" + pad(min);
  if (pm || am) hour = (hour % 12) + (pm ? 12 : 0);
  else if (hour > 0 && hour < 12) {
    const fits = (h: number) => doctor && doctor.opens <= fmt(h) && fmt(h) < doctor.closes;
    if (fits(hour + 12) || (!fits(hour) && hour < 8)) hour += 12;
  }
  return fmt(hour);
}
