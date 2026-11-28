import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/db/prisma";
import { BOOKING_LEAD_MINUTES, isSlotBookable, startOfDayIST } from "@/lib/calendar/booking-time";

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const url = new URL(request.url);
    const leadMinutesParam = url.searchParams.get("leadMinutes");
    const leadMinutes = leadMinutesParam ? Math.max(0, parseInt(leadMinutesParam, 10) || 0) : BOOKING_LEAD_MINUTES;

    const now = new Date();
    const todayStart = startOfDayIST(now);

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    let schedules = await prisma.schedule.findMany({
      where: { userId: user.id },
      include: { timeSlots: { orderBy: { startTime: 'asc' } } },
      orderBy: { date: 'asc' },
    });

    schedules = schedules.filter((sched) => {
      const schedDate = new Date(sched.date);
      const schedDayStart = startOfDayIST(schedDate);
      return schedDayStart.getTime() >= todayStart.getTime();
    });

    schedules = schedules.map((sched) => {
      const schedDate = new Date(sched.date);
      const schedDayStart = startOfDayIST(schedDate);
      if (schedDayStart.getTime() !== todayStart.getTime()) return sched;
      const availableTimeSlots = sched.timeSlots.filter((slot) => {
        return isSlotBookable(schedDate, slot.startTime, now, leadMinutes) && slot.bookedSlots < slot.maxSlots;
      });
      return { ...sched, timeSlots: availableTimeSlots };
    });

    return NextResponse.json(schedules);
  } catch (error) {
    console.error("Error fetching schedules:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
