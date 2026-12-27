import { toLocalDateString } from '@/lib/localDate';
import React, { useState, useEffect } from 'react';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Clock,
  Calendar,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Timer,
  Edit2,
  Save,
  X,
  Info,
  TrendingUp,
  TrendingDown,
  HelpCircle,
  CalendarOff,
  Flame,
  Award,
  LogIn,
  LogOut,
  DollarSign,
  Scissors,
  Trash2
} from 'lucide-react';
import { format, parseISO, differenceInMinutes } from 'date-fns';
import { ar } from 'date-fns/locale';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from '@/components/ui/tooltip';
import { ManualAttendanceDialog } from '@/components/attendance/ManualAttendanceDialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

import {
  attendanceReportApi,
  attendanceApi,
  deductionApi,
  incentiveApi,
  employeeApi,
  employeeHolidayApi
} from '@/lib/ipc-api';

/**
 * صفحة تفاصيل الحضور الشاملة للموظف
 * تعرض كل المعلومات مع توضيحات لكل رقم
 */
export default function EmployeeAttendanceDetailsPage() {
  const { employeeId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const confirm = useConfirm();

  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  const [editingDeduction, setEditingDeduction] = useState<any>(null);
  const [editingIncentive, setEditingIncentive] = useState<any>(null);
  const [addingManualDeduction, setAddingManualDeduction] = useState(false);
  const [addingManualIncentive, setAddingManualIncentive] = useState(false);
  const [isEditAttendanceOpen, setIsEditAttendanceOpen] = useState(false);
  const [attendanceToEdit, setAttendanceToEdit] = useState<any>(null);

  const handleEditAttendance = (record: any) => {
    setAttendanceToEdit(record);
    setIsEditAttendanceOpen(true);
  };

  // Fetch employee report
  const { data: report, isLoading, error } = useQuery({
    queryKey: ['employeeAttendanceReport', employeeId, selectedMonth],
    queryFn: () => attendanceReportApi.getEmployeeReport(employeeId!, selectedMonth),
    enabled: !!employeeId
  });

  // Fetch grace balance
  const { data: graceBalance } = useQuery({
    queryKey: ['graceBalance', employeeId, selectedMonth],
    queryFn: () => attendanceApi.getGraceBalance(employeeId!, selectedMonth),
    enabled: !!employeeId
  });

  // Delete deduction mutation
  const deleteDeductionMutation = useMutation({
    mutationFn: (id: string) => deductionApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employeeAttendanceReport'] });
      toast.success('تم حذف الخصم بنجاح');
    }
  });

  // Delete incentive mutation
  const deleteIncentiveMutation = useMutation({
    mutationFn: (id: string) => incentiveApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employeeAttendanceReport'] });
      toast.success('تم حذف الحافز بنجاح');
    }
  });

  // Add manual deduction
  const addDeductionMutation = useMutation({
    mutationFn: (data: { date: string; amount: number; reason: string; type: string }) =>
      deductionApi.createManual(employeeId!, data.date, data.amount, data.reason, data.type),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employeeAttendanceReport'] });
      toast.success('تم إضافة الخصم بنجاح');
      setAddingManualDeduction(false);
    }
  });

  // Add manual incentive
  const addIncentiveMutation = useMutation({
    mutationFn: (data: { amount: number; type: string; description: string }) =>
      incentiveApi.createManual(employeeId!, selectedMonth, data.amount, data.type, data.description),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employeeAttendanceReport'] });
      toast.success('تم إضافة الحافز بنجاح');
      setAddingManualIncentive(false);
    }
  });

  // Delete attendance mutation
  const deleteAttendanceMutation = useMutation({
    mutationFn: (id: string) => attendanceApi.delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employeeAttendanceReport'] });
      toast.success('تم حذف سجل الحضور بنجاح');
    }
  });

  // Update deduction mutation
  const updateDeductionMutation = useMutation({
    mutationFn: (data: { id: string; amount: number; reason: string; type: string }) =>
      deductionApi.update(data.id, { amount: data.amount, reason: data.reason, type: data.type as any }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employeeAttendanceReport'] });
      toast.success('تم تحديث الخصم بنجاح');
      setEditingDeduction(null);
    }
  });

  // Update incentive mutation
  const updateIncentiveMutation = useMutation({
    mutationFn: (data: { id: string; amount: number; description: string; type: string }) =>
      incentiveApi.update(data.id, { amount: data.amount, description: data.description, type: data.type as any }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employeeAttendanceReport'] });
      toast.success('تم تحديث الحافز بنجاح');
      setEditingIncentive(null);
    }
  });

  // Delete holiday mutation
  const deleteHolidayMutation = useMutation({
    mutationFn: (id: string) => employeeHolidayApi.deleteHoliday(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employeeAttendanceReport'] });
      toast.success('تم حذف الإجازة بنجاح');
    }
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (error || !report) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-xl font-bold text-red-600">خطأ في تحميل البيانات</h2>
        <p className="text-muted-foreground mt-2">تأكد من وجود بيانات حضور للموظف في هذا الشهر</p>
        <Button onClick={() => navigate(-1)} className="mt-4">العودة</Button>
      </div>
    );
  }

  const { employee, attendance, deductions, incentives, salary, netAmount } = report;
  const holidays: any[] = (report as any).holidays || [];

  // Combine and sort records
  const combinedRecords = [
    ...attendance.records.map((r: any) => ({ ...r, recordType: 'attendance', dateObj: parseISO(r.date) })),
    ...holidays.map((h: any) => ({ ...h, recordType: 'holiday', date: h.startDate, dateObj: parseISO(h.startDate) }))
  ].sort((a, b) => b.dateObj.getTime() - a.dateObj.getTime());

  // Helper to get status badge
  const getStatusBadge = (record: any) => {
    const status = record.status;
    const checkIn = record.checkInTime ? new Date(record.checkInTime) : null;
    const checkOut = record.checkOutTime ? new Date(record.checkOutTime) : null;

    // Determine detailed status

    // Determine detailed status
    let statusText = '';
    let statusColor = '';
    let icon = null;
    let description = '';

    if (status === 'absent') {
      statusText = 'غائب';
      statusColor = 'destructive';
      icon = <XCircle className="w-3 h-3" />;
      description = 'لم يحضر في هذا اليوم';
    } else if (status === 'half-day') {
      statusText = 'نصف يوم';
      statusColor = 'warning';
      icon = <AlertTriangle className="w-3 h-3" />;
      description = 'حضور جزئي - تأخير كبير';
    } else if (status === 'late') {
      statusText = 'متأخر';
      statusColor = 'warning';
      icon = <Clock className="w-3 h-3" />;
      description = `تأخر ${record.lateMinutes} دقيقة عن موعد الحضور`;
    } else {
      statusText = 'حاضر';
      statusColor = 'success';
      icon = <CheckCircle className="w-3 h-3" />;
      description = 'حضر في الموعد';
    }

    // Check overtime
    if (record.overtimeMinutes > 0) {
      description += ` | إضافي: ${record.overtimeMinutes} دقيقة`;
    }

    return { statusText, statusColor, icon, description };
  };

  // Helper to get holiday type label
  const getHolidayLabel = (type: string) => {
    switch (type) {
      case 'official': return { text: 'إذن رسمي', color: 'bg-blue-100 text-blue-800 border-blue-200' };
      case 'unpaid': return { text: 'إذن / خصم', color: 'bg-orange-100 text-orange-800 border-orange-200' };
      case 'vacation': return { text: 'إجازة سنوية', color: 'bg-green-100 text-green-800 border-green-200' };
      case 'sick': return { text: 'إجازة مرضية', color: 'bg-red-100 text-red-800 border-red-200' };
      default: return { text: 'إجازة', color: 'bg-gray-100 text-gray-800 border-gray-200' };
    }
  };

  // Format time nicely
  const formatTime = (time: string | null) => {
    if (!time) return '---';
    return format(new Date(time), 'hh:mm a', { locale: ar });
  };

  // Get deduction explanation
  const getDeductionExplanation = (deduction: any) => {
    const ruleApplied = deduction.ruleApplied ?
      (typeof deduction.ruleApplied === 'string' ? JSON.parse(deduction.ruleApplied) : deduction.ruleApplied)
      : null;

    let explanation = deduction.reason || '';

    if (ruleApplied) {
      if (ruleApplied.tier === 'simple') {
        explanation = `نظام الدقيقة بدقيقتين: ${ruleApplied.originalMinutes} دقيقة تأخير × 2 = ${ruleApplied.effectiveMinutes} دقيقة خصم`;
      } else if (ruleApplied.tier === 'penalty-hour') {
        explanation = `تجاوز الحد اليومي (31 دقيقة) = خصم ساعة كاملة كعقوبة`;
      } else if (ruleApplied.tier === 'progressive') {
        explanation = `تجاوز الحد اليومي: ساعة عقوبة + الدقائق الإضافية × 2`;
      } else if (ruleApplied.tier === 'half-day') {
        explanation = `تأخير من 61-90 دقيقة = خصم نصف يوم (5 ساعات)`;
      } else if (ruleApplied.tier === 'absent') {
        explanation = `تأخير أكثر من 90 دقيقة = يُعتبر غياب = خصم يوم كامل`;
      }

      if (ruleApplied.isPeakDay) {
        explanation += ` | ⚠️ يوم ذروة = خصم مضاعف`;
      }
    }

    return explanation;
  };

  // Get incentive explanation
  const getIncentiveExplanation = (incentive: any) => {
    switch (incentive.type) {
      case 'commitment':
        return 'مكافأة الالتزام الشهري: لم يتجاوز 30 دقيقة من رصيد السماح';
      case 'peak-days':
        return 'حافز أيام الذروة: حضر الخميس والجمعة والسبت والأحد بدون تأخير أو غياب';
      case 'overtime':
        return `مقابل ${incentive.description || 'ساعات العمل الإضافي'} بمعامل 1.5`;
      case 'holiday-overtime':
        return `مقابل العمل في يوم إجازة رسمية بمعامل 2`;
      default:
        return incentive.description || 'حافز إضافي';
    }
  };

  return (
    <TooltipProvider>
      <div className="container mx-auto py-6 px-4 space-y-6" dir="rtl">
        {/* Header */}
        <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="rounded-full">
              <ArrowRight className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold">{employee.name}</h1>
              <p className="text-muted-foreground flex items-center gap-2">
                <Calendar className="w-4 h-4" />
                تقرير شهر {format(parseISO(`${selectedMonth}-01`), 'MMMM yyyy', { locale: ar })}
              </p>
            </div>
          </div>

          {/* Month Selector */}
          <div className="flex items-center gap-2">
            <Label>الشهر:</Label>
            <Input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="w-48"
            />
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
          {/* Grace Balance */}
          <Card className="col-span-2 md:col-span-1 border-blue-200 bg-gradient-to-br from-blue-50 to-white">
            <CardContent className="pt-6">
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center gap-2 cursor-help">
                    <Timer className="h-5 w-5 text-blue-600" />
                    <span className="text-sm text-blue-700">رصيد السماح</span>
                    <HelpCircle className="h-3 w-3 text-blue-400" />
                  </div>
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  <p>الدقائق المتبقية للتأخير بدون خصم. إذا نفذ الرصيد، كل دقيقة تأخير = دقيقتين خصم</p>
                </TooltipContent>
              </Tooltip>
              <div className="mt-2">
                <span className="text-2xl font-bold text-blue-700">{graceBalance?.remainingMinutes || 120}</span>
                <span className="text-sm text-blue-600"> / {graceBalance?.totalMinutes || 120} دقيقة</span>
              </div>
              <Progress
                value={((graceBalance?.remainingMinutes || 120) / (graceBalance?.totalMinutes || 120)) * 100}
                className="h-2 mt-2"
              />
            </CardContent>
          </Card>

          {/* Present Days */}
          <Card>
            <CardContent className="pt-6">
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center gap-2 cursor-help">
                    <CheckCircle className="h-5 w-5 text-green-600" />
                    <span className="text-sm">أيام الحضور</span>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p>عدد الأيام التي حضر فيها الموظف (سواء في الموعد أو متأخر)</p>
                </TooltipContent>
              </Tooltip>
              <p className="text-2xl font-bold mt-2">{attendance.summary.presentDays + attendance.summary.lateDays}</p>
            </CardContent>
          </Card>

          {/* Late Days */}
          <Card>
            <CardContent className="pt-6">
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center gap-2 cursor-help">
                    <AlertTriangle className="h-5 w-5 text-orange-600" />
                    <span className="text-sm">أيام التأخير</span>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p>عدد الأيام التي حضر فيها متأخراً عن موعد الشيفت الرسمي</p>
                </TooltipContent>
              </Tooltip>
              <p className="text-2xl font-bold mt-2">{attendance.summary.lateDays}</p>
            </CardContent>
          </Card>

          {/* Absent Days */}
          <Card>
            <CardContent className="pt-6">
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center gap-2 cursor-help">
                    <XCircle className="h-5 w-5 text-red-600" />
                    <span className="text-sm">أيام الغياب</span>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p>عدد أيام الغياب (لم يحضر أو تأخر أكثر من 90 دقيقة)</p>
                </TooltipContent>
              </Tooltip>
              <p className="text-2xl font-bold mt-2">{attendance.summary.absentDays}</p>
            </CardContent>
          </Card>

          {/* Peak Days */}
          <Card>
            <CardContent className="pt-6">
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center gap-2 cursor-help">
                    <Flame className="h-5 w-5 text-purple-600" />
                    <span className="text-sm">أيام الذروة</span>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p>أيام الخميس والجمعة والسبت والأحد التي حضر فيها. الحضور الكامل = حافز 200 جنيه</p>
                </TooltipContent>
              </Tooltip>
              <p className="text-2xl font-bold mt-2">{attendance.summary.peakDaysWorked}</p>
            </CardContent>
          </Card>

          {/* Holidays/Leaves */}
          <Card className="border-blue-200 bg-gradient-to-br from-blue-50 to-white">
            <CardContent className="pt-6">
              <Tooltip>
                <TooltipTrigger asChild>
                  <div className="flex items-center gap-2 cursor-help">
                    <CalendarOff className="h-5 w-5 text-blue-600" />
                    <span className="text-sm text-blue-700">الإجازات / الأذونات</span>
                  </div>
                </TooltipTrigger>
                <TooltipContent>
                  <p>عدد الإجازات والأذونات المسجلة هذا الشهر</p>
                </TooltipContent>
              </Tooltip>
              <p className="text-2xl font-bold mt-2 text-blue-700">{holidays.length}</p>
            </CardContent>
          </Card>
        </div>

        {/* Tabs */}
        <Tabs defaultValue="attendance" className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="attendance">
              <Clock className="ml-2 h-4 w-4" />
              سجل الحضور
            </TabsTrigger>
            <TabsTrigger value="holidays">
              <CalendarOff className="ml-2 h-4 w-4" />
              الإجازات ({holidays.length})
            </TabsTrigger>
            <TabsTrigger value="deductions">
              <TrendingDown className="ml-2 h-4 w-4" />
              الخصومات ({deductions.summary.totalAmount} ج.م)
            </TabsTrigger>
            <TabsTrigger value="incentives">
              <TrendingUp className="ml-2 h-4 w-4" />
              الحوافز ({incentives.summary.totalAmount} ج.م)
            </TabsTrigger>
            <TabsTrigger value="summary">
              <Info className="ml-2 h-4 w-4" />
              الملخص
            </TabsTrigger>
          </TabsList>

          {/* Attendance Records Tab */}
          <TabsContent value="attendance">
            <Card>
              <CardHeader>
                <CardTitle>سجل الحضور والانصراف التفصيلي</CardTitle>
                <CardDescription>
                  كل سجل يوضح وقت الحضور والانصراف والحالة مع شرح مفصل
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-muted/50">
                      <tr>
                        <th className="px-4 py-3 text-right">التاريخ</th>
                        <th className="px-4 py-3 text-right">اليوم</th>
                        <th className="px-4 py-3 text-right">
                          <div className="flex items-center gap-1">
                            <LogIn className="w-4 h-4" />
                            الحضور
                          </div>
                        </th>
                        <th className="px-4 py-3 text-right">
                          <div className="flex items-center gap-1">
                            <LogOut className="w-4 h-4" />
                            الانصراف
                          </div>
                        </th>
                        <th className="px-4 py-3 text-right">التأخير</th>
                        <th className="px-4 py-3 text-right">الإضافي</th>
                        <th className="px-4 py-3 text-right">الحالة</th>
                        <th className="px-4 py-3 text-right">ملاحظات</th>
                        <th className="px-4 py-3 text-right">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {combinedRecords.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="px-4 py-8 text-center text-muted-foreground">
                            لا توجد سجلات حضور أو إجازات لهذا الشهر
                          </td>
                        </tr>
                      ) : (
                        combinedRecords.map((record: any) => {
                          // Handle Holiday Record
                          if (record.recordType === 'holiday') {
                            const holidayDate = record.dateObj;
                            const dayName = format(holidayDate, 'EEEE', { locale: ar });
                            const { text, color } = getHolidayLabel(record.type);

                            return (
                              <tr key={`holiday-${record.id}`} className="bg-blue-50/50 hover:bg-blue-100/50 border-l-4 border-l-blue-400">
                                <td className="px-4 py-3 font-mono">
                                  {format(holidayDate, 'dd/MM/yyyy')}
                                </td>
                                <td className="px-4 py-3">
                                  <div className="flex items-center gap-2 font-medium">
                                    {dayName}
                                  </div>
                                </td>
                                <td className="px-4 py-3" colSpan={4}>
                                  <div className="flex items-center justify-center">
                                    <Badge variant="outline" className={`gap-1 px-3 py-1 ${color}`}>
                                      <CalendarOff className="w-3 h-3" />
                                      {text}
                                    </Badge>
                                  </div>
                                </td>
                                <td className="px-4 py-3 text-center">
                                  <span className="text-blue-600 font-medium">--</span>
                                </td>
                                <td className="px-4 py-3 text-muted-foreground text-xs max-w-[200px]">
                                  {record.reason || text}
                                </td>
                                <td className="px-4 py-3">
                                  <Button
                                    size="icon"
                                    variant="ghost"
                                    className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50"
                                    onClick={async () => {
                                      const confirmed = await confirm({ message: 'هل أنت متأكد من إلغاء هذه الإجازة؟', title: 'إلغاء إجازة', confirmText: 'إلغاء', variant: 'warning' });
                                      if (confirmed) {
                                        deleteHolidayMutation.mutate(record.id);
                                      }
                                    }}
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </Button>
                                </td>
                              </tr>
                            );
                          }

                          // Handle Attendance Record
                          const { statusText, statusColor, icon, description } = getStatusBadge(record);
                          const recordDate = parseISO(record.date);
                          const dayName = format(recordDate, 'EEEE', { locale: ar });
                          const isPeakDay = record.isPeakDay;

                          return (
                            <tr key={record.id} className={`hover:bg-muted/50 ${isPeakDay ? 'bg-purple-50' : ''}`}>
                              <td className="px-4 py-3 font-mono">
                                {format(recordDate, 'dd/MM/yyyy')}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center gap-2">
                                  {dayName}
                                  {isPeakDay && (
                                    <Tooltip>
                                      <TooltipTrigger>
                                        <Flame className="w-4 h-4 text-purple-500" />
                                      </TooltipTrigger>
                                      <TooltipContent>
                                        <p>يوم ذروة - الغياب فيه = خصم 3 أيام</p>
                                      </TooltipContent>
                                    </Tooltip>
                                  )}
                                </div>
                              </td>
                              <td className="px-4 py-3">
                                <span className={record.lateMinutes > 0 ? 'text-orange-600 font-medium' : 'text-green-600'}>
                                  {formatTime(record.checkInTime)}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                <span className={record.overtimeMinutes > 0 ? 'text-blue-600 font-medium' : ''}>
                                  {formatTime(record.checkOutTime)}
                                </span>
                              </td>
                              <td className="px-4 py-3">
                                {record.lateMinutes > 0 ? (
                                  <Tooltip>
                                    <TooltipTrigger>
                                      <Badge variant="destructive" className="cursor-help">
                                        {record.lateMinutes} د
                                      </Badge>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>تأخر {record.lateMinutes} دقيقة عن موعد الشيفت</p>
                                      {record.graceMinutesUsed > 0 && (
                                        <p className="text-blue-300">استخدم {record.graceMinutesUsed} دقيقة من رصيد السماح</p>
                                      )}
                                    </TooltipContent>
                                  </Tooltip>
                                ) : (
                                  <span className="text-green-600">---</span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                {record.overtimeMinutes > 0 ? (
                                  <Tooltip>
                                    <TooltipTrigger>
                                      <Badge className="bg-blue-500 cursor-help">
                                        +{record.overtimeMinutes} د
                                      </Badge>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                      <p>عمل إضافي {record.overtimeMinutes} دقيقة بعد نهاية الشيفت</p>
                                    </TooltipContent>
                                  </Tooltip>
                                ) : (
                                  <span className="text-muted-foreground">---</span>
                                )}
                              </td>
                              <td className="px-4 py-3">
                                <Tooltip>
                                  <TooltipTrigger>
                                    <Badge
                                      variant={statusColor as any}
                                      className="gap-1 cursor-help"
                                    >
                                      {icon}
                                      {statusText}
                                    </Badge>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <p>{description}</p>
                                  </TooltipContent>
                                </Tooltip>
                              </td>
                              <td className="px-4 py-3 text-muted-foreground text-xs max-w-[200px]">
                                {record.notes || description}
                              </td>
                              <td className="px-4 py-3">
                                <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => handleEditAttendance(record)}>
                                  <Edit2 className="w-4 h-4 text-blue-500" />
                                </Button>
                                <Button
                                  size="icon"
                                  variant="ghost"
                                  className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50"
                                  onClick={async () => {
                                    const confirmed = await confirm({ message: 'هل أنت متأكد من حذف سجل الحضور هذا؟', title: 'حذف سجل حضور', confirmText: 'حذف', variant: 'danger' });
                                    if (confirmed) {
                                      deleteAttendanceMutation.mutate(record.id);
                                    }
                                  }}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Holidays Tab */}
          <TabsContent value="holidays">
            <Card className="border-blue-200">
              <CardHeader>
                <CardTitle className="text-blue-700 flex items-center gap-2">
                  <CalendarOff className="h-5 w-5" />
                  سجل الإجازات والأذونات
                </CardTitle>
                <CardDescription>
                  جميع الإجازات والأذونات المسجلة لهذا الشهر
                </CardDescription>
              </CardHeader>
              <CardContent>
                {holidays.length === 0 ? (
                  <div className="py-12 text-center text-muted-foreground">
                    <CalendarOff className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                    <p>لا توجد إجازات أو أذونات مسجلة هذا الشهر</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {holidays.map((holiday: any) => {
                      const { text, color } = getHolidayLabel(holiday.type);
                      return (
                        <div
                          key={holiday.id}
                          className="flex items-center justify-between p-4 rounded-lg border bg-blue-50 border-blue-100 hover:bg-blue-100 transition-colors"
                        >
                          <div className="flex items-center gap-4">
                            <CalendarOff className="w-5 h-5 text-blue-500 flex-shrink-0" />
                            <div>
                              <div className="flex items-center gap-2 mb-1">
                                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full border ${color}`}>
                                  {text}
                                </span>
                                <span className="text-sm text-muted-foreground">
                                  {holiday.startDate}
                                  {holiday.endDate && holiday.endDate !== holiday.startDate && ` → ${holiday.endDate}`}
                                </span>
                              </div>
                              {holiday.reason && (
                                <p className="text-sm text-blue-800 font-medium">{holiday.reason}</p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {holiday.isApproved ? (
                              <span className="text-xs text-green-600 flex items-center gap-1">
                                <CheckCircle className="w-3 h-3" /> معتمد
                              </span>
                            ) : (
                              <span className="text-xs text-orange-600 flex items-center gap-1">
                                <AlertTriangle className="w-3 h-3" /> قيد الانتظار
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Deductions Tab */}
          <TabsContent value="deductions">
            <Card className="border-red-200">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-red-700 flex items-center gap-2">
                    <TrendingDown className="h-5 w-5" />
                    سجل الخصومات
                  </CardTitle>
                  <CardDescription>
                    كل خصم موضح سببه وكيفية حسابه. يمكنك تعديل أو حذف أي خصم.
                  </CardDescription>
                </div>
                <Button onClick={() => setAddingManualDeduction(true)} variant="outline">
                  إضافة خصم يدوي
                </Button>
              </CardHeader>
              <CardContent>
                {deductions.records.length === 0 ? (
                  <div className="py-12 text-center text-muted-foreground">
                    <CheckCircle className="w-12 h-12 mx-auto mb-3 text-green-500" />
                    <p>لا توجد خصومات هذا الشهر 🎉</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {deductions.records.map((deduction: any) => (
                      <div
                        key={deduction.id}
                        className="p-4 bg-red-50 rounded-lg border border-red-100 hover:bg-red-100 transition-colors"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <Badge variant="destructive">
                                {deduction.type === 'late' && 'تأخير'}
                                {deduction.type === 'absent' && 'غياب'}
                                {deduction.type === 'peak-absent' && 'غياب يوم ذروة'}
                                {deduction.type === 'half-day' && 'نصف يوم'}
                                {deduction.type === 'other' && 'أخرى'}
                              </Badge>
                              <span className="text-sm text-muted-foreground">
                                {format(parseISO(deduction.date), 'dd MMMM yyyy', { locale: ar })}
                              </span>
                              {deduction.isAutoCalculated && (
                                <Tooltip>
                                  <TooltipTrigger>
                                    <Badge variant="outline" className="text-xs">تلقائي</Badge>
                                  </TooltipTrigger>
                                  <TooltipContent>
                                    <p>تم حسابه تلقائياً بناءً على قواعد الحضور</p>
                                  </TooltipContent>
                                </Tooltip>
                              )}
                            </div>
                            <p className="font-medium text-red-800">{deduction.reason}</p>
                            <p className="text-sm text-red-600 mt-1 flex items-start gap-1">
                              <Info className="w-4 h-4 mt-0.5 flex-shrink-0" />
                              {getDeductionExplanation(deduction)}
                            </p>
                            {deduction.lateMinutes && (
                              <p className="text-xs text-muted-foreground mt-1">
                                دقائق التأخير الأصلية: {deduction.lateMinutes} دقيقة
                              </p>
                            )}
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-2xl font-bold text-red-600">
                              -{deduction.amount} ج.م
                            </span>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setEditingDeduction(deduction)}
                                className="text-blue-600 hover:text-blue-800 hover:bg-blue-100"
                              >
                                <Edit2 className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => deleteDeductionMutation.mutate(deduction.id)}
                                className="text-red-600 hover:text-red-800 hover:bg-red-200"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Summary */}
                <div className="mt-6 p-4 bg-red-100 rounded-lg">
                  <div className="flex justify-between items-center">
                    <span className="font-medium">إجمالي الخصومات</span>
                    <span className="text-2xl font-bold text-red-700">-{deductions.summary.totalAmount} ج.م</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Incentives Tab */}
          <TabsContent value="incentives">
            <Card className="border-green-200">
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle className="text-green-700 flex items-center gap-2">
                    <TrendingUp className="h-5 w-5" />
                    سجل الحوافز والمكافآت
                  </CardTitle>
                  <CardDescription>
                    كل حافز موضح سببه ومصدره. يمكنك إضافة حوافز يدوية.
                  </CardDescription>
                </div>
                <Button onClick={() => setAddingManualIncentive(true)} variant="outline">
                  إضافة حافز يدوي
                </Button>
              </CardHeader>
              <CardContent>
                {incentives.records.length === 0 ? (
                  <div className="py-12 text-center text-muted-foreground">
                    <Award className="w-12 h-12 mx-auto mb-3 text-gray-300" />
                    <p>لا توجد حوافز مسجلة هذا الشهر</p>
                    <p className="text-sm">الحوافز تُحسب تلقائياً في نهاية الشهر</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {incentives.records.map((incentive: any) => (
                      <div
                        key={incentive.id}
                        className="p-4 bg-green-50 rounded-lg border border-green-100 hover:bg-green-100 transition-colors"
                      >
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                              <Badge className="bg-green-500">
                                {incentive.type === 'commitment' && 'مكافأة الالتزام'}
                                {incentive.type === 'peak-days' && 'حافز أيام الذروة'}
                                {incentive.type === 'overtime' && 'إضافي'}
                                {incentive.type === 'holiday-overtime' && 'إضافي إجازة'}
                                {incentive.type === 'other' && 'أخرى'}
                              </Badge>
                              <span className="text-sm text-muted-foreground">{incentive.month}</span>
                              {incentive.isAutoCalculated && (
                                <Badge variant="outline" className="text-xs">تلقائي</Badge>
                              )}
                            </div>
                            <p className="font-medium text-green-800">
                              {incentive.description || incentive.type}
                            </p>
                            <p className="text-sm text-green-600 mt-1 flex items-start gap-1">
                              <Award className="w-4 h-4 mt-0.5 flex-shrink-0" />
                              {getIncentiveExplanation(incentive)}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-2xl font-bold text-green-600">
                              +{incentive.amount} ج.م
                            </span>
                            <div className="flex items-center gap-1">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setEditingIncentive(incentive)}
                                className="text-blue-600 hover:text-blue-800 hover:bg-blue-100"
                              >
                                <Edit2 className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => deleteIncentiveMutation.mutate(incentive.id)}
                                className="text-green-600 hover:text-green-800 hover:bg-green-200"
                              >
                                <X className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Summary */}
                <div className="mt-6 p-4 bg-green-100 rounded-lg">
                  <div className="flex justify-between items-center">
                    <span className="font-medium">إجمالي الحوافز</span>
                    <span className="text-2xl font-bold text-green-700">+{incentives.summary.totalAmount} ج.م</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Summary Tab */}
          <TabsContent value="summary">
            <div className="grid gap-6 md:grid-cols-2">
              {/* Earnings */}
              <Card className="border-green-200">
                <CardHeader>
                  <CardTitle className="text-green-700">المستحقات (+)</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {/* Base Salary */}
                  {(salary?.base || 0) > 0 && (
                    <div className="flex justify-between items-center p-3 bg-green-50/50 rounded-lg border border-green-100">
                      <span className="flex items-center gap-2">
                        <DollarSign className="w-4 h-4 text-green-600" />
                        الراتب الأساسي
                      </span>
                      <span className="font-bold text-green-700">{salary?.base} ج.م</span>
                    </div>
                  )}

                  {/* Commissions */}
                  {(salary?.commission || 0) > 0 && (
                    <div className="flex justify-between items-center p-3 bg-green-50/50 rounded-lg border border-green-100">
                      <Tooltip>
                        <TooltipTrigger className="flex items-center gap-2 cursor-help">
                          <Scissors className="w-4 h-4 text-green-600" />
                          <span>عمولة الخدمات</span>
                          <HelpCircle className="w-3 h-3 text-muted-foreground" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>عدد الخدمات: {salary?.serviceExecutions?.length || 0} خدمة</p>
                          {salary?.serviceExecutions?.map((s: any, i: number) => (
                            <div key={i} className="text-xs">{s.serviceName}: {s.commissionAmount} ج.م</div>
                          ))}
                        </TooltipContent>
                      </Tooltip>
                      <span className="font-bold text-green-700">+{salary?.commission} ج.م</span>
                    </div>
                  )}

                  {Object.entries(incentives.summary.byType || {}).map(([type, data]: [string, any]) => (
                    <div key={type} className="flex justify-between items-center p-3 bg-green-50 rounded-lg">
                      <Tooltip>
                        <TooltipTrigger className="flex items-center gap-2 cursor-help">
                          <span>
                            {type === 'commitment' && 'مكافأة الالتزام'}
                            {type === 'peak-days' && 'حافز أيام الذروة'}
                            {type === 'overtime' && 'العمل الإضافي'}
                            {type === 'holiday-overtime' && 'إضافي الإجازات'}
                            {type === 'other' && 'حوافز أخرى'}
                          </span>
                          <HelpCircle className="w-3 h-3 text-muted-foreground" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>عدد: {data.count} مرة</p>
                        </TooltipContent>
                      </Tooltip>
                      <span className="font-bold text-green-600">+{data.amount} ج.م</span>
                    </div>
                  ))}
                  {Object.keys(incentives.summary.byType || {}).length === 0 && (
                    <p className="text-center text-muted-foreground py-4">لا توجد حوافز</p>
                  )}
                </CardContent>
              </Card>

              {/* Deductions */}
              <Card className="border-red-200">
                <CardHeader>
                  <CardTitle className="text-red-700">الخصومات (-)</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {Object.entries(deductions.summary.byType || {}).map(([type, data]: [string, any]) => (
                    <div key={type} className="flex justify-between items-center p-3 bg-red-50 rounded-lg">
                      <Tooltip>
                        <TooltipTrigger className="flex items-center gap-2 cursor-help">
                          <span>
                            {type === 'late' && 'خصم التأخير'}
                            {type === 'absent' && 'خصم الغياب'}
                            {type === 'peak-absent' && 'غياب يوم ذروة'}
                            {type === 'half-day' && 'خصم نصف يوم'}
                            {type === 'other' && 'خصومات أخرى'}
                          </span>
                          <HelpCircle className="w-3 h-3 text-muted-foreground" />
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>عدد: {data.count} مرة</p>
                        </TooltipContent>
                      </Tooltip>
                      <span className="font-bold text-red-600">-{data.amount} ج.م</span>
                    </div>
                  ))}
                  {Object.keys(deductions.summary.byType || {}).length === 0 && (
                    <p className="text-center text-muted-foreground py-4">لا توجد خصومات 🎉</p>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Net Total */}
            <Card className={`mt-6 ${netAmount >= 0 ? 'bg-gradient-to-r from-green-100 to-green-50 border-green-300' : 'bg-gradient-to-r from-red-100 to-red-50 border-red-300'}`}>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-lg font-medium">صافي المستحقات/الخصومات</p>
                    <p className="text-sm text-muted-foreground">
                      = إجمالي الحوافز ({incentives.summary.totalAmount} ج.م) - إجمالي الخصومات ({deductions.summary.totalAmount} ج.م)
                    </p>
                  </div>
                  <div className={`text-4xl font-bold ${netAmount >= 0 ? 'text-green-700' : 'text-red-700'}`}>
                    {netAmount >= 0 ? '+' : ''}{netAmount} ج.م
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* Add Manual Deduction Dialog */}
        <Dialog open={addingManualDeduction} onOpenChange={setAddingManualDeduction}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>إضافة خصم يدوي</DialogTitle>
              <DialogDescription>أضف خصماً يدوياً مع توضيح السبب</DialogDescription>
            </DialogHeader>
            <form onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.currentTarget);
              addDeductionMutation.mutate({
                date: formData.get('date') as string,
                amount: Number(formData.get('amount')),
                reason: formData.get('reason') as string,
                type: formData.get('type') as string
              });
            }}>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>التاريخ</Label>
                  <Input type="date" name="date" required defaultValue={toLocalDateString()} />
                </div>
                <div className="space-y-2">
                  <Label>المبلغ (ج.م)</Label>
                  <div className="flex gap-2 items-center">
                    <Input type="number" name="amount" required min="1" placeholder="0" className="flex-1" />
                    <span className="text-sm font-bold text-muted-foreground">ج.م</span>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>النوع</Label>
                  <Select name="type" defaultValue="other">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="late">تأخير</SelectItem>
                      <SelectItem value="absent">غياب</SelectItem>
                      <SelectItem value="peak-absent">غياب يوم ذروة</SelectItem>
                      <SelectItem value="half-day">نصف يوم</SelectItem>
                      <SelectItem value="other">أخرى</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>السبب</Label>
                  <Textarea name="reason" required placeholder="اشرح سبب الخصم بالتفصيل..." />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setAddingManualDeduction(false)}>
                  إلغاء
                </Button>
                <Button type="submit" className="bg-red-600 hover:bg-red-700">
                  إضافة الخصم
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>

        {/* Edit Deduction Dialog */}
        <Dialog open={!!editingDeduction} onOpenChange={(open) => !open && setEditingDeduction(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>تعديل الخصم</DialogTitle>
              <DialogDescription>تعديل قيمة أو سبب الخصم</DialogDescription>
            </DialogHeader>
            {editingDeduction && (
              <form onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                updateDeductionMutation.mutate({
                  id: editingDeduction.id,
                  amount: Number(formData.get('amount')),
                  reason: formData.get('reason') as string,
                  type: formData.get('type') as string
                });
              }}>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>المبلغ (ج.م)</Label>
                    <div className="flex gap-2 items-center">
                      <Input
                        type="number"
                        name="amount"
                        required
                        min="1"
                        defaultValue={editingDeduction.amount}
                        className="flex-1 text-lg font-bold"
                      />
                      <span className="text-sm font-bold text-muted-foreground">ج.م</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>النوع</Label>
                    <Select name="type" defaultValue={editingDeduction.type || 'other'}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="late">تأخير</SelectItem>
                        <SelectItem value="absent">غياب</SelectItem>
                        <SelectItem value="peak-absent">غياب يوم ذروة</SelectItem>
                        <SelectItem value="half-day">نصف يوم</SelectItem>
                        <SelectItem value="other">أخرى</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>السبب</Label>
                    <Textarea
                      name="reason"
                      required
                      defaultValue={editingDeduction.reason}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setEditingDeduction(null)}>
                    إلغاء
                  </Button>
                  <Button type="submit" className="bg-primary hover:bg-primary/90">
                    <Save className="ml-2 h-4 w-4" />
                    حفظ التعديلات
                  </Button>
                </DialogFooter>
              </form>
            )}
          </DialogContent>
        </Dialog>

        {/* Edit Incentive Dialog */}
        <Dialog open={!!editingIncentive} onOpenChange={(open) => !open && setEditingIncentive(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>تعديل الحافز</DialogTitle>
              <DialogDescription>تعديل قيمة أو وصف الحافز</DialogDescription>
            </DialogHeader>
            {editingIncentive && (
              <form onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                updateIncentiveMutation.mutate({
                  id: editingIncentive.id,
                  amount: Number(formData.get('amount')),
                  description: formData.get('description') as string,
                  type: formData.get('type') as string
                });
              }}>
                <div className="space-y-4 py-4">
                  <div className="space-y-2">
                    <Label>المبلغ (ج.م)</Label>
                    <div className="flex gap-2 items-center">
                      <Input
                        type="number"
                        name="amount"
                        required
                        min="1"
                        defaultValue={editingIncentive.amount}
                        className="flex-1 text-lg font-bold"
                      />
                      <span className="text-sm font-bold text-muted-foreground">ج.م</span>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label>النوع</Label>
                    <Select name="type" defaultValue={editingIncentive.type || 'other'}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="commitment">مكافأة الالتزام</SelectItem>
                        <SelectItem value="peak-days">حافز أيام الذروة</SelectItem>
                        <SelectItem value="overtime">إضافي</SelectItem>
                        <SelectItem value="holiday-overtime">إضافي إجازة</SelectItem>
                        <SelectItem value="other">أخرى</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label>الوصف</Label>
                    <Textarea
                      name="description"
                      required
                      defaultValue={editingIncentive.description || editingIncentive.type}
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setEditingIncentive(null)}>
                    إلغاء
                  </Button>
                  <Button type="submit" className="bg-green-600 hover:bg-green-700">
                    <Save className="ml-2 h-4 w-4" />
                    حفظ التعديلات
                  </Button>
                </DialogFooter>
              </form>
            )}
          </DialogContent>
        </Dialog>

        {/* Add Manual Incentive Dialog */}
        <Dialog open={addingManualIncentive} onOpenChange={setAddingManualIncentive}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>إضافة حافز يدوي</DialogTitle>
              <DialogDescription>أضف حافزاً أو مكافأة يدوية مع توضيح السبب</DialogDescription>
            </DialogHeader>
            <form onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.currentTarget);
              addIncentiveMutation.mutate({
                amount: Number(formData.get('amount')),
                type: formData.get('type') as string,
                description: formData.get('description') as string
              });
            }}>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>المبلغ (جنيه)</Label>
                  <Input type="number" name="amount" required min="1" placeholder="0" />
                </div>
                <div className="space-y-2">
                  <Label>النوع</Label>
                  <Select name="type" defaultValue="other">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="commitment">مكافأة الالتزام</SelectItem>
                      <SelectItem value="peak-days">حافز أيام الذروة</SelectItem>
                      <SelectItem value="overtime">إضافي</SelectItem>
                      <SelectItem value="holiday-overtime">إضافي إجازة</SelectItem>
                      <SelectItem value="other">أخرى</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>الوصف</Label>
                  <Textarea name="description" required placeholder="اشرح سبب الحافز بالتفصيل..." />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setAddingManualIncentive(false)}>
                  إلغاء
                </Button>
                <Button type="submit" className="bg-green-600 hover:bg-green-700">
                  إضافة الحافز
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
        <ManualAttendanceDialog
          open={isEditAttendanceOpen}
          onOpenChange={setIsEditAttendanceOpen}
          employees={[employee]}
          onSuccess={() => queryClient.invalidateQueries({ queryKey: ['employeeAttendanceReport'] })}
          existingAttendance={attendanceToEdit}
        />
      </div>
    </TooltipProvider>
  );
}
