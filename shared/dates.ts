// All calendar arithmetic uses UTC day numbers, so daylight-saving changes
// and month/year ends cannot shift a day. Labels are built by hand, not with
// Intl, so they read identically on Safari and workerd.

const DAY_MS = 86_400_000;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const pad = (n: number, width: number) => String(n).padStart(width, '0');

/** Day number (days since epoch) of a calendar date, or null if it is not a real date. */
function dayNumber(date: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(y, mo - 1, d));
  t.setUTCFullYear(y); // years 0-99 would otherwise map to 1900+
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo - 1 || t.getUTCDate() !== d) return null;
  return t.getTime() / DAY_MS;
}

function isoFromDayNumber(n: number): string {
  const t = new Date(n * DAY_MS);
  return `${pad(t.getUTCFullYear(), 4)}-${pad(t.getUTCMonth() + 1, 2)}-${pad(t.getUTCDate(), 2)}`;
}

function shortLabel(n: number): string {
  const t = new Date(n * DAY_MS);
  return `${WEEKDAYS[t.getUTCDay()]} ${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]}`;
}

export function isRealDate(date: string): boolean {
  return dayNumber(date) !== null;
}

/** The local calendar date of `d` as YYYY-MM-DD. */
export function toIsoDate(d: Date): string {
  return `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
}

/** Days from the server's UTC today to `date` (negative = past), or null if it is not a real date. */
export function utcDayOffset(date: string, now: Date): number | null {
  const n = dayNumber(date);
  return n === null ? null : n - Math.floor(now.getTime() / DAY_MS);
}

/** A real date within [utcToday - 8, utcToday + 1]: tolerates a client whose local day differs from UTC. */
export function isDateAllowed(date: string, now: Date): boolean {
  const offset = utcDayOffset(date, now);
  return offset !== null && offset >= -8 && offset <= 1;
}

function localDayNumber(d: Date): number {
  return dayNumber(toIsoDate(d))!;
}

/** Today and the 7 days before it, newest first. */
export function recentDateOptions(today: Date): { value: string; label: string }[] {
  const t = localDayNumber(today);
  return Array.from({ length: 8 }, (_, i) => ({
    value: isoFromDayNumber(t - i),
    label: i === 0 ? 'Today' : i === 1 ? 'Yesterday' : shortLabel(t - i),
  }));
}

export function formatActivityDate(date: string, today: Date): string {
  const n = dayNumber(date);
  if (n === null) return date;
  const t = localDayNumber(today);
  if (n === t) return 'Today';
  if (n === t - 1) return 'Yesterday';
  return shortLabel(n);
}
