import { toLocalDateString } from '@/lib/localDate';
import React, { useState, useEffect } from 'react';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useEmployees } from '@/contexts/EmployeeContext';
import { employeeApi, attendanceApi, deductionApi, incentiveApi, attendanceReportApi, salaryReportApi, commissionApi } from '@/lib/ipc-api';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Calendar as CalendarIcon,
  ArrowRight,
  DollarSign,
  Scissors,
  TrendingUp,
  Clock,
  AlertTriangle,
  CheckCircle,
  XCircle,
  Award,
  Timer,
  Minus,
  Plus,
  CalendarDays,
  Pencil,
  Trash2,
  Gift,
  Save
} from 'lucide-react';
import {
  format,
  startOfWeek,
  endOfWeek,
  startOfMonth,
  endOfMonth,
  startOfDay,
  endOfDay,
  addDays,
  addWeeks,
  addMonths,
  subDays,
  subWeeks,
  subMonths,
  isSameDay
} from 'date-fns';
import { ar } from 'date-fns/locale';
import { DateRange } from 'react-day-picker';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { DeductionDialog } from '@/components/attendance/DeductionDialog';
import { WithdrawalDialog } from '@/components/attendance/WithdrawalDialog';
import { ManualAdjustmentDialog } from '@/components/attendance/ManualAdjustmentDialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { EmployeeCommissionTab } from '@/components/commission/EmployeeCommissionTab';
import { Settings } from 'lucide-react';

const EmployeeDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { employees, refreshEmployees } = useEmployees();

  // Helper for dates based on salary period
  const getCycleRange = (baseDate: Date, period: string): DateRange => {
    if (period === 'daily') {
      return { from: startOfDay(baseDate), to: endOfDay(baseDate) };
    } else if (period === 'weekly') {
      return {
        from: startOfWeek(baseDate, { weekStartsOn: 6 }), // Saturday in Egypt
        to: endOfWeek(baseDate, { weekStartsOn: 6 })
      };
    } else {
      return { from: startOfMonth(baseDate), to: endOfMonth(baseDate) };
    }
  };

  const employee = employees.find(e => e.id === id);
  const salaryPeriod = (employee?.salaryPeriod as 'daily' | 'weekly' | 'monthly') || 'monthly';

  // State initialization
  const [date, setDate] = useState<DateRange | undefined>(undefined);

  // Set initial date when employee is loaded
  useEffect(() => {
    if (employee && !date) {
      setDate(getCycleRange(new Date(), salaryPeriod));
    }
  }, [employee]);

  const handlePrevCycle = () => {
    if (!date?.from) return;
    const currentFrom = date.from;
    let newRange;
    if (salaryPeriod === 'daily') {
      newRange = getCycleRange(subDays(currentFrom, 1), 'daily');
    } else if (salaryPeriod === 'weekly') {
      newRange = getCycleRange(subWeeks(currentFrom, 1), 'weekly');
    } else {
      newRange = getCycleRange(subMonths(currentFrom, 1), 'monthly');
    }
    setDate(newRange);
  };

  const handleNextCycle = () => {
    if (!date?.from) return;
    const currentFrom = date.from;
    let newRange;
    if (salaryPeriod === 'daily') {
      newRange = getCycleRange(addDays(currentFrom, 1), 'daily');
    } else if (salaryPeriod === 'weekly') {
      newRange = getCycleRange(addWeeks(currentFrom, 1), 'weekly');
    } else {
      newRange = getCycleRange(addMonths(currentFrom, 1), 'monthly');
    }
    setDate(newRange);
  };

  const handleCurrentCycle = () => {
    setDate(getCycleRange(new Date(), salaryPeriod));
  };

  const [stats, setStats] = useState<any>(null);
  const [attendanceReport, setAttendanceReport] = useState<any>(null);
  const [graceBalance, setGraceBalance] = useState<any>(null);
  const [salarySummary, setSalarySummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isDeductionDialogOpen, setIsDeductionDialogOpen] = useState(false);
  const [isWithdrawalDialogOpen, setIsWithdrawalDialogOpen] = useState(false);
  const [selectedDeduction, setSelectedDeduction] = useState<any>(null);

  const [isAdjustmentDialogOpen, setIsAdjustmentDialogOpen] = useState(false);
  const [selectedDateForAdjustment, setSelectedDateForAdjustment] = useState<string | undefined>(undefined);
  const [selectedAdjustment, setSelectedAdjustment] = useState<any>(null);

  const [isEditIncentiveOpen, setIsEditIncentiveOpen] = useState(false);
  const [selectedIncentive, setSelectedIncentive] = useState<any>(null);

  const handleOpenAdjustment = (date?: string) => {
    setSelectedDateForAdjustment(date);
    setSelectedAdjustment(null);
    setIsAdjustmentDialogOpen(true);
  }

  const handleEditDeduction = (d: any) => {
    setSelectedDeduction(d);
    setIsDeductionDialogOpen(true);
  };

  const handleDeleteDeduction = async (id: string) => {
    const confirmed = await confirm({ message: 'هل أنت متأكد من حذف هذا الخصم؟', title: 'حذف خصم', confirmText: 'حذف', variant: 'danger' });
    if (confirmed) {
      await deductionApi.delete(id);
      loadData();
      toast.success('تم حذف الخصم');
    }
  };

  const handleEditIncentive = (inc: any) => {
    setSelectedIncentive(inc);
    setIsEditIncentiveOpen(true);
  };

  const handleDeleteIncentive = async (id: string) => {
    const confirmed = await confirm({ message: 'هل أنت متأكد من حذف هذا الحافز؟', title: 'حذف حافز', confirmText: 'حذف', variant: 'danger' });
    if (confirmed) {
      await incentiveApi.delete(id);
      loadData();
      toast.success('تم حذف الحافز');
    }
  };

  const handleUpdateIncentive = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    try {
      await incentiveApi.update(selectedIncentive.id, {
        amount: Number(formData.get('amount')),
        description: formData.get('description') as string,
        type: formData.get('type') as any
      });
      setIsEditIncentiveOpen(false);
      loadData();
      toast.success('تم تحديث الحافز');
    } catch (err) {
      toast.error('فشل في تحديث الحافز');
    }
  };

  // Service Execution Editing State
  const [editingExecution, setEditingExecution] = useState<any | null>(null);
  const [isEditingExecutionOpen, setIsEditingExecutionOpen] = useState(false);
  const [executionFormError, setExecutionFormError] = useState('');

  // Handlers for Service Executions
  const handleEditExecution = (execution: any) => {
    setEditingExecution({
      ...execution,
      // Ensure we bind to correct fields (some might be serviceName/itemName depending on source)
      serviceName: execution.serviceName || execution.itemName,
      servicePrice: execution.servicePrice || execution.itemPrice,
    });
    setIsEditingExecutionOpen(true);
    setExecutionFormError('');
  };

  const handleSaveExecution = async () => {
    if (!editingExecution) return;

    try {
      const result = await commissionApi.updateLog(editingExecution.id, {
        itemName: editingExecution.serviceName,
        itemPrice: parseFloat(editingExecution.servicePrice),
        commissionAmount: parseFloat(editingExecution.commissionAmount)
      });

      if (result) {
        toast.success('تم تحديث الخدمة بنجاح');
        setIsEditingExecutionOpen(false);
        loadData(); // Reload all data to reflect changes
      }
    } catch (error) {
      console.error('Failed to update execution:', error);
      setExecutionFormError('فشل التحديث: ' + (error as Error).message);
      toast.error('فشل تحديث الخدمة');
    }
  };

  const handleDeleteExecution = async (id: string) => {
    const confirmed = await confirm({ message: 'هل أنت متأكد من حذف هذا السجل؟ لا يمكن التراجع عن هذا الإجراء.', title: 'حذف سجل', confirmText: 'حذف نهائي', variant: 'danger' });
    if (confirmed) {
      try {
        await commissionApi.deleteLog(id);
        toast.success('تم حذف السجل بنجاح');
        loadData();
      } catch (error) {
        console.error('Failed to delete execution:', error);
        toast.error('فشل حذف السجل');
      }
    }
  };

  const currentMonth = `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}`;

  useEffect(() => {
    if (id && date?.from) {
      loadData();
    }
  }, [id, date]);

  const loadData = async () => {
    try {
      setLoading(true);

      // Load performance stats
      const result: any = await employeeApi.getPerformance({
        employeeId: id!,
        startDate: date?.from?.toISOString(),
        endDate: date?.to ? date.to.toISOString() : (date?.from ? endOfDay(date.from).toISOString() : undefined),
      });
      console.log(result);

      // Adapt data if it comes as Invoices (Raw Backend Data)
      let processedStats = result;

      // Check if result is an array (list of invoices) or a single invoice object
      const isInvoiceData = (data: any) => {
        if (Array.isArray(data)) return true;
        return data && (data.invoiceNumber || data.items);
      };

      if (isInvoiceData(result)) {
        const invoices = Array.isArray(result) ? result : [result];
        let totalServices = 0;
        let totalSales = 0;
        let totalCommission = 0;
        const executions: any[] = [];

        console.log(`Processing ${invoices.length} potential invoices for employee ${id}`);
        console.log('Employee object:', employee);

        invoices.forEach((inv: any) => {
          let items = inv.items;

          // Handle potential stringified JSON
          if (typeof items === 'string') {
            try {
              items = JSON.parse(items);
            } catch (e) {
              console.error('Failed to parse items for invoice', inv.id);
              items = [];
            }
          }

          if (items && Array.isArray(items)) {
            console.log(`Invoice ${inv.invoiceNumber} has ${items.length} items`);

            items.forEach((item: any, idx: number) => {
              // Robust ID matching
              const itemId = item.employeeId ? String(item.employeeId).trim() : null;
              const targetId = id ? String(id).trim() : null;

              console.log(`  Item ${idx}: ${item.name}`);
              console.log(`    Employee ID: ${itemId} vs Target: ${targetId}`);
              console.log(`    Employee Name: ${item.employeeName}`);

              // Fallback to name matching if ID is missing in item but exists on employee object
              const nameMatch = !itemId && item.employeeName && employee && item.employeeName === employee.name;
              const idMatch = itemId === targetId;

              if (idMatch || nameMatch) {
                console.log(`    ✓ MATCH! (${idMatch ? 'ID' : 'Name'})`);

                const qty = Number(item.quantity) || 1;
                const price = Number(item.price) || 0;
                const itemTotal = price * qty;

                // Handle commission - use 0 if explicitly set to 0, not undefined
                const commission = item.commissionAmount !== undefined && item.commissionAmount !== null
                  ? Number(item.commissionAmount)
                  : 0;

                console.log(`    Price: ${price} x ${qty} = ${itemTotal}`);
                console.log(`    Commission: ${commission}`);

                totalServices++;
                totalSales += itemTotal;
                totalCommission += commission;

                executions.push({
                  id: item.id || `${inv.id}-${Math.random()}`,
                  date: inv.createdAt,
                  serviceName: item.name,
                  servicePrice: itemTotal,
                  commissionAmount: commission,
                  invoiceNumber: inv.invoiceNumber,
                  type: item.type,
                  employeeName: item.employeeName // Keep for reference
                });
              } else {
                console.log(`    ✗ No match`);
              }
            });
          }
        });

        // Sort by date descending
        executions.sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime());

        // ──────────────────────────────────────────────────────
        // تعديل العمولة لنظام salary_plus_commission
        // العمولة تُحسب فقط على ما يزيد عن المرتب الأساسي
        // CommissionBase = max(0, TotalSales − BaseSalary)
        // AdjustedCommission = rawCommission × (CommissionBase / TotalSales)
        // ──────────────────────────────────────────────────────
        let adjustedTotalCommission = totalCommission;

        if (employee?.salaryType === 'salary_plus_commission' && employee?.fixedSalary) {
          // حساب المرتب الأساسي للفترة المختارة
          let baseSalary = Number(employee.fixedSalary) || 0;
          const empSalaryPeriod = employee.salaryPeriod || 'monthly';

          if (empSalaryPeriod === 'daily' && date?.from && date?.to) {
            const diffDays = Math.ceil(Math.abs(date.to.getTime() - date.from.getTime()) / (1000 * 60 * 60 * 24)) + 1;
            baseSalary = baseSalary * diffDays;
          } else if (empSalaryPeriod === 'weekly') {
            baseSalary = baseSalary * 4;
          }

          const commissionBase = Math.max(0, totalSales - baseSalary);

          if (commissionBase > 0) {
            // استخدام نسبة عمولة الموظف مباشرة على الفائض
            const commissionRate = Number(employee.defaultCommissionValue || employee.commissionValue || 0);
            const commissionType = employee.defaultCommissionType || employee.commissionType || 'percentage';

            if (commissionType === 'percentage') {
              adjustedTotalCommission = (commissionBase * commissionRate) / 100;
            } else {
              adjustedTotalCommission = commissionRate;
            }
            adjustedTotalCommission = Math.round((adjustedTotalCommission + Number.EPSILON) * 100) / 100;
          } else {
            adjustedTotalCommission = 0;
          }

          console.log(`[salary_plus_commission] BaseSalary: ${baseSalary}, TotalSales: ${totalSales}, CommissionBase: ${commissionBase}, Raw: ${totalCommission}, Adjusted: ${adjustedTotalCommission}`);
        }

        processedStats = {
          overview: {
            totalServices,
            totalSales,
            totalCommission: adjustedTotalCommission,
            rawTotalCommission: totalCommission, // الاحتفاظ بالقيمة الخام للمرجع
          },
          executions
        };

        console.log('Processed Stats:', processedStats);
      }

      setStats(processedStats);

      // Load attendance report
      try {
        const reportMonth = date?.from ? format(date.from, 'yyyy-MM') : currentMonth;
        const report = await attendanceReportApi.getEmployeeReport(id!, reportMonth);
        setAttendanceReport(report);
      } catch (e) {
        console.log('No attendance report available');
      }

      // Load grace balance
      try {
        const balance = await attendanceApi.getGraceBalance(id!, currentMonth);
        setGraceBalance(balance);
      } catch (e) {
        console.log('No grace balance available');
      }

      // Load salary summary
      try {
        const summary = await salaryReportApi.getEmployeeSummary(
          id!,
          salaryPeriod,
          date?.from ? format(date.from, 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'),
          date?.to ? format(date.to, 'yyyy-MM-dd') : (date?.from ? format(date.from, 'yyyy-MM-dd') : undefined)
        );
        console.log('Salary Summary:', summary);
        setSalarySummary(summary);
      } catch (e) {
        console.error('Failed to load salary summary', e);
      }

    } catch (error) {
      console.error(error);
      toast.error('فشل تحميل البيانات');
    } finally {
      setLoading(false);
    }
  };

  if (!employee) {
    return (
      <div className="p-8 text-center">
        <h2 className="text-xl font-bold">موظف غير موجود</h2>
        <Button onClick={() => navigate('/employees')} className="mt-4">عودة للقائمة</Button>
      </div>
    );
  }

  // Calculate deductions for full day absences on services
  const fullDayDeductions = attendanceReport?.deductions?.records?.filter(
    (d: any) => d.type === 'absent' || d.type === 'peak-absent'
  ) || [];

  const penaltiesAmount = attendanceReport?.deductions?.records?.filter((d: any) => d.type !== 'withdrawal')?.reduce((sum: number, d: any) => sum + d.amount, 0) || 0;
  const withdrawalsAmount = attendanceReport?.deductions?.records?.filter((d: any) => d.type === 'withdrawal')?.reduce((sum: number, d: any) => sum + d.amount, 0) || 0;

  return (
    <div className="p-6 space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {/* Header */}
      <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/employees')} className="rounded-full">
            <ArrowRight className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              {employee.name}
              <Dialog>
                <DialogTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-2">
                    <Clock className="w-4 h-4" />
                    {employee.shiftStart?.slice(0, 5) || '11:00'} - {employee.shiftEnd?.slice(0, 5) || '21:00'}
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>تعديل مواعيد العمل (شيفت الموظف)</DialogTitle>
                    <DialogDescription>حدد وقت بداية ونهاية الشيفت الخاص بهذا الموظف</DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>بداية الشيفت</Label>
                        <Input
                          type="time"
                          defaultValue={employee.shiftStart?.slice(0, 5) || '11:00'}
                          onChange={(e) => employeeApi.update(employee.id, { shiftStart: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>نهاية الشيفت</Label>
                        <Input
                          type="time"
                          defaultValue={employee.shiftEnd?.slice(0, 5) || '21:00'}
                          onChange={(e) => employeeApi.update(employee.id, { shiftEnd: e.target.value })}
                        />
                      </div>
                    </div>
                  </div>
                  <DialogFooter>
                    <Button onClick={() => window.location.reload()}>حفظ وتحديث</Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </h1>
            <p className="text-muted-foreground flex items-center gap-2">
              <span className={cn("w-2 h-2 rounded-full", employee.isActive ? "bg-green-500" : "bg-red-500")} />
              {employee.type === 'salary' ? 'موظف بمرتب ثابت' : 'موظف بالعمولة'}
            </p>
          </div>
        </div>

        {/* Date Filter & Cycle Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Navigation Controls */}
          <div className="flex items-center gap-1 bg-card border rounded-lg p-1 shadow-sm">
            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handlePrevCycle}>
              <ChevronRight className="h-4 w-4" /> {/* Right for Next in RTL usually, but here Arabic is right-to-left, so Prev is Right arrow */}
            </Button>

            <Button variant="ghost" size="sm" className="px-2 h-8 text-xs font-bold" onClick={handleCurrentCycle}>
              {salaryPeriod === 'daily' ? 'اليوم' : salaryPeriod === 'weekly' ? 'هذا الأسبوع' : 'هذا الشهر'}
            </Button>

            <Button variant="ghost" size="icon" className="h-8 w-8" onClick={handleNextCycle}>
              <ChevronLeft className="h-4 w-4" />
            </Button>
          </div>

          <div className="flex items-center gap-2 bg-card p-1 rounded-lg border shadow-sm">
            <Popover>
              <PopoverTrigger asChild>
                <Button id="date" variant={"ghost"} className={cn("min-w-[200px] justify-start text-left font-normal", !date && "text-muted-foreground")}>
                  <CalendarIcon className="ml-2 h-4 w-4" />
                  {date?.from ? (
                    date.to && !isSameDay(date.from, date.to) ? (
                      <>
                        {format(date.from, "dd MMM", { locale: ar })} - {format(date.to, "dd MMM", { locale: ar })}
                      </>
                    ) : (
                      format(date.from, "eeee, dd MMMM yyyy", { locale: ar })
                    )
                  ) : (
                    <span>اختر الفترة</span>
                  )}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="end">
                <CalendarComponent
                  initialFocus
                  mode="range"
                  defaultMonth={date?.from}
                  selected={date}
                  onSelect={setDate}
                  numberOfMonths={salaryPeriod === 'monthly' ? 2 : 1}
                />
              </PopoverContent>
            </Popover>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="performance" className="space-y-6">
        <TabsList className="grid w-full grid-cols-4 lg:w-[500px]">
          <TabsTrigger value="performance">
            <Scissors className="ml-2 h-4 w-4" />
            الأداء
          </TabsTrigger>
          <TabsTrigger value="attendance">
            <Clock className="ml-2 h-4 w-4" />
            الحضور
          </TabsTrigger>
          <TabsTrigger value="summary">
            <DollarSign className="ml-2 h-4 w-4" />
            الملخص المالي
          </TabsTrigger>
          <TabsTrigger value="commission-settings">
            <Settings className="ml-2 h-4 w-4" />
            إعدادات العمولة
          </TabsTrigger>
        </TabsList>

        {/* Performance Tab */}
        <TabsContent value="performance" className="space-y-6">
          {/* Overview Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="bg-gradient-to-br from-blue-500/10 to-blue-500/5 border-blue-200 shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-blue-700">إجمالي الخدمات</CardTitle>
                <Scissors className="h-4 w-4 text-blue-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-900">{stats?.overview.totalServices || 0}</div>
                <p className="text-xs text-blue-600/80 mt-1">خدمة منفذة في هذه الفترة</p>
              </CardContent>
            </Card>

            <Card className="bg-gradient-to-br from-green-500/10 to-green-500/5 border-green-200 shadow-sm">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-sm font-medium text-green-700">إجمالي المبيعات</CardTitle>
                <DollarSign className="h-4 w-4 text-green-600" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-900">
                  {stats?.overview.totalSales?.toLocaleString() || 0} ج.م
                </div>
                <p className="text-xs text-green-600/80 mt-1">قيمة الدخل الناتج للمحل</p>
              </CardContent>
            </Card>

            <Card className="relative overflow-hidden border-yellow-400/50 shadow-md bg-gradient-to-br from-yellow-500/20 via-yellow-100/50 to-background">
              <div className="absolute top-0 right-0 w-20 h-20 bg-yellow-500/10 rounded-full -mr-10 -mt-10 blur-xl" />
              <CardHeader className="flex flex-row items-center justify-between pb-2 relative z-10">
                <CardTitle className="text-sm font-bold text-yellow-800">مستحقات الموظف (العمولة)</CardTitle>
                <TrendingUp className="h-4 w-4 text-yellow-700" />
              </CardHeader>
              <CardContent className="relative z-10">
                <div className="text-3xl font-extrabold text-yellow-900">
                  {stats?.overview.totalCommission?.toLocaleString() || 0} ج.م
                </div>
                <p className="text-xs text-yellow-800/70 mt-1 font-medium">
                  {employee.commissionType === 'percentage' ? `نسبة: ${employee.commissionValue}%` : `ثابت: ${employee.commissionValue} ج.م`}
                </p>
                <div className="mt-2 flex items-center gap-1">
                  <Badge variant="outline" className="border-yellow-600/30 text-yellow-800 bg-yellow-50 text-[10px] h-5 px-1.5">
                    {employee.commissionPeriod === 'daily' ? 'يصرف يومياً' : 'يصرف شهرياً'}
                  </Badge>
                  {employee.salaryType === 'salary_plus_commission' && (
                    <Badge variant="outline" className="border-green-600/30 text-green-800 bg-green-50 text-[10px] h-5 px-1.5">
                      + مرتب ثابت
                    </Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Daily Breakdown Logic For Daily Salary Employees */}
          {salarySummary?.summary.dailyBreakdown && salarySummary.summary.dailyBreakdown.length > 0 && (
            <Card className="border shadow-md mt-6">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <CalendarDays className="w-5 h-5 text-muted-foreground" />
                  تفاصيل الحساب اليومي - يوم بيوم
                </CardTitle>
                <CardDescription>
                  تفاصيل دقيقة لكيفية احتساب المرتب والعمولة لكل يوم على حدة
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="relative overflow-x-auto rounded-md border">
                  <table className="w-full text-sm text-right">
                    <thead className="text-xs uppercase bg-muted/50 text-muted-foreground font-bold">
                      <tr>
                        <th className="px-4 py-3 rounded-r-lg">التاريخ</th>
                        <th className="px-4 py-3">الراتب اليومي</th>
                        <th className="px-4 py-3">إجمالي الشغل</th>
                        <th className="px-4 py-3">الفائض / العجز</th>
                        <th className="px-4 py-3">العمولة المستحقة</th>
                        <th className="px-4 py-3">ملاحظات</th>
                        <th className="px-4 py-3 rounded-l-lg text-center">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {salarySummary.summary.dailyBreakdown.map((day: any, idx: number) => {
                        const isAchieved = day.totalSales >= day.baseSalary;
                        const difference = day.totalSales - day.baseSalary;

                        return (
                          <tr key={idx} className="bg-card hover:bg-muted/50 transition-colors">
                            <td className="px-4 py-3 font-mono text-muted-foreground whitespace-nowrap">
                              {format(new Date(day.date), 'dd/MM/yyyy')}
                            </td>
                            <td className="px-4 py-3 font-medium">
                              {day.baseSalary} ج.م
                            </td>
                            <td className="px-4 py-3 font-bold">
                              {day.totalSales} ج.م
                            </td>
                            <td className="px-4 py-3">
                              <span className={cn(
                                "px-2 py-1 rounded text-xs font-bold",
                                difference > 0 ? "bg-green-100 text-green-700" :
                                  difference < 0 ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-600"
                              )}>
                                {difference > 0 ? '+' : ''}{difference} ج.م
                              </span>
                            </td>
                            <td className="px-4 py-3 font-bold text-green-600">
                              {day.totalCommission > 0 ? `+${day.totalCommission.toFixed(1)} ج.م` : '-'}
                            </td>
                            <td className="px-4 py-3 text-xs text-muted-foreground">
                              {day.note}
                            </td>
                            <td className="px-4 py-3 text-center">
                              <Button variant="ghost" size="sm" className="h-8 w-8 p-0" title="تعديل معاملات اليوم">
                                <Pencil className="h-4 w-4 text-muted-foreground hover:text-primary" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot className="bg-muted/50 font-bold border-t">
                      <tr>
                        <td className="px-4 py-3">الإجمالي</td>
                        <td className="px-4 py-3">{salarySummary.summary.baseSalary} ج.م</td>
                        <td className="px-4 py-3">{salarySummary.summary.totalWork} ج.م</td>
                        <td className="px-4 py-3">-</td>
                        <td className="px-4 py-3 text-green-700">
                          {salarySummary.summary.totalCommission.toFixed(1)} ج.م
                        </td>
                        <td colSpan={2}></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
          {/* Services Table */}
          <Card className="border shadow-md">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Scissors className="w-4 h-4 text-muted-foreground" />
                سجل الخدمات التفصيلي
              </CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="py-8 text-center text-muted-foreground">جاري التحميل...</div>
              ) : stats?.executions.length === 0 ? (
                <div className="py-12 text-center flex flex-col items-center text-muted-foreground">
                  <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center mb-3">
                    <Scissors className="w-6 h-6 opacity-50" />
                  </div>
                  <p>لا توجد خدمات مسجلة في هذه الفترة</p>
                </div>
              ) : (
                <div className="relative overflow-x-auto">
                  <table className="w-full text-sm text-right">
                    <thead className="text-xs uppercase bg-muted/50 text-muted-foreground">
                      <tr>
                        <th className="px-6 py-3 rounded-r-lg">التاريخ</th>
                        <th className="px-6 py-3">الخدمة</th>
                        <th className="px-6 py-3">سعر الخدمة</th>
                        <th className="px-6 py-3">الحالة</th>
                        <th className="px-6 py-3">العمولة</th>
                        <th className="px-6 py-3 rounded-l-lg">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {stats?.executions?.map((ex: any) => {
                        // Check if this service was on a full-day deduction day
                        // NOTE: Commission is earned even if absent, so we just flag it for visibility but don't zero it out.
                        const isAbsentDay = fullDayDeductions.some(
                          (d: any) => d.date === toLocalDateString(ex.date)
                        );

                        return (
                          <tr key={ex.id} className={cn(
                            "bg-card hover:bg-muted/50 transition-colors",
                            isAbsentDay && "bg-orange-50/50"
                          )}>
                            <td className="px-6 py-4 font-mono text-muted-foreground">
                              {format(new Date(ex.date), 'dd/MM/yyyy hh:mm a')}
                            </td>
                            <td className="px-6 py-4 font-medium text-foreground">{ex.serviceName}</td>
                            <td className="px-6 py-4 text-muted-foreground">{ex.servicePrice} ج.م</td>
                            <td className="px-6 py-4">
                              {isAbsentDay ? (
                                <Badge variant="secondary" className="gap-1 bg-orange-100 text-orange-700 hover:bg-orange-200">
                                  <AlertTriangle className="w-3 h-3" />
                                  غياب (تم الحساب)
                                </Badge>
                              ) : (
                                <Badge variant="outline" className="gap-1 text-green-600 border-green-200">
                                  <CheckCircle className="w-3 h-3" />
                                  محتسبة
                                </Badge>
                              )}
                            </td>
                            <td className="px-6 py-4 font-bold text-green-600">
                              {ex.commissionAmount} ج.م
                            </td>
                            <td className="px-6 py-4 flex gap-2 justify-end">
                              <Button variant="ghost" size="sm" onClick={() => handleEditExecution(ex)}>
                                <Pencil className="w-4 h-4 text-blue-500" />
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => handleDeleteExecution(ex.id)}>
                                <Trash2 className="w-4 h-4 text-red-500" />
                              </Button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Attendance Tab */}
        <TabsContent value="attendance" className="space-y-6">
          {/* Grace Balance Card */}
          <Card className="border-blue-200 bg-gradient-to-br from-blue-50 to-white">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Timer className="h-5 w-5 text-blue-600" />
                رصيد السماح الشهري
              </CardTitle>
              <CardDescription>
                الدقائق المتبقية للتأخير بدون خصم هذا الشهر
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-2xl font-bold text-blue-700">
                  {graceBalance?.remainingMinutes || 120} دقيقة
                </span>
                <span className="text-muted-foreground">
                  من أصل {graceBalance?.totalMinutes || 120} دقيقة
                </span>
              </div>
              <Progress
                value={((graceBalance?.remainingMinutes || 120) / (graceBalance?.totalMinutes || 120)) * 100}
                className="h-3"
              />
              <div className="flex justify-between text-sm text-muted-foreground">
                <span>المستخدم: {graceBalance?.usedMinutes || 0} دقيقة</span>
                <span>المتبقي: {graceBalance?.remainingMinutes || 120} دقيقة</span>
              </div>
            </CardContent>
          </Card>

          {/* Attendance Summary */}
          {attendanceReport && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                      <CheckCircle className="h-5 w-5 text-green-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{attendanceReport.attendance?.summary?.presentDays || 0}</p>
                      <p className="text-sm text-muted-foreground">أيام حضور</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center">
                      <AlertTriangle className="h-5 w-5 text-orange-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{attendanceReport.attendance?.summary?.lateDays || 0}</p>
                      <p className="text-sm text-muted-foreground">أيام تأخير</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                      <XCircle className="h-5 w-5 text-red-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{attendanceReport.attendance?.summary?.absentDays || 0}</p>
                      <p className="text-sm text-muted-foreground">أيام غياب</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center">
                      <CalendarDays className="h-5 w-5 text-purple-600" />
                    </div>
                    <div>
                      <p className="text-2xl font-bold">{attendanceReport.attendance?.summary?.peakDaysWorked || 0}</p>
                      <p className="text-sm text-muted-foreground">أيام الذروة</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* Deductions List */}
          {attendanceReport && (
            <Card className="border-red-200">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="flex items-center gap-2 text-red-700">
                  <Minus className="h-5 w-5" />
                  الجزاءات والخصومات ({penaltiesAmount} ج.م)
                </CardTitle>
                <Button size="sm" variant="outline" className="border-red-200 hover:bg-red-50 text-red-700" onClick={() => { setSelectedDeduction(null); setIsDeductionDialogOpen(true); }}>
                  <Plus className="w-4 h-4 ml-2" /> إضافة
                </Button>
              </CardHeader>
              <CardContent>
                {attendanceReport.deductions?.records?.filter((d: any) => d.type !== 'withdrawal').length > 0 ? (
                  <div className="space-y-3">
                    {attendanceReport.deductions.records.filter((d: any) => d.type !== 'withdrawal').map((d: any, i: number) => (
                      <div key={i} className="flex items-center justify-between p-3 bg-red-50 rounded-lg group">
                        <div className="flex items-center gap-3">
                          <Badge variant={d.type === 'peak-absent' ? 'destructive' : 'secondary'}>
                            {d.type === 'late' && 'تأخير'}
                            {d.type === 'absent' && 'غياب'}
                            {d.type === 'peak-absent' && 'غياب يوم ذروة'}
                            {d.type === 'half-day' && 'نصف يوم'}
                            {d.type === 'other' && 'أخرى'}
                          </Badge>
                          <div>
                            <p className="font-medium">{d.reason}</p>
                            <p className="text-sm text-muted-foreground">{d.date}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-red-600">-{d.amount} ج.م</span>
                          <div className="flex gap-1">
                            <Button size="icon" variant="ghost" className="h-8 w-8 hover:bg-red-200" onClick={() => handleEditDeduction(d)}>
                              <Pencil className="w-4 h-4 text-blue-500" />
                            </Button>
                            <Button size="icon" variant="ghost" className="h-8 w-8 hover:bg-red-200" onClick={() => handleDeleteDeduction(d.id)}>
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-4 text-muted-foreground">لا توجد خصومات مسجلة</div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Withdrawals List */}
          {attendanceReport && (
            <Card className="border-orange-200 mt-4">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="flex items-center gap-2 text-orange-700">
                  <Minus className="h-5 w-5" />
                  السحوبات والسلف ({withdrawalsAmount} ج.م)
                </CardTitle>
                <Button size="sm" variant="outline" className="border-orange-200 hover:bg-orange-50 text-orange-700" onClick={() => { setIsWithdrawalDialogOpen(true); }}>
                  <Plus className="w-4 h-4 ml-2" /> تسجيل سحب
                </Button>
              </CardHeader>
              <CardContent>
                {attendanceReport.deductions?.records?.filter((d: any) => d.type === 'withdrawal').length > 0 ? (
                  <div className="space-y-3">
                    {attendanceReport.deductions.records.filter((d: any) => d.type === 'withdrawal').map((d: any, i: number) => (
                      <div key={i} className="flex items-center justify-between p-3 bg-orange-50 rounded-lg group">
                        <div className="flex items-center gap-3">
                          <Badge variant="secondary" className="bg-orange-100 text-orange-800">
                            سلفة / سحب
                          </Badge>
                          <div>
                            <p className="font-medium">{d.reason}</p>
                            <p className="text-sm text-muted-foreground">{d.date}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-orange-600">-{d.amount} ج.م</span>
                          <div className="flex gap-1">
                            <Button size="icon" variant="ghost" className="h-8 w-8 hover:bg-orange-200" onClick={() => handleDeleteDeduction(d.id)}>
                              <Trash2 className="w-4 h-4 text-red-500" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-4 text-muted-foreground">لا توجد سحوبات مسجلة</div>
                )}
              </CardContent>
            </Card>
          )}

          {/* Incentives List */}
          {attendanceReport?.incentives?.records?.length > 0 && (
            <Card className="border-green-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-green-700">
                  <Plus className="h-5 w-5" />
                  الحوافز ({attendanceReport.incentives.summary.totalAmount} ج.م)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {attendanceReport.incentives.records.map((inc: any, i: number) => (
                    <div key={i} className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                      <div className="flex items-center gap-3">
                        <Award className="h-5 w-5 text-yellow-500" />
                        <div>
                          <p className="font-medium">{inc.description || inc.type}</p>
                          <p className="text-sm text-muted-foreground">{inc.month}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-green-600">+{inc.amount} ج.م</span>
                        <div className="flex gap-1">
                          <Button size="icon" variant="ghost" className="h-8 w-8 hover:bg-green-200" onClick={() => handleEditIncentive(inc)}>
                            <Pencil className="w-4 h-4 text-blue-500" />
                          </Button>
                          <Button size="icon" variant="ghost" className="h-8 w-8 hover:bg-green-200" onClick={() => handleDeleteIncentive(inc.id)}>
                            <Trash2 className="w-4 h-4 text-red-500" />
                          </Button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Link to detailed attendance page */}
          <div className="text-center">
            <Button variant="outline" asChild>
              <Link to={`/attendance/employee/${id}`}>
                عرض تفاصيل الحضور الكاملة
                <ArrowRight className="mr-2 h-4 w-4 rotate-180" />
              </Link>
            </Button>
          </div>
        </TabsContent>

        {/* Financial Summary Tab */}
        <TabsContent value="summary" className="space-y-6">
          <div className="grid gap-6 md:grid-cols-2">

            {/* 1. Salary Status & Base Info */}
            <Card className={cn(
              "border-l-4",
              employee.salaryType === 'salary_only' ? "border-l-blue-500" :
                employee.salaryType === 'commission_only' ? "border-l-yellow-500" :
                  "border-l-purple-500"
            )}>
              <CardHeader>
                <CardTitle className="text-lg flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <DollarSign className="h-5 w-5" />
                    حالة الراتب
                  </div>
                  <Badge variant="outline">
                    {salarySummary?.periodType === 'daily' ? 'يومي' :
                      salarySummary?.periodType === 'weekly' ? 'أسبوعي' : 'شهري'}
                  </Badge>
                </CardTitle>
                <CardDescription>
                  {employee.salaryType === 'salary_only' && 'موظف بمرتب ثابت فقط'}
                  {employee.salaryType === 'commission_only' && 'موظف بالعمولة فقط'}
                  {employee.salaryType === 'salary_plus_commission' && 'مرتب ثابت + عمولة على الفائض'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">

                {/* FIXED SALARY DISPLAY */}
                {(employee.salaryType === 'salary_only' || employee.salaryType === 'salary_plus_commission') && (
                  <div className="flex justify-between items-center p-3 bg-muted/50 rounded-lg">
                    <span className="text-muted-foreground">المرتب الأساسي (الثابت)</span>
                    <span className="font-bold text-lg">
                      {salarySummary?.summary.baseSalary?.toLocaleString() ?? employee.fixedSalary?.toLocaleString() ?? 0} ج.م
                    </span>
                  </div>
                )}

                {/* COMMISSION TARGET PROGRESS (Only for Salary + Commission) */}
                {employee.salaryType === 'salary_plus_commission' && (
                  <div className="space-y-2 pt-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">تقدم المبيعات لتغطية المرتب</span>
                      <span className={cn(
                        "font-medium",
                        (salarySummary?.summary.totalWork || 0) >= (salarySummary?.summary.baseSalary ?? employee.fixedSalary ?? 0)
                          ? "text-green-600"
                          : "text-orange-600"
                      )}>
                        {(salarySummary?.summary.totalWork || 0).toLocaleString()} / {(salarySummary?.summary.baseSalary ?? employee.fixedSalary ?? 0).toLocaleString()} ج.م
                      </span>
                    </div>

                    <Progress
                      value={Math.min(100, ((salarySummary?.summary.totalWork || 0) / (salarySummary?.summary.baseSalary ?? employee.fixedSalary ?? 1)) * 100)}
                      className="h-2.5 bg-secondary/20"
                      indicatorClassName={cn(
                        (salarySummary?.summary.totalWork || 0) >= (salarySummary?.summary.baseSalary ?? employee.fixedSalary ?? 0) ? "bg-green-600" : "bg-orange-500"
                      )}
                    />

                    <div className="flex items-center gap-2 text-xs pt-1">
                      {(salarySummary?.summary.totalWork || 0) >= (salarySummary?.summary.baseSalary ?? employee.fixedSalary ?? 0) ? (
                        <>
                          <CheckCircle className="w-4 h-4 text-green-600" />
                          <span className="text-green-700 font-medium">تم تغطية المرتب - بدأ احتساب العمولة الإضافية!</span>
                        </>
                      ) : (
                        <>
                          <AlertTriangle className="w-4 h-4 text-orange-500" />
                          <span className="text-orange-600">باقي {((salarySummary?.summary.baseSalary ?? employee.fixedSalary ?? 0) - (salarySummary?.summary.totalWork || 0)).toLocaleString()} ج.م لبدء احتساب العمولة</span>
                        </>
                      )}
                    </div>
                  </div>
                )}

                {/* TOTAL SALES DISPLAY (For Commission Only) */}
                {employee.salaryType === 'commission_only' && (
                  <div className="flex justify-between items-center p-3 bg-yellow-50 rounded-lg border border-yellow-100">
                    <span className="text-yellow-800">إجمالي الشغل (المبيعات)</span>
                    <span className="font-bold text-lg text-yellow-900">
                      {(salarySummary?.summary.totalWork || 0).toLocaleString()} ج.م
                    </span>
                  </div>
                )}

              </CardContent>
            </Card>

            {/* 2. Earnings Breakdown */}
            <Card className="border-green-200">
              <CardHeader>
                <CardTitle className="text-green-700 flex items-center gap-2">
                  <Plus className="h-5 w-5" />
                  تفاصيل المستحقات
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">

                {/* Salary Part */}
                {(employee.salaryType === 'salary_only' || employee.salaryType === 'salary_plus_commission') && (
                  <div className="flex justify-between items-center text-sm">
                    <span>الراتب الأساسي</span>
                    <span className="font-semibold">
                      +{salarySummary?.summary.baseSalary?.toLocaleString() ?? employee.fixedSalary?.toLocaleString()} ج.م
                    </span>
                  </div>
                )}

                {/* Commission Part */}
                {(employee.salaryType !== 'salary_only') && (
                  <div className="flex justify-between items-center text-sm p-2 bg-green-50 rounded border border-green-100">
                    <span className="flex items-center gap-1">
                      العمولات المستحقة
                      {employee.salaryType === 'salary_plus_commission' && (
                        <span className="text-xs text-muted-foreground">(على الفائض)</span>
                      )}
                    </span>
                    <span className="font-bold text-green-700">
                      +{(salarySummary?.summary.totalCommission || 0).toLocaleString()} ج.م
                    </span>
                  </div>
                )}

                {/* Product Commission Separation (Optional Detail) */}
                {salarySummary?.summary.totalProductCommission > 0 && (
                  <div className="flex justify-between items-center text-xs text-muted-foreground px-2">
                    <span>منها عمولات منتجات</span>
                    <span>{salarySummary?.summary.totalProductCommission.toLocaleString()} ج.م</span>
                  </div>
                )}

                {/* Automatic Bonuses */}
                {(salarySummary?.summary.totalBonuses || 0) > 0 && (
                  <div className="flex justify-between items-center text-sm p-2 bg-purple-50 rounded border border-purple-100">
                    <span className="flex items-center gap-1 text-purple-800">
                      <Gift className="w-4 h-4 text-purple-600" />
                      حوافز تلقائية (أهداف)
                    </span>
                    <span className="font-bold text-purple-700">
                      +{salarySummary?.summary.totalBonuses.toLocaleString()} ج.م
                    </span>
                  </div>
                )}

                {/* Incentives */}
                {attendanceReport?.incentives?.summary?.totalAmount > 0 && (
                  <div className="flex justify-between items-center text-sm">
                    <span>المكافآت والحوافز</span>
                    <span className="font-semibold text-green-600">
                      +{attendanceReport.incentives.summary.totalAmount} ج.م
                    </span>
                  </div>
                )}

                <div className="my-2 border-t border-dashed" />

                <div className="flex justify-between items-center font-bold">
                  <span>إجمالي المستحق (قبل الخصم)</span>
                  <span>
                    {(
                      (employee.salaryType !== 'commission_only' ? Number(salarySummary?.summary?.baseSalary || employee.fixedSalary || 0) : 0) +
                      Number(salarySummary?.summary?.totalCommission || 0) +
                      Number(salarySummary?.summary?.totalBonuses || 0) +
                      Number(attendanceReport?.incentives?.summary?.totalAmount || 0)
                    ).toLocaleString()} ج.م
                  </span>
                </div>

              </CardContent>
            </Card>

            {/* 3. Deductions & Withdrawals*/}
            <div className="space-y-6">
              <Card className="border-red-200">
                <CardHeader>
                  <CardTitle className="text-red-700 flex items-center gap-2">
                    <Minus className="h-5 w-5" />
                    الجزاءات والخصومات
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {penaltiesAmount > 0 ? (
                    <div className="flex justify-between items-center p-3 bg-red-50 rounded-lg">
                      <span>إجمالي الجزاءات</span>
                      <span className="font-bold text-red-600">
                        -{penaltiesAmount} ج.م
                      </span>
                    </div>
                  ) : (
                    <div className="text-center py-4 text-muted-foreground">
                      لا توجد جزاءات هذا الشهر 🎉
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="border-orange-200">
                <CardHeader className="flex flex-row items-center justify-between">
                  <CardTitle className="text-orange-700 flex items-center gap-2">
                    <Minus className="h-5 w-5" />
                    السحوبات (السلف)
                  </CardTitle>
                  <Button size="sm" variant="outline" className="border-orange-200 hover:bg-orange-50 text-orange-700" onClick={() => { setIsWithdrawalDialogOpen(true); }}>
                    تسجيل سحب
                  </Button>
                </CardHeader>
                <CardContent className="space-y-4">
                  {withdrawalsAmount > 0 ? (
                    <div className="flex justify-between items-center p-3 bg-orange-50 rounded-lg">
                      <span>إجمالي السحوبات النقدية</span>
                      <span className="font-bold text-orange-600">
                        -{withdrawalsAmount} ج.م
                      </span>
                    </div>
                  ) : (
                    <div className="text-center py-4 text-muted-foreground">
                      لا توجد سحوبات نقدية
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* 4. Net Pay Big Card */}
            <Card className="bg-gradient-to-r from-primary/90 to-primary text-primary-foreground shadow-lg transform transition-all hover:scale-[1.01]">
              <CardContent className="pt-6">
                <div className="flex flex-col items-center justify-center text-center space-y-2">
                  <p className="text-lg font-medium text-primary-foreground/80">صافي المبلغ المستحق للدفع</p>
                  <div className="text-5xl font-bold tracking-tight">
                    {(
                      (employee.salaryType !== 'commission_only' ? Number(salarySummary?.summary?.baseSalary || employee.fixedSalary || 0) : 0) +
                      Number(salarySummary?.summary?.totalCommission || 0) +
                      Number(salarySummary?.summary?.totalBonuses || 0) +
                      Number(attendanceReport?.incentives?.summary?.totalAmount || 0) -
                      (Number(penaltiesAmount) + Number(withdrawalsAmount))
                    ).toLocaleString()} <span className="text-2xl font-normal">ج.م</span>
                  </div>
                  <p className="text-sm text-primary-foreground/70">
                    عن فترة: {salarySummary?.period === 'يومي' ? format(new Date(), 'dd MMM yyyy', { locale: ar }) :
                      salarySummary?.startDate && salarySummary?.endDate ?
                        `${format(new Date(salarySummary.startDate), 'dd MMM', { locale: ar })} - ${format(new Date(salarySummary.endDate), 'dd MMM', { locale: ar })}`
                        : 'الشهر الحالي'}
                  </p>
                </div>
              </CardContent>
            </Card>

          </div>

          {/* Daily Breakdown Logic For Daily Salary Employees */}
          {salarySummary?.summary.dailyBreakdown && salarySummary.summary.dailyBreakdown.length > 0 && (
            <Card className="border shadow-md mt-6 animate-in slide-in-from-bottom-4 duration-700">
              <CardHeader>
                <CardTitle className="text-lg flex items-center gap-2">
                  <CalendarDays className="w-5 h-5 text-muted-foreground" />
                  تفاصيل الحساب اليومي - يوم بيوم
                </CardTitle>
                <CardDescription>
                  تفاصيل دقيقة لكيفية احتساب المرتب والعمولة لكل يوم على حدة، مع إمكانية مراجعة العمليات.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="relative overflow-x-auto rounded-md border">
                  <table className="w-full text-sm text-right">
                    <thead className="text-xs uppercase bg-muted/50 text-muted-foreground font-bold">
                      <tr>
                        <th className="px-4 py-3 rounded-r-lg">التاريخ</th>
                        <th className="px-4 py-3">الراتب اليومي</th>
                        <th className="px-4 py-3">إجمالي الشغل</th>
                        <th className="px-4 py-3">الفائض / العجز</th>
                        <th className="px-4 py-3">العمولة المستحقة</th>
                        <th className="px-4 py-3">تسويات</th>
                        <th className="px-4 py-3">ملاحظات</th>
                        <th className="px-4 py-3 rounded-l-lg text-center">إجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {salarySummary.summary.dailyBreakdown.map((day: any, idx: number) => {
                        const difference = day.totalSales - day.baseSalary;
                        const adjustmentAmount = day.adjustments || 0;

                        return (
                          <tr key={idx} className={cn(
                            "bg-card hover:bg-muted/50 transition-colors",
                            difference < 0 && "bg-red-50/30"
                          )}>
                            <td className="px-4 py-3 font-mono text-muted-foreground whitespace-nowrap">
                              {format(new Date(day.date), 'dd/MM/yyyy')}
                            </td>
                            <td className="px-4 py-3 font-medium">
                              {day.baseSalary} ج.م
                            </td>
                            <td className="px-4 py-3 font-bold">
                              {day.totalSales} ج.م
                            </td>
                            <td className="px-4 py-3">
                              <span className={cn(
                                "px-2 py-1 rounded text-xs font-bold",
                                difference > 0 ? "bg-green-100 text-green-700" :
                                  difference < 0 ? "bg-red-100 text-red-700" : "bg-gray-100 text-gray-600"
                              )}>
                                {difference > 0 ? '+' : ''}{difference} ج.م
                              </span>
                            </td>
                            <td className="px-4 py-3 font-bold text-green-600">
                              {day.totalCommission > 0 ? `+${day.totalCommission.toFixed(1)}` : '-'}
                            </td>
                            <td className="px-4 py-3 font-bold">
                              {adjustmentAmount !== 0 ? (
                                <span className={adjustmentAmount > 0 ? "text-green-600 bg-green-50 px-2 py-0.5 rounded" : "text-red-600 bg-red-50 px-2 py-0.5 rounded"}>
                                  {adjustmentAmount > 0 ? '+' : ''}{adjustmentAmount}
                                </span>
                              ) : '-'}
                            </td>
                            <td className="px-4 py-3 text-xs text-muted-foreground max-w-[200px] truncate" title={day.note}>
                              {day.note}
                            </td>
                            <td className="px-4 py-3 text-center">
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0 hover:bg-slate-200 rounded-full">
                                    <Pencil className="h-4 w-4 text-slate-500" />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-48">
                                  <DropdownMenuItem onClick={() => handleOpenAdjustment(day.date)} className="cursor-pointer">
                                    <div className="flex items-center gap-2">
                                      <DollarSign className="w-4 h-4 text-green-600" />
                                      <span>تسوية / تعديل</span>
                                    </div>
                                  </DropdownMenuItem>
                                  <DropdownMenuItem onClick={() => toast.info('يمكنك مراجعة الفواتير من قسم التقارير')} className="cursor-pointer">
                                    <div className="flex items-center gap-2">
                                      <CalendarDays className="w-4 h-4 text-blue-600" />
                                      <span>مراجعة الفواتير</span>
                                    </div>
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot className="bg-muted/50 font-bold border-t text-xs uppercase">
                      <tr>
                        <td className="px-4 py-3">الإجمالي</td>
                        <td className="px-4 py-3">{salarySummary.summary.baseSalary} ج.م</td>
                        <td className="px-4 py-3">{salarySummary.summary.totalWork} ج.م</td>
                        <td className="px-4 py-3 text-muted-foreground font-normal normal-case">
                          (صافي الفرق: {((salarySummary.summary.totalWork || 0) - (salarySummary.summary.baseSalary || 0)).toLocaleString()})
                        </td>
                        <td className="px-4 py-3 text-green-700 text-base">
                          {salarySummary.summary.totalCommission.toFixed(1)} ج.م
                        </td>
                        <td colSpan={2}></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Commission Settings Tab */}
        <TabsContent value="commission-settings">
          <EmployeeCommissionTab
            employeeId={id!}
            onUpdate={() => {
              // Update global employee context (for badge, type, etc.)
              refreshEmployees();
              // Update local page data (stats, summary)
              loadData();
            }}
          />
        </TabsContent>
      </Tabs>

      <DeductionDialog
        open={isDeductionDialogOpen}
        onOpenChange={setIsDeductionDialogOpen}
        employeeId={id!}
        onSuccess={loadData}
        existingDeduction={selectedDeduction}
        employee={employee}
      />

      <WithdrawalDialog
        open={isWithdrawalDialogOpen}
        onOpenChange={setIsWithdrawalDialogOpen}
        employeeId={id!}
        onSuccess={loadData}
      />

      <ManualAdjustmentDialog
        open={isAdjustmentDialogOpen}
        onOpenChange={setIsAdjustmentDialogOpen}
        employeeId={id!}
        onSuccess={loadData}
        employee={employee}
        existingAdjustment={selectedAdjustment}
        initialDate={selectedDateForAdjustment}
      />

      {/* Edit Incentive Dialog */}
      <Dialog open={isEditIncentiveOpen} onOpenChange={setIsEditIncentiveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>تعديل الحافز / المكافأة</DialogTitle>
            <DialogDescription>تعديل قيمة أو وصف الحافز للموظف</DialogDescription>
          </DialogHeader>
          {selectedIncentive && (
            <form onSubmit={handleUpdateIncentive}>
              <div className="space-y-4 py-4" dir="rtl">
                <div className="space-y-2">
                  <Label>المبلغ (ج.م)</Label>
                  <div className="flex gap-2 items-center">
                    <Input
                      type="number"
                      name="amount"
                      required
                      min="1"
                      defaultValue={selectedIncentive.amount}
                      className="flex-1 text-lg font-bold"
                    />
                    <span className="text-sm font-bold text-muted-foreground whitespace-nowrap">ج.م</span>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>النوع</Label>
                  <select
                    name="type"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    defaultValue={selectedIncentive.type}
                  >
                    <option value="commitment">مكافأة الالتزام</option>
                    <option value="peak-days">حافز أيام الذروة</option>
                    <option value="overtime">إضافي</option>
                    <option value="holiday-overtime">إضافي إجازة</option>
                    <option value="other">أخرى</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>الوصف / السبب</Label>
                  <Input
                    name="description"
                    required
                    defaultValue={selectedIncentive.description || selectedIncentive.type}
                  />
                </div>
              </div>
              <DialogFooter className="flex-row-reverse gap-2">
                <Button type="submit">حفظ التعديلات</Button>
                <Button type="button" variant="outline" onClick={() => setIsEditIncentiveOpen(false)}>إلغاء</Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Service Execution Dialog */}
      <Dialog open={isEditingExecutionOpen} onOpenChange={setIsEditingExecutionOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>تعديل خدمة</DialogTitle>
            <DialogDescription>
              تعديل بيانات الخدمة والعمولة يدوياً
            </DialogDescription>
          </DialogHeader>

          {executionFormError && (
            <div className="bg-red-50 text-red-600 p-3 rounded-md mb-4 text-sm">
              {executionFormError}
            </div>
          )}

          <div className="space-y-4">
            <div className="grid gap-2">
              <Label htmlFor="serviceName">اسم الخدمة</Label>
              <Input
                id="serviceName"
                value={editingExecution?.serviceName || ''}
                onChange={(e) => setEditingExecution({ ...editingExecution, serviceName: e.target.value })}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="grid gap-2">
                <Label htmlFor="servicePrice">سعر الخدمة</Label>
                <Input
                  id="servicePrice"
                  type="number"
                  value={editingExecution?.servicePrice || 0}
                  onChange={(e) => setEditingExecution({ ...editingExecution, servicePrice: e.target.value })}
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="commissionAmount">قيمة العمولة</Label>
                <Input
                  id="commissionAmount"
                  type="number"
                  value={editingExecution?.commissionAmount || 0}
                  onChange={(e) => setEditingExecution({ ...editingExecution, commissionAmount: e.target.value })}
                />
              </div>
            </div>

            {(editingExecution?.servicePrice !== editingExecution?.originalPrice ||
              editingExecution?.commissionAmount !== editingExecution?.originalCommission) && (
                <div className="bg-yellow-50 text-yellow-700 p-3 rounded-md text-sm flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  تنبيه: أنت تقوم بتعديل البيانات يدوياً، قد يختلف هذا عن سجلات الفاتورة الأصلية.
                </div>
              )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditingExecutionOpen(false)}>إلغاء</Button>
            <Button onClick={handleSaveExecution}>حفظ التعديلات</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div >
  );
};

export default EmployeeDetailsPage;
