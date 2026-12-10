import { Appointment } from '../models/appointment.js';
import type { DoctorDoc, WeekDay } from '../models/doctor.js';

const DAY_ORDER: WeekDay[] = ['sat', 'sun', 'mon', 'tue', 'wed', 'thu', 'fri'];

/** ISO date (YYYY-MM-DD) of "today" in Asia/Dhaka (+06). */
export function todayISO(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());
}

export function addDaysISO(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function weekdayOf(iso: string): WeekDay {
  const index = new Date(`${iso}T12:00:00Z`).getUTCDay();
  // JS: 0 sun ... 6 sat — remap to our sat-first week order lookup
  const map: Record<number, WeekDay> = { 0: 'sun', 1: 'mon', 2: 'tue', 3: 'wed', 4: 'thu', 5: 'fri', 6: 'sat' };
  return map[index];
}

export function isAvailableOn(doctor: DoctorDoc, date: string): boolean {
  const day = weekdayOf(date);
  return doctor.schedule.some((row) => row.day === day);
}

/** First ISO date within `withinDays` where the doctor has a schedule row. */
export function nextAvailableDate(doctor: DoctorDoc, withinDays = 7): string {
  const start = todayISO();
  for (let i = 0; i < withinDays; i += 1) {
    const date = addDaysISO(start, i);
    if (isAvailableOn(doctor, date)) return date;
  }
  return addDaysISO(start, withinDays);
}

/** Slot availability for one doctor on one date — real booked counts. */
export async function slotsFor(doctor: DoctorDoc, date: string) {
  const day = weekdayOf(date);
  const rows = doctor.schedule.filter((row) => row.day === day);
  if (rows.length === 0) return [];

  const bookedCounts = await Appointment.aggregate<{
    _id: string;
    count: number;
  }>([
    {
      $match: {
        doctorId: doctor._id,
        date,
        status: { $ne: 'cancelled' },
      },
    },
    { $group: { _id: '$slot', count: { $sum: 1 } } },
  ]);
  const bookedBySlot = new Map(bookedCounts.map((b) => [b._id, b.count]));

  return rows.map((row) => {
    const capacity = row.capacity ?? 20;
    const id = `${row.start}-${row.end}`;
    return {
      id,
      start: row.start,
      end: row.end,
      capacity,
      booked: bookedBySlot.get(id) ?? 0,
    };
  });
}

export { DAY_ORDER };
