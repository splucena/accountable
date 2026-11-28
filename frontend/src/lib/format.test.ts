import { describe, expect, test } from "vitest";
import {
  change,
  day,
  followUpLabel,
  money,
  moneyShort,
  monthName,
  percent,
  when,
} from "./format";

describe("money", () => {
  test("always shows the currency, with cents only when there are any", () => {
    expect(money(12500)).toBe("$12,500");
    expect(money(0)).toBe("$0");
    expect(money(9125.13)).toBe("$9,125.13");
    expect(money(12500.5)).toBe("$12,500.50");
    expect(money(1538000)).toBe("$1,538,000");
  });

  test("short money for large figures", () => {
    expect(moneyShort(1_200_000)).toBe("$1.2M");
    expect(moneyShort(1_540_000)).toBe("$1.54M");
    expect(moneyShort(2_000_000)).toBe("$2M");
    expect(moneyShort(910_000)).toBe("$910k");
    expect(moneyShort(121_500)).toBe("$122k");
    expect(moneyShort(7_180)).toBe("$7.2k");
    expect(moneyShort(7_000)).toBe("$7k");
    expect(moneyShort(950)).toBe("$950");
    expect(moneyShort(0)).toBe("$0");
  });
});

test("percentages and change against last month", () => {
  expect(percent(25)).toBe("25%");
  expect(percent(33.4)).toBe("33%");
  expect(change(79_000, 88_000)).toBe(-10);
  expect(change(110, 100)).toBe(10);
  expect(change(5, 0)).toBeNull();
});

test("dates", () => {
  expect(day("2026-11-18")).toBe("18 Nov 2026");
  expect(day(null)).toBe("");
  expect(monthName("2026-11")).toBe("Nov");
});

test("date and time relative to today", () => {
  const today = "2026-11-18";
  expect(when("2026-11-18T11:20:00", today)).toBe("Today, 11:20");
  expect(when("2026-11-17T09:45:00", today)).toBe("Yesterday, 09:45");
  expect(when("2026-11-15T16:05:00", today)).toBe("Sun, 16:05");
  expect(when("2026-11-03T10:30:00", today)).toBe("3 Nov 2026, 10:30");
});

test("follow-up labels for the backend's states", () => {
  const today = "2026-11-18";
  expect(followUpLabel("overdue", "2026-11-15", today)).toBe("3 days overdue");
  expect(followUpLabel("overdue", "2026-11-17", today)).toBe("1 day overdue");
  expect(followUpLabel("today", "2026-11-18", today)).toBe("Due today");
  expect(followUpLabel("upcoming", "2026-11-23", today)).toBe("Due Mon 23 Nov");
  expect(followUpLabel("done", "2026-11-10", today)).toBe("Done · 10 Nov 2026");
  expect(followUpLabel(null, null, today)).toBe("");
});
