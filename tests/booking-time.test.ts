import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isSlotBookable, slotStartIST, startOfDayIST } from "@/lib/calendar/booking-time";

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  schedule: { findFirst: vi.fn() },
  booking: { count: vi.fn(), create: vi.fn() },
  timeSlot: { update: vi.fn() },
  slot: { findUnique: vi.fn() },
  $transaction: vi.fn(),
}));

vi.mock("@/lib/db/prisma", () => ({ default: db, prisma: db }));
vi.mock("@/lib/db/notification/crud", () => ({ createNotifications: vi.fn() }));
vi.mock("@/lib/authz/guard", () => ({ requireSelfOrAdmin: vi.fn() }));

const { POST } = await import("@/app/api/bookings/route");

// 10:00 IST on 28 Nov 2026.
const TEN_AM_IST = new Date("2026-11-28T04:30:00Z");
// 00:15 IST on 28 Nov 2026, when the UTC date is still 27 Nov.
const JUST_AFTER_MIDNIGHT_IST = new Date("2026-11-27T18:45:00Z");
const NOV_28 = new Date("2026-11-28T00:00:00Z");
const NOV_29 = new Date("2026-11-29T00:00:00Z");

describe("booking time helpers", () => {
  it("finds the start of the India day for a stored calendar date", () => {
    expect(startOfDayIST(NOV_28).toISOString()).toBe("2026-11-27T18:30:00.000Z");
  });

  it("uses the India date, not the UTC date, just after midnight", () => {
    expect(startOfDayIST(JUST_AFTER_MIDNIGHT_IST).toISOString()).toBe("2026-11-27T18:30:00.000Z");
  });

  it("reads slot times as India time", () => {
    expect(slotStartIST(NOV_28, "09:00")?.toISOString()).toBe("2026-11-28T03:30:00.000Z");
  });

  it.each(["9am", "25:00", "10:60", ""])("rejects the slot time %j", (time) => {
    expect(slotStartIST(NOV_28, time)).toBeNull();
  });

  it.each([
    ["today", "09:00", false],
    ["today", "10:00", false],
    ["today", "10:29", false],
    ["today", "10:30", true],
    ["tomorrow", "09:00", true],
  ] as const)("at 10:00 IST, a slot %s at %s is bookable: %s", (day, time, expected) => {
    expect(isSlotBookable(day === "today" ? NOV_28 : NOV_29, time, TEN_AM_IST)).toBe(expected);
  });
});

describe("POST /api/bookings time checks", () => {
  function book(date: string, startTime: string) {
    const body = {
      email: "owner@example.com",
      date,
      startTime,
      endTime: "23:59",
      guestName: "Guest",
      guestEmail: "guest@example.com",
    };
    return POST(new Request("http://localhost/api/bookings", { method: "POST", body: JSON.stringify(body) }));
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(TEN_AM_IST);
    for (const model of [db.user, db.schedule, db.booking, db.timeSlot, db.slot]) {
      for (const fn of Object.values(model)) fn.mockReset();
    }
    db.$transaction.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([
    ["a slot that already started today", "2026-11-28", "09:00"],
    ["a slot starting in under 30 minutes", "2026-11-28", "10:15"],
  ])("rejects %s without touching the database", async (_label, date, time) => {
    const res = await book(date, time);
    expect(res.status).toBe(409);
    expect(db.user.findUnique).not.toHaveBeenCalled();
  });

  it("rejects a past date", async () => {
    const res = await book("2026-11-27", "18:00");
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ message: "Cannot book past dates" });
  });

  it("rejects yesterday's India date while the UTC date still matches it", async () => {
    vi.setSystemTime(JUST_AFTER_MIDNIGHT_IST);
    const res = await book("2026-11-27", "18:00");
    expect(res.status).toBe(400);
    expect(db.user.findUnique).not.toHaveBeenCalled();
  });

  it.each([
    ["2026-11-28", "9am"],
    ["28-11-2026", "11:00"],
  ])("rejects the date %s with time %s as invalid", async (date, time) => {
    const res = await book(date, time);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ message: "Invalid date or time" });
  });

  it("books a slot that starts after the cutoff", async () => {
    db.user.findUnique.mockResolvedValue({ id: "owner-1", user_meta_data: {} });
    db.schedule.findFirst.mockResolvedValue({ date: NOV_28, timeSlots: [{ id: "ts-1", maxSlots: 1, bookedSlots: 0 }] });
    db.booking.count.mockResolvedValue(0);
    db.booking.create.mockResolvedValue({ id: "booking-1" });
    db.timeSlot.update.mockResolvedValue({});
    db.$transaction.mockImplementation((ops: Promise<unknown>[]) => Promise.all(ops));

    const res = await book("2026-11-28", "10:30");
    expect(res.status).toBe(201);
  });
});
