import { describe, expect, it } from 'vitest';

import { groupUpcomingIncompleteBookings } from '../src/lib/bookingReminders.ts';

function booking(id, bookingDate, status) {
  return {
    _id: id,
    bookingDate,
    status,
    serviceId: { _id: 'service', title: 'خدمة', slug: 'service', price: 100 },
    phone: '01000000000',
    createdAt: '2026-07-01T00:00:00.000Z',
    updatedAt: '2026-07-01T00:00:00.000Z',
  };
}

describe('booking reminders', () => {
  it('groups only pending and confirmed bookings for today and tomorrow', () => {
    const now = new Date(2026, 6, 31, 23, 30);
    const result = groupUpcomingIncompleteBookings([
      booking('today-pending', '2026-07-31T00:00:00.000Z', 'pending'),
      booking('today-completed', '2026-07-31T00:00:00.000Z', 'completed'),
      booking('tomorrow-confirmed', '2026-08-01T00:00:00.000Z', 'confirmed'),
      booking('tomorrow-cancelled', '2026-08-01T00:00:00.000Z', 'cancelled'),
      booking('later', '2026-08-02T00:00:00.000Z', 'pending'),
    ], now);

    expect(result.today.map((item) => item._id)).toEqual(['today-pending']);
    expect(result.tomorrow.map((item) => item._id)).toEqual(['tomorrow-confirmed']);
  });
});
