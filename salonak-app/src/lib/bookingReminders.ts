import type { BookingData } from '../api/bookingApi';

export function toLocalDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addCalendarDays(date: Date, days: number): Date {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function getBookingDateKey(dateValue: string): string | null {
  const dateOnlyMatch = dateValue.match(/^(\d{4}-\d{2}-\d{2})/);
  if (dateOnlyMatch) return dateOnlyMatch[1];

  const parsed = new Date(dateValue);
  return Number.isNaN(parsed.getTime()) ? null : toLocalDateKey(parsed);
}

export function groupUpcomingIncompleteBookings(bookings: BookingData[], now = new Date()) {
  const todayKey = toLocalDateKey(now);
  const tomorrowKey = toLocalDateKey(addCalendarDays(now, 1));
  const incompleteBookings = bookings.filter(
    (booking) => booking.status === 'pending' || booking.status === 'confirmed',
  );

  return {
    today: incompleteBookings.filter((booking) => getBookingDateKey(booking.bookingDate) === todayKey),
    tomorrow: incompleteBookings.filter((booking) => getBookingDateKey(booking.bookingDate) === tomorrowKey),
  };
}
