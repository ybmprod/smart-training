import { describe, expect, it } from "vitest";
import {
  addBusinessDays,
  businessDaysBetween,
  calendarDaysUntil,
  countWords,
  isBusinessDay,
  maxAttendedDaysForWeek,
  toIsoDate,
} from "@/domain/calendar/BusinessDays";

describe("Business day calendar", () => {
  it("treats weekends and Zimbabwe public holidays as non-business days", () => {
    expect(isBusinessDay(new Date("2026-12-31T08:00:00.000Z"))).toBe(true);
    expect(isBusinessDay(new Date("2026-12-25T08:00:00.000Z"))).toBe(false);
    expect(isBusinessDay(new Date("2026-12-22T08:00:00.000Z"))).toBe(false);
    expect(isBusinessDay(new Date("2027-01-02T08:00:00.000Z"))).toBe(false);
    expect(isBusinessDay(new Date("2027-01-04T08:00:00.000Z"))).toBe(true);
  });

  it("skips weekends and public holidays when adding business days", () => {
    // Mon 21 Dec 2026 + 5 business days: 22nd is a holiday, 25th is a holiday, weekend skipped -> 30 Dec.
    expect(toIsoDate(addBusinessDays(new Date("2026-12-21T15:30:00.000Z"), 5))).toBe("2026-12-30");
    expect(toIsoDate(addBusinessDays(new Date("2026-12-21T15:30:00.000Z"), 0))).toBe("2026-12-21");
    // Friday + 1 business day lands on Monday.
    expect(toIsoDate(addBusinessDays(new Date("2027-01-08T09:00:00.000Z"), 1))).toBe("2027-01-11");
  });

  it("counts business days between two dates", () => {
    expect(businessDaysBetween(new Date("2026-12-21T00:00:00.000Z"), new Date("2026-12-30T00:00:00.000Z"))).toBe(5);
    expect(businessDaysBetween(new Date("2026-12-30T00:00:00.000Z"), new Date("2026-12-21T00:00:00.000Z"))).toBe(0);
    expect(businessDaysBetween(new Date("2026-12-30T00:00:00.000Z"), new Date("2026-12-30T00:00:00.000Z"))).toBe(0);
  });

  it("computes calendar days until a target ignoring time of day", () => {
    expect(calendarDaysUntil(new Date("2027-01-15T00:00:00.000Z"), new Date("2026-12-31T23:59:00.000Z"))).toBe(15);
    expect(calendarDaysUntil(new Date("2026-12-31T00:00:00.000Z"), new Date("2026-12-31T23:59:00.000Z"))).toBe(0);
    expect(calendarDaysUntil(new Date("2026-12-30T00:00:00.000Z"), new Date("2026-12-31T23:59:00.000Z"))).toBe(-1);
  });

  it("caps attended days for a week containing a public holiday", () => {
    // Week starting Mon 21 Dec 2026 has holidays on Tue 22 and Fri 25 -> 3 working days.
    expect(maxAttendedDaysForWeek(new Date("2026-12-21T00:00:00.000Z"))).toBe(3);
    expect(maxAttendedDaysForWeek(new Date("2027-01-04T00:00:00.000Z"))).toBe(5);
  });

  it("counts words deterministically", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("   ")).toBe(0);
    expect(countWords("  one   two\nthree  ")).toBe(3);
  });
});
