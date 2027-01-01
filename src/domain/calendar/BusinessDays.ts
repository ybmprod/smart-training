// Deterministic calendar and word-count primitives (no I/O, no framework imports).

export const ZIMBABWE_PUBLIC_HOLIDAYS_ISO: ReadonlySet<string> = new Set([
  // 2026
  "2026-01-01",
  "2026-02-21",
  "2026-04-03",
  "2026-04-06",
  "2026-04-18",
  "2026-05-01",
  "2026-05-25",
  "2026-08-10",
  "2026-08-11",
  "2026-12-22",
  "2026-12-25",
  "2026-12-26",
  // 2027
  "2027-01-01",
  "2027-02-21",
  "2027-03-26",
  "2027-03-29",
  "2027-04-18",
  "2027-05-01",
  "2027-05-25",
  "2027-08-09",
  "2027-08-10",
  "2027-12-22",
  "2027-12-25",
  "2027-12-26",
]);

const MS_PER_DAY = 86_400_000;

export function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function isBusinessDay(date: Date, holidays = ZIMBABWE_PUBLIC_HOLIDAYS_ISO): boolean {
  const day = date.getUTCDay();
  if (day === 0 || day === 6) return false;
  return !holidays.has(toIsoDate(date));
}

export function addBusinessDays(
  start: Date,
  businessDays: number,
  holidays = ZIMBABWE_PUBLIC_HOLIDAYS_ISO
): Date {
  const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  let remaining = Math.max(0, Math.floor(businessDays));
  while (remaining > 0) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (isBusinessDay(cursor, holidays)) {
      remaining -= 1;
    }
  }
  return cursor;
}

export function businessDaysBetween(
  from: Date,
  to: Date,
  holidays = ZIMBABWE_PUBLIC_HOLIDAYS_ISO
): number {
  const start = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
  const end = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate()));
  if (end.getTime() <= start.getTime()) return 0;

  let count = 0;
  const cursor = new Date(start);
  while (cursor.getTime() < end.getTime()) {
    cursor.setUTCDate(cursor.getUTCDate() + 1);
    if (isBusinessDay(cursor, holidays)) count += 1;
  }
  return count;
}

export function calendarDaysUntil(targetDate: Date, now: Date): number {
  const targetUtc = Date.UTC(targetDate.getUTCFullYear(), targetDate.getUTCMonth(), targetDate.getUTCDate());
  const nowUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.ceil((targetUtc - nowUtc) / MS_PER_DAY);
}

export function maxAttendedDaysForWeek(
  mondayStart: Date,
  holidays = ZIMBABWE_PUBLIC_HOLIDAYS_ISO
): number {
  let workingDays = 0;
  const cursor = new Date(
    Date.UTC(mondayStart.getUTCFullYear(), mondayStart.getUTCMonth(), mondayStart.getUTCDate())
  );
  for (let offset = 0; offset < 5; offset += 1) {
    if (isBusinessDay(cursor, holidays)) workingDays += 1;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return workingDays;
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}
