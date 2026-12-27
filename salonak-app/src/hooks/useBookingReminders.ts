import { useCallback, useEffect, useState } from 'react';

import { BOOKING_ENABLED, bookingApi, type BookingData } from '@/api/bookingApi';
import {
  addCalendarDays,
  groupUpcomingIncompleteBookings,
  toLocalDateKey,
} from '@/lib/bookingReminders';

export const BOOKING_REMINDERS_REFRESH_EVENT = 'booking-reminders:refresh';

export interface BookingReminders {
  today: BookingData[];
  tomorrow: BookingData[];
  loading: boolean;
}

export function useBookingReminders(): BookingReminders & { refresh: () => Promise<void> } {
  const [today, setToday] = useState<BookingData[]>([]);
  const [tomorrow, setTomorrow] = useState<BookingData[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    const now = new Date();
    const startDate = toLocalDateKey(now);
    const dayAfterTomorrow = toLocalDateKey(addCalendarDays(now, 2));

    if (!BOOKING_ENABLED) {
      setLoading(false);
      return;
    }
    try {
      const response = await bookingApi.getAll({
        page: 1,
        limit: 500,
        startDate: `${startDate}T00:00:00.000Z`,
        endDate: `${dayAfterTomorrow}T00:00:00.000Z`,
      });
      const grouped = groupUpcomingIncompleteBookings(response.data, now);
      setToday(grouped.today);
      setTomorrow(grouped.tomorrow);
    } catch {
      // The booking page handles connection errors. Keep reminders unobtrusive elsewhere.
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();

    const interval = window.setInterval(() => void refresh(), 5 * 60 * 1000);
    const handleRefresh = () => void refresh();
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') void refresh();
    };

    window.addEventListener(BOOKING_REMINDERS_REFRESH_EVENT, handleRefresh);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener(BOOKING_REMINDERS_REFRESH_EVENT, handleRefresh);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [refresh]);

  return { today, tomorrow, loading, refresh };
}
