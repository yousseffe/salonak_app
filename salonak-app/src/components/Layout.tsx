import React from 'react';
import AppSidebar from './AppSidebar';
import BookingReminderBanner from './bookings/BookingReminderBanner';
import { useBookingReminders } from '@/hooks/useBookingReminders';

interface LayoutProps {
  children: React.ReactNode;
}

const Layout = ({ children }: LayoutProps) => {
  const bookingReminders = useBookingReminders();
  const bookingReminderCount = bookingReminders.today.length + bookingReminders.tomorrow.length;

  return (
    <div className="min-h-screen bg-background" dir="rtl">
      <AppSidebar bookingReminderCount={bookingReminderCount} />
      <main className="mr-72 min-h-screen">
        <div className="container mx-auto p-6">
          <BookingReminderBanner {...bookingReminders} />
          {children}
        </div>
      </main>
    </div>
  );
};

export default Layout;
