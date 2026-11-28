// Calendar days are stored as UTC midnight of the calendar date, and slot times
// ("HH:mm") are wall-clock times in India Standard Time.
const IST_OFFSET_MIN = 330; // +05:30

// How far ahead of a slot's start a guest must book.
export const BOOKING_LEAD_MINUTES = 30;

export function startOfDayIST(date: Date): Date {
  const ist = new Date(date.getTime() + IST_OFFSET_MIN * 60000);
  return new Date(Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate()) - IST_OFFSET_MIN * 60000);
}

/** The moment a slot starts, or null if `startTime` isn't a valid "HH:mm". */
export function slotStartIST(day: Date, startTime: string): Date | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(startTime);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return new Date(startOfDayIST(day).getTime() + (hours * 60 + minutes) * 60000);
}

/** True if the slot starts at least `leadMinutes` from `now`. */
export function isSlotBookable(day: Date, startTime: string, now: Date, leadMinutes = BOOKING_LEAD_MINUTES): boolean {
  const start = slotStartIST(day, startTime);
  return start !== null && start.getTime() >= now.getTime() + leadMinutes * 60000;
}
