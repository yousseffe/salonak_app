import { BOOKING_ENABLED } from '@/api/bookingApi';
import {
  Receipt,
  Users,
  Package,
  Wallet,
  LogOut,
  LayoutDashboard,
  Scissors,
  Calendar,
  CalendarCheck,
  FileSpreadsheet,
  ScrollText,
  Settings,
  Shield,
  Clock,
  Gift,
  BarChart2,
  Fingerprint
} from 'lucide-react';

import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { ar } from '@/lib/translations';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import logo from '@/assets/logo.png';

interface MenuItem {
  icon: any;
  label: string;
  path: string;
  description: string;
  adminOnly?: boolean;
}

const mainMenuItems: MenuItem[] = [
  { icon: Receipt, label: ar.invoice, path: '/', description: 'إنشاء فاتورة جديدة' },
  { icon: ScrollText, label: 'سجل الفواتير', path: '/invoices', description: 'عرض كل الفواتير' },
  { icon: Calendar, label: 'اليومية الشاملة', path: '/daily', description: 'داخل وخارج اليوم' },
  { icon: LayoutDashboard, label: ar.dashboard, path: '/dashboard', description: 'نظرة عامة' },
  { icon: LayoutDashboard, label: "التقارير والاحصائيات", path: '/reports', description: 'نظرة عامة' },
  { icon: BarChart2, label: 'التقرير المالي الشامل', path: '/financial-report', description: 'فواتير • مصروفات • Excel' },
];

const managementMenuItems: MenuItem[] = [
  { icon: Users, label: ar.customers, path: '/customers', description: 'إدارة العملاء' },
  { icon: Package, label: ar.products, path: '/products', description: 'المخزون' },
  { icon: Scissors, label: ar.services, path: '/services', description: 'قائمة الخدمات' },
  { icon: Users, label: 'الموظفين', path: '/employees', description: 'إدارة الصنايعية' },
  { icon: Clock, label: 'الحضور والانصراف', path: '/attendance', description: 'إدارة الحضور' },
  { icon: Fingerprint, label: 'جهاز البصمة', path: '/attendance/fingerprint', description: 'ربط K40 والمزامنة', adminOnly: true },
  ...(BOOKING_ENABLED ? [{ icon: CalendarCheck, label: 'الحجوزات', path: '/bookings', description: 'إدارة حجوزات الموقع' }] : []),
  { icon: Wallet, label: 'الحسابات', path: '/accounts', description: 'طرق الدفع والأرصدة' },
  { icon: Gift, label: 'الحوافز التلقائية', path: '/bonuses', description: 'أهداف ومكافآت', adminOnly: true },
  { icon: Settings, label: 'الإعدادات', path: '/settings', description: 'إعدادات النظام' },
  { icon: Shield, label: 'المستخدمين', path: '/users', description: 'إدارة الصلاحيات', adminOnly: true },
];

const expenseMenuItems = [
  { icon: Wallet, label: ar.expenses, path: '/expenses', description: 'المصروفات' },
  { icon: FileSpreadsheet, label: 'التصدير', path: '/expenses/export', description: 'Excel' },
];

interface AppSidebarProps {
  bookingReminderCount?: number;
}

export function AppSidebar({ bookingReminderCount = 0 }: AppSidebarProps) {
  const { logout, user } = useAuth();
  const location = useLocation();

  const renderMenuItem = (item: { icon: any; label: string; path: string; description: string }) => {
    const isActive = location.pathname === item.path;
    const Icon = item.icon;

    return (
      <Link
        key={item.path}
        to={item.path}
        className={cn(
          "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group relative",
          isActive
            ? "bg-gradient-to-l from-accent to-accent/90 text-accent-foreground shadow-lg shadow-accent/25"
            : "hover:bg-muted/80 text-muted-foreground hover:text-foreground"
        )}
      >
        <div className={cn(
          "w-10 h-10 rounded-lg flex items-center justify-center transition-all duration-200",
          isActive
            ? "bg-white/20"
            : "bg-muted/50 group-hover:bg-accent/10 group-hover:text-accent"
        )}>
          <Icon className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0">
          <p className={cn(
            "text-sm font-bold truncate",
            isActive && "text-white"
          )}>
            {item.label}
          </p>
          <p className={cn(
            "text-[10px] truncate",
            isActive ? "text-white/70" : "text-muted-foreground/70"
          )}>
            {item.description}
          </p>
        </div>
        {item.path === '/bookings' && bookingReminderCount > 0 && (
          <span
            className={cn(
              'flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-[10px] font-black',
              isActive ? 'bg-white text-accent' : 'bg-red-500 text-white ring-2 ring-red-500/15',
            )}
            aria-label={`${bookingReminderCount} حجوزات قريبة غير مكتملة`}
          >
            {bookingReminderCount > 99 ? '99+' : bookingReminderCount}
          </span>
        )}
        {isActive && (
          <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-white rounded-r-full" />
        )}
      </Link>
    );
  };

  return (
    <aside className="w-72 h-screen bg-card/95 backdrop-blur-xl border-l border-border/30 flex flex-col no-print fixed right-0 top-0 z-40 shadow-2xl">
      {/* Header */}
      <div className="h-20 flex items-center px-5 border-b border-border/30">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-white/5 flex items-center justify-center shadow-lg border border-white/10 overflow-hidden">
            <img src={logo} alt="صالونك" className="w-full h-full object-cover" />
          </div>
          <div className="flex flex-col">
            <span className="font-black text-lg tracking-tight leading-none uppercase">
              صالون<span className="text-accent">ك</span>
            </span>
            <span className="text-[9px] text-muted-foreground font-bold tracking-[0.2em] mt-1 uppercase">
              Salonak
            </span>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto py-4 px-3">
        {/* Main Section */}
        <div className="mb-6">
          <p className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-widest px-4 mb-3">
            الرئيسية
          </p>
          <div className="space-y-1.5">
            {mainMenuItems.map(renderMenuItem)}
          </div>
        </div>

        <Separator className="my-4 bg-border/30" />

        {/* Expenses Section - Moved up for easy access */}
        <div className="mb-6">
          <p className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-widest px-4 mb-3">
            المصروفات
          </p>
          <div className="space-y-1.5">
            {expenseMenuItems.map(renderMenuItem)}
          </div>
        </div>

        <Separator className="my-4 bg-border/30" />

        {/* Management Section */}
        <div className="mb-6">
          <p className="text-[10px] font-bold text-muted-foreground/60 uppercase tracking-widest px-4 mb-3">
            الإدارة
          </p>
          <div className="space-y-1.5">
            {managementMenuItems
              .filter((item: any) => !item.adminOnly || user?.role === 'admin')
              .map(renderMenuItem)}
          </div>
        </div>
      </div>

      {/* Footer - User Profile */}
      <div className="p-4 border-t border-border/30 bg-muted/10">
        <div className="flex items-center gap-3 p-3 rounded-xl bg-background/80 border border-border/40 shadow-sm">
          <Avatar className="h-11 w-11 border-2 border-accent/30 shadow-md">
            <AvatarImage src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.name || 'user'}`} />
            <AvatarFallback className="bg-accent/10 text-accent font-bold">
              {user?.name?.[0]?.toUpperCase() || 'U'}
            </AvatarFallback>
          </Avatar>

          <div className="flex-1 min-w-0 text-right">
            <p className="text-sm font-bold truncate">{user?.name || 'مستخدم'}</p>
            <p className="text-[10px] text-muted-foreground font-medium">
              {user?.role === 'admin' ? 'مدير النظام' : 'موظف'}
            </p>
          </div>

          <Button
            variant="ghost"
            size="icon"
            onClick={logout}
            className="h-9 w-9 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-all rounded-lg flex-shrink-0"
          >
            <LogOut className="w-4 h-4" />
          </Button>
        </div>
      </div>
    </aside>
  );
}

export default AppSidebar;
