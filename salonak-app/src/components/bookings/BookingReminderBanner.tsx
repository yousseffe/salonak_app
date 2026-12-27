import { AlertTriangle, BellRing, CalendarClock, ChevronLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import type { BookingData } from '@/api/bookingApi';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface BookingReminderBannerProps {
  today: BookingData[];
  tomorrow: BookingData[];
  loading: boolean;
}

export default function BookingReminderBanner({
  today,
  tomorrow,
  loading,
}: BookingReminderBannerProps) {
  const navigate = useNavigate();
  const total = today.length + tomorrow.length;

  if (loading || total === 0) return null;

  const hasTodayBookings = today.length > 0;

  return (
    <div
      className={cn(
        'mb-4 flex flex-wrap items-center gap-3 rounded-2xl border px-4 py-3 shadow-sm',
        hasTodayBookings
          ? 'border-red-200 bg-red-50 text-red-950 dark:border-red-900/70 dark:bg-red-950/30 dark:text-red-50'
          : 'border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/30 dark:text-amber-50',
      )}
      role="status"
      aria-live="polite"
    >
      <div
        className={cn(
          'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
          hasTodayBookings
            ? 'bg-red-100 text-red-600 dark:bg-red-900/50 dark:text-red-300'
            : 'bg-amber-100 text-amber-600 dark:bg-amber-900/50 dark:text-amber-300',
        )}
      >
        {hasTodayBookings ? <AlertTriangle className="h-5 w-5" /> : <BellRing className="h-5 w-5" />}
      </div>

      <div className="min-w-[220px] flex-1">
        <p className="text-sm font-bold">تذكير بالحجوزات القريبة</p>
        <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium">
          {today.length > 0 && (
            <span className="flex items-center gap-1.5">
              <CalendarClock className="h-3.5 w-3.5" />
              {today.length} {today.length === 1 ? 'حجز اليوم لم يكتمل' : 'حجوزات اليوم لم تكتمل'}
            </span>
          )}
          {tomorrow.length > 0 && (
            <span className="flex items-center gap-1.5">
              <CalendarClock className="h-3.5 w-3.5" />
              {tomorrow.length} {tomorrow.length === 1 ? 'حجز غدًا' : 'حجوزات غدًا'}
            </span>
          )}
        </div>
      </div>

      <Button
        type="button"
        variant="ghost"
        size="sm"
        className={cn(
          'gap-1.5 font-bold',
          hasTodayBookings
            ? 'text-red-700 hover:bg-red-100 hover:text-red-800 dark:text-red-300 dark:hover:bg-red-900/50'
            : 'text-amber-700 hover:bg-amber-100 hover:text-amber-800 dark:text-amber-300 dark:hover:bg-amber-900/50',
        )}
        onClick={() => navigate('/bookings')}
      >
        عرض الحجوزات
        <ChevronLeft className="h-4 w-4" />
      </Button>
    </div>
  );
}
