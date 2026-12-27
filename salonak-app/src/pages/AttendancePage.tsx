import { toLocalDateString } from '@/lib/localDate';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Clock,
  UserCheck,
  UserX,
  Flame,
  LogIn,
  LogOut,
  Timer,
  Gift,
  TrendingDown,
  RefreshCw,
  Calendar,
  Trash2,
  Plane,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { useToast } from '@/hooks/use-toast';
import { ManualAttendanceDialog } from '@/components/attendance/ManualAttendanceDialog';
import { MarkAbsentDialog } from '@/components/attendance/MarkAbsentDialog';
import { RegisterLeaveDialog } from '@/components/attendance/RegisterLeaveDialog';
import { attendanceApi, employeeApi, employeeHolidayApi } from '@/lib/ipc-api';
import type { EmployeeData, AttendanceData, GraceBalanceData } from '@/lib/ipc-api';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

interface EmployeeWithAttendance extends EmployeeData {
  attendance?: AttendanceData;
  graceBalance?: GraceBalanceData;
}

export default function AttendancePage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [isManualDialogOpen, setIsManualDialogOpen] = useState(false);
  const [markAbsentState, setMarkAbsentState] = useState<{ open: boolean; employeeId: string; employeeName: string }>({
    open: false,
    employeeId: '',
    employeeName: '',
  });
  const [registerLeaveState, setRegisterLeaveState] = useState<{ open: boolean; employeeId: string; employeeName: string }>({
    open: false,
    employeeId: '',
    employeeName: '',
  });
  const [deleteAlertState, setDeleteAlertState] = useState<{ open: boolean; type?: 'attendance' | 'holiday'; id: string; employeeName: string }>({
    open: false,
    id: '',
    employeeName: '',
  });

  // Consolidated Query for Page Data
  const { data: pageData, isLoading, refetch } = useQuery({
    queryKey: ['attendancePageData'],
    queryFn: async () => {
      console.log('[AttendancePage] Fetching data...');

      // 1. Fetch Employees
      const employeesData = await employeeApi.getAll();
      const activeEmployees = employeesData.filter(e => e.isActive);

      // 2. Fetch Status & Holidays in parallel
      const [statusData, holidaysMap] = await Promise.all([
        attendanceApi.getTodayStatus().catch(e => {
          console.warn('Attendance status error:', e);
          return { date: toLocalDateString(), isPeakDay: false, records: [] as AttendanceData[] };
        }),
        employeeHolidayApi.getTodayHolidays().catch(e => {
          console.warn('Holidays error:', e);
          return {};
        })
      ]);

      // 3. Merge Data & Fetch Grace Balances
      const employeesWithData = await Promise.all(
        activeEmployees.map(async (emp) => {
          let graceBalance = undefined;
          try {
            graceBalance = await attendanceApi.getGraceBalance(emp.id);
          } catch (e) {
            // Grace balance optional
          }

          const attendance = statusData.records.find(r => r.employeeId === emp.id);

          return {
            ...emp,
            attendance,
            graceBalance,
          } as EmployeeWithAttendance;
        })
      );

      return {
        employees: employeesWithData,
        todayStatus: statusData,
        todayHolidays: holidaysMap as { [key: string]: any }
      };
    }
  });

  const employees = pageData?.employees || [];
  const todayStatus = pageData?.todayStatus;
  const todayHolidays = pageData?.todayHolidays || {};

  // Check-In Mutation
  const checkInMutation = useMutation({
    mutationFn: async ({ id, name }: { id: string, name: string }) => {
      setActionLoading(id);
      return await attendanceApi.checkIn(id);
    },
    onSuccess: (result, variables) => {
      if (result.lateMinutes === 0) {
        toast({ title: `✓ تم تسجيل حضور ${variables.name}`, description: 'في الموعد - ممتاز!' });
      } else if (result.graceMinutesUsed > 0) {
        toast({
          title: `تم تسجيل حضور ${variables.name}`,
          description: `تأخير ${result.lateMinutes} دقيقة - تم استخدام ${result.graceMinutesUsed} دقيقة من رصيد السماح`,
        });
      } else if (result.deduction) {
        toast({
          title: `⚠️ تسجيل حضور ${variables.name}`,
          description: `تأخير ${result.lateMinutes} دقيقة - خصم ${result.deduction.amount.toFixed(0)} ج.م`,
          variant: 'destructive',
        });
      }
      queryClient.invalidateQueries({ queryKey: ['attendancePageData'] });
    },
    onError: (error: any) => {
      toast({ title: 'خطأ', description: error.message || 'فشل في تسجيل الحضور', variant: 'destructive' });
    },
    onSettled: () => setActionLoading(null)
  });

  // Check-Out Mutation
  const checkOutMutation = useMutation({
    mutationFn: async ({ id, name }: { id: string, name: string }) => {
      setActionLoading(id);
      return await attendanceApi.checkOut(id);
    },
    onSuccess: (result, variables) => {
      if (result.overtimeMinutes > 0) {
        const hours = Math.floor(result.overtimeMinutes / 60);
        const mins = result.overtimeMinutes % 60;
        toast({
          title: `✓ تم تسجيل انصراف ${variables.name}`,
          description: `${hours > 0 ? hours + ' ساعة ' : ''}${mins > 0 ? mins + ' دقيقة ' : ''}إضافي 🎉`,
        });
      } else {
        toast({ title: `✓ تم تسجيل انصراف ${variables.name}` });
      }
      queryClient.invalidateQueries({ queryKey: ['attendancePageData'] });
    },
    onError: (error: any) => {
      toast({ title: 'خطأ', description: error.message || 'فشل في تسجيل الانصراف', variant: 'destructive' });
    },
    onSettled: () => setActionLoading(null)
  });

  // Delete Mutation
  const deleteMutation = useMutation({
    mutationFn: async () => {
      if (!deleteAlertState.id) return;
      if (deleteAlertState.type === 'attendance') {
        await attendanceApi.delete(deleteAlertState.id);
      } else if (deleteAlertState.type === 'holiday') {
        await employeeHolidayApi.deleteHoliday(deleteAlertState.id);
      }
    },
    onSuccess: () => {
      toast({ title: 'تم الحذف', description: 'تم تحديث السجلات بنجاح' });
      setDeleteAlertState({ open: false, id: '', employeeName: '' });
      queryClient.invalidateQueries({ queryKey: ['attendancePageData'] });
    },
    onError: (error: any) => {
      toast({ title: 'خطأ', description: error.message || 'فشل في الحذف', variant: 'destructive' });
    }
  });

  const handleCheckIn = (id: string, name: string) => checkInMutation.mutate({ id, name });
  const handleCheckOut = (id: string, name: string) => checkOutMutation.mutate({ id, name });
  const handleDelete = () => deleteMutation.mutate();

  const formatTime = (date: Date | string | null) => {
    if (!date) return '--:--';
    return new Date(date).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
  };

  // presentCount: Employees currently in the salon (checked in but not yet checked out)
  const presentCount = employees.filter(e => e.attendance?.checkInTime && !e.attendance?.checkOutTime).length;
  // checkedOutCount: Employees who have finished their shift
  const checkedOutCount = employees.filter(e => e.attendance?.checkOutTime).length;
  // notPresentCount: Employees who haven't arrived AND are not on holiday AND not marked absent
  const notPresentCount = employees.filter(e =>
    !e.attendance?.checkInTime &&
    !todayHolidays[e.id] &&
    e.attendance?.status !== 'absent'
  ).length;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-center space-y-4">
          <RefreshCw className="w-8 h-8 animate-spin text-primary mx-auto" />
          <p className="text-muted-foreground">جاري تحميل بيانات الحضور...</p>
        </div>
      </div>
    );
  }

  return (
    <TooltipProvider delayDuration={200}>
      <div className="container mx-auto p-6 space-y-6" dir="rtl">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <Clock className="w-8 h-8" />
              الحضور والانصراف
            </h1>
            <p className="text-muted-foreground flex items-center gap-2 mt-1">
              <Calendar className="w-4 h-4" />
              {new Date().toLocaleDateString('ar-EG', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              {todayStatus?.isPeakDay && (
                <Badge variant="destructive" className="gap-1">
                  <Flame className="w-3 h-3" />
                  يوم ذروة
                </Badge>
              )}
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" onClick={() => refetch()}>
              <RefreshCw className="w-4 h-4 ml-2" />
              تحديث
            </Button>
            <Button variant="outline" onClick={() => navigate('/attendance/reports')}>
              <TrendingDown className="w-4 h-4 ml-2" />
              التقارير
            </Button>

            <Button variant="outline" onClick={() => navigate('/attendance/rules')}>
              إعدادات
            </Button>
            <Button onClick={() => setIsManualDialogOpen(true)}>
              تسجيل يدوي
            </Button>
          </div>
        </div>

        {/* Quick Summary */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/50 dark:to-blue-900/30 border-blue-200">
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-blue-600">{employees.length}</div>
              <div className="text-sm text-blue-600/80">إجمالي الموظفين</div>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-green-50 to-green-100 dark:from-green-950/50 dark:to-green-900/30 border-green-200">
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-green-600">{presentCount}</div>
              <div className="text-sm text-green-600/80">حاضرين الآن</div>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-950/50 dark:to-purple-900/30 border-purple-200">
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-purple-600">{checkedOutCount}</div>
              <div className="text-sm text-purple-600/80">انصرفوا</div>
            </CardContent>
          </Card>
          <Card className="bg-gradient-to-br from-orange-50 to-orange-100 dark:from-orange-950/50 dark:to-orange-900/30 border-orange-200">
            <CardContent className="p-4 text-center">
              <div className="text-3xl font-bold text-orange-600">{notPresentCount}</div>
              <div className="text-sm text-orange-600/80">لم يحضروا بعد</div>
            </CardContent>
          </Card>
        </div>

        <ManualAttendanceDialog
          open={isManualDialogOpen}
          onOpenChange={setIsManualDialogOpen}
          employees={employees}
          onSuccess={() => queryClient.invalidateQueries({ queryKey: ['attendancePageData'] })}
        />

        <MarkAbsentDialog
          open={markAbsentState.open}
          onOpenChange={(open) => setMarkAbsentState(prev => ({ ...prev, open }))}
          employeeId={markAbsentState.employeeId}
          employeeName={markAbsentState.employeeName}
          onSuccess={() => queryClient.invalidateQueries({ queryKey: ['attendancePageData'] })}
        />

        <RegisterLeaveDialog
          open={registerLeaveState.open}
          onOpenChange={(open) => setRegisterLeaveState(prev => ({ ...prev, open }))}
          employeeId={registerLeaveState.employeeId}
          employeeName={registerLeaveState.employeeName}
          onSuccess={() => queryClient.invalidateQueries({ queryKey: ['attendancePageData'] })}
        />

        <AlertDialog open={deleteAlertState.open} onOpenChange={(open) => !open && setDeleteAlertState(prev => ({ ...prev, open: false }))}>
          <AlertDialogContent dir="rtl">
            <AlertDialogHeader>
              <AlertDialogTitle>
                {deleteAlertState.type === 'attendance' ? 'حذف سجل الحضور؟' : 'إلغاء الإجازة؟'}
              </AlertDialogTitle>
              <AlertDialogDescription>
                {deleteAlertState.type === 'attendance'
                  ? `سيتم حذف سجل حضور الموظف ${deleteAlertState.employeeName} لهذا اليوم واسترجاع أي رصيد سماح.`
                  : `سيتم إلغاء إجازة الموظف ${deleteAlertState.employeeName} لهذا اليوم.`
                }
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>إلغاء</AlertDialogCancel>
              <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">
                حذف
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Employee Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {employees.map((employee) => {
            const hasCheckedIn = !!employee.attendance?.checkInTime;
            const hasCheckedOut = !!employee.attendance?.checkOutTime;
            const isLate = employee.attendance?.lateMinutes && employee.attendance.lateMinutes > 0;
            const graceRemaining = Math.max(0, employee.graceBalance?.remainingMinutes ?? 0);
            const graceTotal = employee.graceBalance?.totalMinutes || 120;
            const remainingPercent = (graceRemaining / graceTotal) * 100;

            const holidayInfo = todayHolidays[employee.id];
            const isHolidayWork = employee.attendance?.status === 'holiday_work';
            const isOffWithoutPay = holidayInfo && !hasCheckedIn; // It's a holiday and they are not here (Correct behavior)

            // Debug log
            console.log(`Employee: ${employee.name}, CheckIn: ${hasCheckedIn}, Grace: ${graceRemaining}/${graceTotal}`);

            return (
              <Card
                key={employee.id}
                className={`transition-all hover:shadow-lg ${hasCheckedOut ? 'border-purple-200 bg-purple-50/30 dark:bg-purple-950/10' :
                  hasCheckedIn ? 'border-green-200 bg-green-50/30 dark:bg-green-950/10' :
                    'border-gray-200'
                  }`}
              >
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-lg flex items-center gap-2">
                      {employee.name}
                      {hasCheckedOut && <CheckCircle2 className="w-4 h-4 text-purple-500" />}
                    </CardTitle>
                    {/* Status Badge */}
                    {hasCheckedOut ? (
                      <Badge variant="outline" className="bg-purple-100 text-purple-700 border-purple-300">انتهى</Badge>
                    ) : hasCheckedIn ? (
                      isHolidayWork ? (
                        <Badge className="bg-indigo-500 hover:bg-indigo-600 gap-1">
                          <Gift className="w-3 h-3" />
                          عمل في إجازة
                        </Badge>
                      ) : isLate ? (
                        <Badge className="bg-yellow-500">متأخر {employee.attendance?.lateMinutes} د</Badge>
                      ) : (
                        <Badge className="bg-green-500">حاضر</Badge>
                      )
                    ) : isOffWithoutPay ? (
                      <Badge variant="outline" className={`gap-1 ${holidayInfo.type === 'official' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                          holidayInfo.type === 'sick' ? 'bg-red-50 text-red-700 border-red-200' :
                            holidayInfo.type === 'vacation' ? 'bg-green-50 text-green-700 border-green-200' :
                              'bg-orange-50 text-orange-700 border-orange-200'
                        }`}>
                        <Plane className="w-3 h-3" />
                        {holidayInfo.reason || (
                          holidayInfo.type === 'official' ? 'إذن رسمي' :
                            holidayInfo.type === 'sick' ? 'إجازة مرضية' :
                              holidayInfo.type === 'vacation' ? 'إجازة سنوية' :
                                'إجازة'
                        )}
                      </Badge>
                    ) : (
                      <Badge variant="secondary">لم يحضر</Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {/* Time Display */}
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center p-2 bg-muted/50 rounded-lg">
                      <div className="text-xs text-muted-foreground mb-1">وقت الحضور</div>
                      <div className="text-lg font-bold">
                        {hasCheckedIn ? formatTime(employee.attendance!.checkInTime) : '--:--'}
                      </div>
                    </div>
                    <div className="text-center p-2 bg-muted/50 rounded-lg">
                      <div className="text-xs text-muted-foreground mb-1">وقت الانصراف</div>
                      <div className="text-lg font-bold">
                        {hasCheckedOut ? formatTime(employee.attendance!.checkOutTime) : '--:--'}
                      </div>
                    </div>
                  </div>

                  {/* Grace Balance */}
                  {employee.graceBalance && (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div className="space-y-1 cursor-help">
                          <div className="flex justify-between text-xs">
                            <span className="text-muted-foreground">رصيد السماح الشهري</span>
                            <span className={remainingPercent < 20 ? 'text-red-500 font-bold' : 'text-muted-foreground'}>
                              {graceRemaining} دقيقة متبقية
                            </span>
                          </div>
                          <Progress
                            value={remainingPercent}
                            className={`h-2 ${remainingPercent < 20 ? "bg-red-100 dark:bg-red-950" : "bg-gray-100 dark:bg-gray-800"}`}
                            indicatorClassName={remainingPercent < 20 ? "bg-red-500" : remainingPercent < 50 ? "bg-yellow-500" : "bg-green-500"}
                          />
                        </div>
                      </TooltipTrigger>
                      <TooltipContent>
                        <p>متبقي {graceRemaining} من {graceTotal} دقيقة</p>
                        {remainingPercent < 20 && <p className="text-red-400">⚠️ الرصيد على وشك النفاد!</p>}
                      </TooltipContent>
                    </Tooltip>
                  )}

                  {/* Extra Info */}
                  {employee.attendance && (
                    <div className="flex gap-2 flex-wrap">
                      {employee.attendance.overtimeMinutes > 0 && (
                        <Badge variant="outline" className="bg-green-100 text-green-700 gap-1">
                          <Gift className="w-3 h-3" />
                          إضافي {employee.attendance.overtimeMinutes} د
                        </Badge>
                      )}
                      {employee.attendance.graceMinutesUsed > 0 && (
                        <Badge variant="outline" className="gap-1">
                          <Timer className="w-3 h-3" />
                          سماح {employee.attendance.graceMinutesUsed} د
                        </Badge>
                      )}
                      {employee.attendance.isPeakDay && (
                        <Badge variant="outline" className="bg-orange-100 text-orange-700 gap-1">
                          <Flame className="w-3 h-3" />
                          ذروة
                        </Badge>
                      )}
                      {employee.attendance.status === 'holiday_work' && (
                        <div className="w-full mt-1 text-xs text-indigo-600 font-medium">
                          ✨ تم احتساب حافز يوم إضافي (2x)
                        </div>
                      )}
                    </div>
                  )}

                  {/* Action Buttons */}
                  <div className="flex gap-2">
                    {!hasCheckedIn ? (
                      <div className="grid grid-cols-2 gap-2 flex-1">
                        <Button
                          className="bg-green-600 hover:bg-green-700"
                          onClick={() => handleCheckIn(employee.id, employee.name)}
                          disabled={actionLoading === employee.id}
                        >
                          {actionLoading === employee.id ? (
                            <RefreshCw className="w-4 h-4 animate-spin ml-2" />
                          ) : (
                            <LogIn className="w-4 h-4 ml-2" />
                          )}
                          حضور
                        </Button>
                        <Button
                          variant="destructive"
                          onClick={() => setMarkAbsentState({ open: true, employeeId: employee.id, employeeName: employee.name })}
                        >
                          <UserX className="w-4 h-4 ml-2" />
                          غياب
                        </Button>
                        <Button
                          variant="outline"
                          className="col-span-2 border-blue-200 text-blue-700 hover:bg-blue-50"
                          onClick={() => setRegisterLeaveState({ open: true, employeeId: employee.id, employeeName: employee.name })}
                        >
                          <Plane className="w-4 h-4 ml-2" />
                          إجازة / إذن
                        </Button>
                      </div>
                    ) : !hasCheckedOut ? (
                      <div className="flex gap-2 flex-1">
                        <Button
                          className="flex-1 bg-purple-600 hover:bg-purple-700"
                          onClick={() => handleCheckOut(employee.id, employee.name)}
                          disabled={actionLoading === employee.id}
                        >
                          {actionLoading === employee.id ? (
                            <RefreshCw className="w-4 h-4 animate-spin ml-2" />
                          ) : (
                            <LogOut className="w-4 h-4 ml-2" />
                          )}
                          انصراف
                        </Button>
                      </div>
                    ) : (
                      <Button className="flex-1" variant="ghost" disabled>
                        <CheckCircle2 className="w-4 h-4 ml-2" />
                        انتهى اليوم
                      </Button>
                    )}

                    {/* Delete Actions: Attendance, Absence, or Holiday */}
                    {(hasCheckedIn || isOffWithoutPay || employee.attendance?.status === 'absent') && (
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Button
                            variant="outline"
                            size="icon"
                            className="text-red-500 hover:text-red-700 hover:bg-red-50"
                            onClick={() => {
                              // Case 1: Attendance record (Present or Absent marked via attendance)
                              if (employee.attendance) {
                                setDeleteAlertState({
                                  open: true,
                                  type: 'attendance',
                                  id: employee.attendance.id,
                                  employeeName: employee.name
                                });
                              }
                              // Case 2: Holiday/Leave record (from employeeHolidayApi)
                              else if (holidayInfo && holidayInfo.isHoliday && holidayInfo.id) {
                                setDeleteAlertState({
                                  open: true,
                                  type: 'holiday',
                                  id: holidayInfo.id || holidayInfo.employeeId, // Fallback if ID is missing in map structure
                                  employeeName: employee.name
                                });
                              }
                            }}
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </TooltipTrigger>
                        <TooltipContent>
                          {employee.attendance ? 'مسح السجل' : 'إلغاء الإجازة'}
                        </TooltipContent>
                      </Tooltip>
                    )}

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <Button
                          variant="outline"
                          size="icon"
                          onClick={() => navigate(`/attendance/employee/${employee.id}`)}
                        >
                          <Calendar className="w-4 h-4" />
                        </Button>
                      </TooltipTrigger>
                      <TooltipContent>عرض سجل الحضور الكامل</TooltipContent>
                    </Tooltip>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>

        {employees.length === 0 && (
          <Card className="p-12">
            <div className="text-center space-y-4">
              <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto" />
              <h3 className="text-xl font-semibold">لا يوجد موظفين</h3>
              <p className="text-muted-foreground">قم بإضافة موظفين أولاً من صفحة الموظفين</p>
              <Button onClick={() => navigate('/employees')}>
                إضافة موظفين
              </Button>
            </div>
          </Card>
        )}
      </div>
    </TooltipProvider >
  );
}
