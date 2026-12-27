import { toLocalDateString } from '@/lib/localDate';
import { useState, useEffect, useCallback, useRef } from 'react';
import { toast } from 'sonner';
import {
  CalendarCheck,
  Plus,
  RefreshCw,
  Clock,
  CheckCircle2,
  XCircle,
  Filter,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Edit3,
  Globe,
  Monitor,
  Loader2,
  Phone,
  User as UserIcon,
  Mail,
  FileText,
  Download,
  BellRing,
  AlertTriangle,
  TrendingUp,
  WifiOff,
} from 'lucide-react';

import {
  bookingApi,
  testBookingConnection,
  BOOKING_API_URL,
  type BookingData,
  type BookingService,
  type CreateBookingPayload,
} from '@/api/bookingApi';
import { BOOKING_REMINDERS_REFRESH_EVENT } from '@/hooks/useBookingReminders';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

// ============================================
// HELPERS
// ============================================

const STATUS_CONFIG: Record<string, { label: string; color: string; icon: React.ReactNode; bg: string }> = {
  pending: {
    label: 'معلق',
    color: 'text-amber-600',
    icon: <Clock className="w-3.5 h-3.5" />,
    bg: 'bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-950/30 dark:border-amber-800 dark:text-amber-400',
  },
  confirmed: {
    label: 'مؤكد',
    color: 'text-emerald-600',
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
    bg: 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-400',
  },
  completed: {
    label: 'مكتمل',
    color: 'text-blue-600',
    icon: <CheckCircle2 className="w-3.5 h-3.5" />,
    bg: 'bg-blue-50 border-blue-200 text-blue-700 dark:bg-blue-950/30 dark:border-blue-800 dark:text-blue-400',
  },
  cancelled: {
    label: 'ملغي',
    color: 'text-red-600',
    icon: <XCircle className="w-3.5 h-3.5" />,
    bg: 'bg-red-50 border-red-200 text-red-700 dark:bg-red-950/30 dark:border-red-800 dark:text-red-400',
  },
};

const SOURCE_CONFIG: Record<string, { label: string; icon: React.ReactNode }> = {
  website: { label: 'الموقع', icon: <Globe className="w-3.5 h-3.5" /> },
  desktop: { label: 'يدوي', icon: <Monitor className="w-3.5 h-3.5" /> },
  manual: { label: 'يدوي', icon: <Monitor className="w-3.5 h-3.5" /> },
};

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('ar-EG', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString('ar-EG', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getServiceTitle(booking: BookingData): string {
  if (typeof booking.serviceId === 'object' && booking.serviceId?.title) {
    return booking.serviceId.title;
  }
  return 'حجز عام';
}

// ============================================
// MAIN PAGE COMPONENT
// ============================================

export default function BookingsPage() {
  // Connection state
  const [connected, setConnected] = useState<boolean | null>(null); // null = checking

  // Data state
  const [bookings, setBookings] = useState<BookingData[]>([]);
  const [services, setServices] = useState<BookingService[]>([]);
  const [stats, setStats] = useState<{ total: number; byStatus: Record<string, number> } | null>(null);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Pagination
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  // Filters
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterService, setFilterService] = useState<string>('all');
  const [filterStartDate, setFilterStartDate] = useState('');
  const [filterEndDate, setFilterEndDate] = useState('');

  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingBooking, setEditingBooking] = useState<BookingData | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  // Create form state
  const [createForm, setCreateForm] = useState<CreateBookingPayload>({
    phone: '',
    bookingDate: '',
    customerName: '',
    customerEmail: '',
    notes: '',
    status: 'confirmed',
  });
  const [createLoading, setCreateLoading] = useState(false);

  // Edit form state
  const [editForm, setEditForm] = useState<{ status: string; notes: string; customerName: string; customerEmail: string }>({
    status: '',
    notes: '',
    customerName: '',
    customerEmail: '',
  });
  const [editLoading, setEditLoading] = useState(false);

  // Polling / Notifications
  const [newBookingsCount, setNewBookingsCount] = useState(0);
  const [newBookings, setNewBookings] = useState<BookingData[]>([]);
  const lastPollRef = useRef<string>(new Date().toISOString());
  const pollIntervalRef = useRef<NodeJS.Timeout | null>(null);

  // ============================================
  // DATA FETCHING
  // ============================================

  const fetchBookings = useCallback(async (showLoader = true) => {
    if (showLoader) setLoading(true);
    else setRefreshing(true);

    try {
      const params: Record<string, any> = { page, limit: 20 };
      if (filterStatus && filterStatus !== 'all') params.status = filterStatus;
      if (filterService && filterService !== 'all') params.serviceId = filterService;
      if (filterStartDate) params.startDate = filterStartDate;
      if (filterEndDate) params.endDate = filterEndDate;

      const result = await bookingApi.getAll(params);
      setBookings(result.data);
      setTotalPages(result.pages);
      setTotal(result.total);
    } catch (err: any) {
      toast.error('فشل تحميل الحجوزات');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page, filterStatus, filterService, filterStartDate, filterEndDate]);

  const fetchStats = useCallback(async () => {
    try {
      const data = await bookingApi.getStats();
      setStats(data);
    } catch {
      // silent
    }
  }, []);

  const fetchServices = useCallback(async () => {
    try {
      const data = await bookingApi.getServices();
      setServices(data);
    } catch {
      // silent
    }
  }, []);

  // Poll for new bookings
  const pollNewBookings = useCallback(async () => {
    try {
      const recent = await bookingApi.getRecent(lastPollRef.current);
      if (recent.length > 0) {
        setNewBookingsCount((prev) => prev + recent.length);
        setNewBookings((prev) => [...recent, ...prev].slice(0, 20));
        toast.info(`🔔 ${recent.length} حجز جديد!`, {
          description: recent[0]?.customerName || recent[0]?.phone || '',
          duration: 5000,
        });
      }
      lastPollRef.current = new Date().toISOString();
    } catch {
      // silent
    }
  }, []);

  // ============================================
  // EFFECTS
  // ============================================

  // Check connection on mount
  useEffect(() => {
    let cancelled = false;

    const init = async () => {
      const ok = await testBookingConnection();
      if (cancelled) return;
      setConnected(ok);

      if (ok) {
        fetchBookings();
        fetchStats();
        fetchServices();

        // Start polling every 30 seconds
        lastPollRef.current = new Date().toISOString();
        pollIntervalRef.current = setInterval(pollNewBookings, 30000);
      }
    };

    init();

    return () => {
      cancelled = true;
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (connected) {
      fetchBookings();
    }
  }, [page, filterStatus, filterService, filterStartDate, filterEndDate]); // eslint-disable-line react-hooks/exhaustive-deps

  // ============================================
  // HANDLERS
  // ============================================

  const handleRetryConnection = async () => {
    setConnected(null);
    const ok = await testBookingConnection();
    setConnected(ok);
    if (ok) {
      fetchBookings();
      fetchStats();
      fetchServices();
      lastPollRef.current = new Date().toISOString();
      if (!pollIntervalRef.current) {
        pollIntervalRef.current = setInterval(pollNewBookings, 30000);
      }
    }
  };

  const handleCreate = async () => {
    if (!createForm.phone || !createForm.bookingDate) {
      toast.error('من فضلك أكمل البيانات المطلوبة');
      return;
    }

    setCreateLoading(true);
    try {
      await bookingApi.create(createForm);
      window.dispatchEvent(new Event(BOOKING_REMINDERS_REFRESH_EVENT));
      toast.success('تم إنشاء الحجز بنجاح');
      setShowCreateModal(false);
      setCreateForm({ phone: '', bookingDate: '', customerName: '', customerEmail: '', notes: '', status: 'confirmed' });
      fetchBookings(false);
      fetchStats();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'فشل إنشاء الحجز');
    } finally {
      setCreateLoading(false);
    }
  };

  const handleEdit = async () => {
    if (!editingBooking) return;
    setEditLoading(true);
    try {
      await bookingApi.update(editingBooking._id, editForm);
      window.dispatchEvent(new Event(BOOKING_REMINDERS_REFRESH_EVENT));
      toast.success('تم تحديث الحجز بنجاح');
      setShowEditModal(false);
      setEditingBooking(null);
      fetchBookings(false);
      fetchStats();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'فشل تحديث الحجز');
    } finally {
      setEditLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      await bookingApi.delete(deleteConfirm);
      window.dispatchEvent(new Event(BOOKING_REMINDERS_REFRESH_EVENT));
      toast.success('تم حذف الحجز');
      setDeleteConfirm(null);
      fetchBookings(false);
      fetchStats();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'فشل حذف الحجز');
    }
  };

  const handleQuickStatus = async (bookingId: string, newStatus: string) => {
    try {
      await bookingApi.update(bookingId, { status: newStatus });
      window.dispatchEvent(new Event(BOOKING_REMINDERS_REFRESH_EVENT));
      toast.success(`تم تغيير الحالة إلى ${STATUS_CONFIG[newStatus]?.label}`);
      fetchBookings(false);
      fetchStats();
    } catch {
      toast.error('فشل تغيير الحالة');
    }
  };

  const handleExportExcel = async () => {
    try {
      const blob = await bookingApi.exportExcel();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bookings-${toLocalDateString()}.xlsx`;
      a.click();
      window.URL.revokeObjectURL(url);
      toast.success('تم تحميل الملف');
    } catch {
      toast.error('فشل تحميل الملف');
    }
  };

  const openEditModal = (booking: BookingData) => {
    setEditingBooking(booking);
    setEditForm({
      status: booking.status,
      notes: booking.notes || '',
      customerName: booking.customerName || '',
      customerEmail: booking.customerEmail || '',
    });
    setShowEditModal(true);
  };

  const dismissNotifications = () => {
    setNewBookingsCount(0);
    setNewBookings([]);
    fetchBookings(false);
  };

  // ============================================
  // RENDER
  // ============================================

  return (
    <div className="min-h-screen p-6 space-y-6" dir="rtl">
      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
            <CalendarCheck className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold">إدارة الحجوزات</h1>
            <p className="text-sm text-muted-foreground">عرض وإدارة كل الحجوزات من الموقع والحجوزات اليدوية</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {connected && (
            <>
              <Button variant="outline" size="sm" onClick={handleExportExcel} className="gap-2">
                <Download className="w-4 h-4" />
                تصدير Excel
              </Button>
              <Button
                size="sm"
                onClick={() => setShowCreateModal(true)}
                className="gap-2 bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white shadow-lg"
              >
                <Plus className="w-4 h-4" />
                حجز جديد
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => { fetchBookings(false); fetchStats(); }}
                disabled={refreshing}
              >
                <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
              </Button>
            </>
          )}
        </div>
      </div>

      {/* Connection States */}
      {connected === null && (
        <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
          <Loader2 className="w-10 h-10 animate-spin text-blue-500" />
          <p className="text-muted-foreground font-medium">جاري الاتصال بسيرفر الحجز...</p>
        </div>
      )}

      {connected === false && (
        <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
          <div className="w-20 h-20 rounded-full bg-red-50 dark:bg-red-950/30 flex items-center justify-center">
            <WifiOff className="w-10 h-10 text-red-500" />
          </div>
          <h2 className="text-lg font-semibold">غير متصل بسيرفر الحجز</h2>
          <p className="text-sm text-muted-foreground max-w-md">
            تأكد أن سيرفر الحجز شغال على <span dir="ltr" className="font-mono text-xs bg-muted px-2 py-0.5 rounded">{BOOKING_API_URL}</span>
          </p>
          <Button onClick={handleRetryConnection} variant="outline" className="gap-2">
            <RefreshCw className="w-4 h-4" />
            إعادة المحاولة
          </Button>
        </div>
      )}

      {connected && (
        <>
          {/* New Bookings Notification Bar */}
          {newBookingsCount > 0 && (
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-amber-500/10 via-orange-500/10 to-red-500/10 border border-amber-200/50 dark:border-amber-800/30 p-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center animate-pulse">
                    <BellRing className="w-5 h-5 text-amber-600" />
                  </div>
                  <div>
                    <p className="font-bold text-amber-800 dark:text-amber-300">
                      🔔 {newBookingsCount} حجز جديد!
                    </p>
                    <p className="text-xs text-amber-700/70 dark:text-amber-400/70">
                      {newBookings[0]?.customerName || newBookings[0]?.phone || ''}
                      {newBookingsCount > 1 ? ` وآخرين...` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={dismissNotifications} className="text-xs border-amber-300">
                    عرض الحجوزات
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Stats Cards */}
          {stats && (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
              <StatsCard
                title="إجمالي الحجوزات"
                value={stats.total}
                icon={<CalendarCheck className="w-5 h-5" />}
                gradient="from-blue-500 to-indigo-600"
              />
              <StatsCard
                title="معلقة"
                value={stats.byStatus?.pending || 0}
                icon={<Clock className="w-5 h-5" />}
                gradient="from-amber-500 to-orange-600"
              />
              <StatsCard
                title="مؤكدة"
                value={stats.byStatus?.confirmed || 0}
                icon={<CheckCircle2 className="w-5 h-5" />}
                gradient="from-emerald-500 to-green-600"
              />
              <StatsCard
                title="مكتملة"
                value={stats.byStatus?.completed || 0}
                icon={<CheckCircle2 className="w-5 h-5" />}
                gradient="from-blue-400 to-cyan-500"
              />
              <StatsCard
                title="ملغية"
                value={stats.byStatus?.cancelled || 0}
                icon={<XCircle className="w-5 h-5" />}
                gradient="from-red-500 to-rose-600"
              />
              <StatsCard
                title="معدل التحويل"
                value={`${stats.total > 0 ? (((stats.byStatus?.completed || 0) / stats.total) * 100).toFixed(0) : 0}%`}
                icon={<TrendingUp className="w-5 h-5" />}
                gradient="from-purple-500 to-violet-600"
              />
            </div>
          )}

          {/* Filters */}
          <div className="flex flex-wrap items-end gap-3 p-4 rounded-xl bg-card border border-border/50">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Filter className="w-4 h-4" />
              فلاتر
            </div>
            <div className="flex-1 flex flex-wrap items-end gap-3">
              <div className="w-40">
                <Label className="text-xs text-muted-foreground mb-1 block">الحالة</Label>
                <Select value={filterStatus} onValueChange={(v) => { setFilterStatus(v); setPage(1); }}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">الكل</SelectItem>
                    <SelectItem value="pending">معلق</SelectItem>
                    <SelectItem value="confirmed">مؤكد</SelectItem>
                    <SelectItem value="completed">مكتمل</SelectItem>
                    <SelectItem value="cancelled">ملغي</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="w-48">
                <Label className="text-xs text-muted-foreground mb-1 block">الخدمة</Label>
                <Select value={filterService} onValueChange={(v) => { setFilterService(v); setPage(1); }}>
                  <SelectTrigger className="h-9 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">كل الخدمات</SelectItem>
                    {services.map((s) => (
                      <SelectItem key={s._id} value={s._id}>{s.title}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="w-40">
                <Label className="text-xs text-muted-foreground mb-1 block">من تاريخ</Label>
                <Input
                  type="date"
                  className="h-9 text-xs"
                  value={filterStartDate}
                  onChange={(e) => { setFilterStartDate(e.target.value); setPage(1); }}
                />
              </div>

              <div className="w-40">
                <Label className="text-xs text-muted-foreground mb-1 block">إلى تاريخ</Label>
                <Input
                  type="date"
                  className="h-9 text-xs"
                  value={filterEndDate}
                  onChange={(e) => { setFilterEndDate(e.target.value); setPage(1); }}
                />
              </div>

              {(filterStatus !== 'all' || filterService !== 'all' || filterStartDate || filterEndDate) && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs text-muted-foreground"
                  onClick={() => {
                    setFilterStatus('all');
                    setFilterService('all');
                    setFilterStartDate('');
                    setFilterEndDate('');
                    setPage(1);
                  }}
                >
                  مسح الفلاتر
                </Button>
              )}
            </div>
          </div>

          {/* Bookings Table */}
          <div className="rounded-xl border border-border/50 bg-card overflow-hidden shadow-sm">
            {loading ? (
              <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            ) : bookings.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 text-center space-y-3">
                <div className="w-16 h-16 rounded-full bg-muted/50 flex items-center justify-center">
                  <CalendarCheck className="w-8 h-8 text-muted-foreground/50" />
                </div>
                <p className="text-muted-foreground font-medium">لا توجد حجوزات</p>
                <p className="text-xs text-muted-foreground/70">لم يتم العثور على حجوزات بهذه الفلاتر</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/30">
                        <th className="text-right px-4 py-3 font-semibold text-muted-foreground text-xs">العميل</th>
                        <th className="text-right px-4 py-3 font-semibold text-muted-foreground text-xs">الهاتف</th>
                        <th className="text-right px-4 py-3 font-semibold text-muted-foreground text-xs">الخدمة</th>
                        <th className="text-right px-4 py-3 font-semibold text-muted-foreground text-xs">تاريخ الحجز</th>
                        <th className="text-right px-4 py-3 font-semibold text-muted-foreground text-xs">تاريخ الإنشاء</th>
                        <th className="text-center px-4 py-3 font-semibold text-muted-foreground text-xs">الحالة</th>
                        <th className="text-center px-4 py-3 font-semibold text-muted-foreground text-xs">المصدر</th>
                        <th className="text-center px-4 py-3 font-semibold text-muted-foreground text-xs">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bookings.map((booking) => (
                        <tr
                          key={booking._id}
                          className="border-b border-border/30 hover:bg-muted/20 transition-colors"
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-lg bg-accent/10 flex items-center justify-center text-accent">
                                <UserIcon className="w-4 h-4" />
                              </div>
                              <div>
                                <p className="font-medium text-sm">{booking.customerName || '—'}</p>
                                {booking.customerEmail && (
                                  <p className="text-[10px] text-muted-foreground">{booking.customerEmail}</p>
                                )}
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-sm font-mono" dir="ltr">{booking.phone}</span>
                          </td>
                          <td className="px-4 py-3">
                            <span className="text-sm">{getServiceTitle(booking)}</span>
                          </td>
                          <td className="px-4 py-3 text-sm">
                            {formatDate(booking.bookingDate)}
                          </td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">
                            {formatDate(booking.createdAt)} - {formatTime(booking.createdAt)}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold border ${STATUS_CONFIG[booking.status]?.bg || ''}`}>
                              {STATUS_CONFIG[booking.status]?.icon}
                              {STATUS_CONFIG[booking.status]?.label || booking.status}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                              {SOURCE_CONFIG[booking.source || 'website']?.icon}
                              {SOURCE_CONFIG[booking.source || 'website']?.label}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-center gap-1">
                              {/* Quick status change buttons */}
                              {booking.status === 'pending' && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30"
                                  onClick={() => handleQuickStatus(booking._id, 'confirmed')}
                                  title="تأكيد"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                </Button>
                              )}
                              {booking.status === 'confirmed' && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-7 w-7 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/30"
                                  onClick={() => handleQuickStatus(booking._id, 'completed')}
                                  title="إكمال"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-muted-foreground hover:text-foreground"
                                onClick={() => openEditModal(booking)}
                                title="تعديل"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"
                                onClick={() => setDeleteConfirm(booking._id)}
                                title="حذف"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                <div className="flex items-center justify-between px-4 py-3 border-t bg-muted/10">
                  <p className="text-xs text-muted-foreground">
                    إجمالي {total} حجز • صفحة {page} من {totalPages}
                  </p>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                    {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                      const pageNum = page <= 3 ? i + 1 : page - 2 + i;
                      if (pageNum > totalPages || pageNum < 1) return null;
                      return (
                        <Button
                          key={pageNum}
                          variant={pageNum === page ? 'default' : 'ghost'}
                          size="icon"
                          className="h-7 w-7 text-xs"
                          onClick={() => setPage(pageNum)}
                        >
                          {pageNum}
                        </Button>
                      );
                    })}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      disabled={page >= totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      )}

      {/* ============================================ */}
      {/* CREATE BOOKING MODAL */}
      {/* ============================================ */}
      <Dialog open={showCreateModal} onOpenChange={setShowCreateModal}>
        <DialogContent className="sm:max-w-lg" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Plus className="w-5 h-5 text-blue-500" />
              إنشاء حجز يدوي
            </DialogTitle>
            <DialogDescription>أضف حجز جديد من خلال تطبيق سطح المكتب</DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-2">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>رقم الهاتف *</Label>
                <div className="relative">
                  <Phone className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    dir="ltr"
                    className="text-left pr-9"
                    placeholder="01XXXXXXXXX"
                    value={createForm.phone}
                    onChange={(e) => setCreateForm((f) => ({ ...f, phone: e.target.value }))}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>تاريخ الحجز *</Label>
                <Input
                  type="date"
                  value={createForm.bookingDate}
                  onChange={(e) => setCreateForm((f) => ({ ...f, bookingDate: e.target.value }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label>اسم العميل</Label>
                <div className="relative">
                  <UserIcon className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    className="pr-9"
                    placeholder="اسم العميل"
                    value={createForm.customerName}
                    onChange={(e) => setCreateForm((f) => ({ ...f, customerName: e.target.value }))}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>البريد الإلكتروني</Label>
                <div className="relative">
                  <Mail className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input
                    dir="ltr"
                    className="text-left pr-9"
                    placeholder="email@example.com"
                    value={createForm.customerEmail}
                    onChange={(e) => setCreateForm((f) => ({ ...f, customerEmail: e.target.value }))}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label>الحالة</Label>
              <Select
                value={createForm.status}
                onValueChange={(v: any) => setCreateForm((f) => ({ ...f, status: v }))}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="confirmed">مؤكد</SelectItem>
                  <SelectItem value="pending">معلق</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>ملاحظات</Label>
              <div className="relative">
                <FileText className="absolute right-3 top-3 w-4 h-4 text-muted-foreground" />
                <textarea
                  className="w-full rounded-md border border-input bg-background px-3 py-2 pr-9 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-none"
                  rows={2}
                  placeholder="ملاحظات إضافية..."
                  value={createForm.notes}
                  onChange={(e) => setCreateForm((f) => ({ ...f, notes: e.target.value }))}
                />
              </div>
            </div>
          </div>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setShowCreateModal(false)}>إلغاء</Button>
            <Button
              onClick={handleCreate}
              disabled={createLoading}
              className="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-600 hover:to-indigo-700 text-white"
            >
              {createLoading ? <Loader2 className="w-4 h-4 animate-spin ml-2" /> : <Plus className="w-4 h-4 ml-2" />}
              إنشاء الحجز
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ============================================ */}
      {/* EDIT BOOKING MODAL */}
      {/* ============================================ */}
      <Dialog open={showEditModal} onOpenChange={setShowEditModal}>
        <DialogContent className="sm:max-w-md" dir="rtl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit3 className="w-5 h-5 text-blue-500" />
              تعديل الحجز
            </DialogTitle>
            <DialogDescription>
              {editingBooking && `${editingBooking.customerName || editingBooking.phone} — ${getServiceTitle(editingBooking)}`}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 mt-2">
            <div className="space-y-2">
              <Label>الحالة</Label>
              <Select value={editForm.status} onValueChange={(v) => setEditForm((f) => ({ ...f, status: v }))}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pending">معلق</SelectItem>
                  <SelectItem value="confirmed">مؤكد</SelectItem>
                  <SelectItem value="completed">مكتمل</SelectItem>
                  <SelectItem value="cancelled">ملغي</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>اسم العميل</Label>
              <Input
                value={editForm.customerName}
                onChange={(e) => setEditForm((f) => ({ ...f, customerName: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label>البريد الإلكتروني</Label>
              <Input
                dir="ltr"
                className="text-left"
                value={editForm.customerEmail}
                onChange={(e) => setEditForm((f) => ({ ...f, customerEmail: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label>ملاحظات</Label>
              <textarea
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 resize-none"
                rows={2}
                value={editForm.notes}
                onChange={(e) => setEditForm((f) => ({ ...f, notes: e.target.value }))}
              />
            </div>
          </div>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setShowEditModal(false)}>إلغاء</Button>
            <Button
              onClick={handleEdit}
              disabled={editLoading}
              className="bg-gradient-to-r from-blue-500 to-indigo-600 text-white"
            >
              {editLoading ? <Loader2 className="w-4 h-4 animate-spin ml-2" /> : <Edit3 className="w-4 h-4 ml-2" />}
              حفظ التعديلات
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ============================================ */}
      {/* DELETE CONFIRMATION */}
      {/* ============================================ */}
      <AlertDialog open={!!deleteConfirm} onOpenChange={(open) => !open && setDeleteConfirm(null)}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>تأكيد الحذف</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف هذا الحجز؟ لا يمكن التراجع عن هذا الإجراء.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              <Trash2 className="w-4 h-4 ml-2" />
              حذف الحجز
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

// ============================================
// STATS CARD SUB-COMPONENT
// ============================================

function StatsCard({
  title,
  value,
  icon,
  gradient,
}: {
  title: string;
  value: number | string;
  icon: React.ReactNode;
  gradient: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-xl bg-card border border-border/50 p-4 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-center justify-between mb-2">
        <div className={`w-9 h-9 rounded-lg bg-gradient-to-br ${gradient} flex items-center justify-center text-white shadow-sm`}>
          {icon}
        </div>
      </div>
      <p className="text-2xl font-bold tracking-tight">{value}</p>
      <p className="text-[11px] text-muted-foreground font-medium mt-0.5">{title}</p>
    </div>
  );
}
