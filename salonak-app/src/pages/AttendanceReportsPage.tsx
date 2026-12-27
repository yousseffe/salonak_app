import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, FileText, Download, ChevronLeft, ChevronRight, RefreshCw, TrendingDown, Gift, Users, Flame, Award, DollarSign } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useToast } from '@/hooks/use-toast';
import { attendanceReportApi } from '@/lib/ipc-api';
import type { MonthlyCommitmentReport, PeakDaysReport } from '@/lib/ipc-api';

export default function AttendanceReportsPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [currentMonth, setCurrentMonth] = useState('');
  const [commitmentReport, setCommitmentReport] = useState<MonthlyCommitmentReport | null>(null);
  const [peakDaysReport, setPeakDaysReport] = useState<PeakDaysReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const now = new Date();
    setCurrentMonth(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
  }, []);

  useEffect(() => {
    if (currentMonth) loadReports();
  }, [currentMonth]);

  const loadReports = async () => {
    try {
      setLoading(true);
      const [commitment, peakDays] = await Promise.all([
        attendanceReportApi.getMonthlyCommitment(currentMonth),
        attendanceReportApi.getPeakDays(currentMonth),
      ]);
      setCommitmentReport(commitment);
      setPeakDaysReport(peakDays);
    } catch (error) {
      toast({ title: 'خطأ', description: 'فشل في تحميل التقارير', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const changeMonth = (delta: number) => {
    const [year, month] = currentMonth.split('-').map(Number);
    const newDate = new Date(year, month - 1 + delta, 1);
    setCurrentMonth(`${newDate.getFullYear()}-${String(newDate.getMonth() + 1).padStart(2, '0')}`);
  };

  if (loading) {
    return <div className="flex items-center justify-center h-full"><RefreshCw className="w-8 h-8 animate-spin" /></div>;
  }

  return (
    <div className="container mx-auto p-6 space-y-6" dir="rtl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => navigate('/attendance')}><ArrowRight className="w-4 h-4" /></Button>
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2"><FileText className="w-8 h-8" />تقارير الحضور</h1>
            <p className="text-muted-foreground">التقارير الشهرية للالتزام والخصومات والحوافز</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => changeMonth(-1)}><ChevronRight className="w-4 h-4" /></Button>
          <span className="px-4 py-2 bg-muted rounded-lg font-medium min-w-[150px] text-center">
            {new Date(currentMonth + '-01').toLocaleDateString('ar-EG', { year: 'numeric', month: 'long' })}
          </span>
          <Button variant="outline" size="icon" onClick={() => changeMonth(1)}><ChevronLeft className="w-4 h-4" /></Button>
        </div>
      </div>

      {commitmentReport && (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Users className="w-4 h-4" />الموظفين</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-bold">{commitmentReport.totals.totalEmployees}</div></CardContent></Card>
          <Card className="border-red-200 bg-red-50 dark:bg-red-950/20"><CardHeader className="pb-2"><CardTitle className="text-sm text-red-600 flex items-center gap-2"><TrendingDown className="w-4 h-4" />الخصومات</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-bold text-red-600">{commitmentReport.totals.totalDeductions.toFixed(0)} ج.م</div></CardContent></Card>
          <Card className="border-green-200 bg-green-50 dark:bg-green-950/20"><CardHeader className="pb-2"><CardTitle className="text-sm text-green-600 flex items-center gap-2"><Gift className="w-4 h-4" />الحوافز</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-bold text-green-600">{commitmentReport.totals.totalIncentives.toFixed(0)} ج.م</div></CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Award className="w-4 h-4" />مكافأة التزام</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-bold">{commitmentReport.totals.commitmentBonusCount}</div></CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Flame className="w-4 h-4" />حافز ذروة</CardTitle></CardHeader>
            <CardContent><div className="text-2xl font-bold">{commitmentReport.totals.peakDaysBonusCount}</div></CardContent></Card>
        </div>
      )}

      <Tabs defaultValue="commitment" className="space-y-4">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="commitment">تقرير الالتزام الشهري</TabsTrigger>
          <TabsTrigger value="peakdays">تقرير أيام الذروة</TabsTrigger>
        </TabsList>

        <TabsContent value="commitment">
          <Card>
            <CardHeader><CardTitle>تقرير الالتزام الشهري</CardTitle><CardDescription>ملخص الحضور والخصومات والحوافز لكل موظف</CardDescription></CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>الموظف</TableHead><TableHead>الحضور</TableHead><TableHead>التأخير</TableHead>
                    <TableHead>الخصومات</TableHead><TableHead>الحوافز</TableHead><TableHead>مكافأة التزام</TableHead>
                    <TableHead>حافز ذروة</TableHead><TableHead>الصافي</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {commitmentReport?.employees.map((emp) => (
                    <TableRow key={emp.employee.id} className="cursor-pointer hover:bg-muted/50" onClick={() => navigate(`/attendance/employee/${emp.employee.id}`)}>
                      <TableCell className="font-medium">{emp.employee.name}</TableCell>
                      <TableCell>{emp.attendance.presentDays + emp.attendance.lateDays} يوم</TableCell>
                      <TableCell>{emp.attendance.totalLateMinutes > 0 ? <span className="text-yellow-600">{emp.attendance.totalLateMinutes} د</span> : '-'}</TableCell>
                      <TableCell>{emp.deductions.totalAmount > 0 ? <span className="text-red-600">-{emp.deductions.totalAmount.toFixed(0)}</span> : '-'}</TableCell>
                      <TableCell>{emp.incentives.totalAmount > 0 ? <span className="text-green-600">+{emp.incentives.totalAmount.toFixed(0)}</span> : '-'}</TableCell>
                      <TableCell>{emp.commitmentEligibility.eligible ? <Badge className="bg-green-500">✓</Badge> : <Badge variant="secondary">✗</Badge>}</TableCell>
                      <TableCell>{emp.peakDaysEligibility.eligible ? <Badge className="bg-orange-500">✓</Badge> : <Badge variant="secondary">✗</Badge>}</TableCell>
                      <TableCell className={emp.netAmount >= 0 ? 'text-green-600 font-bold' : 'text-red-600 font-bold'}>{emp.netAmount >= 0 ? '+' : ''}{emp.netAmount.toFixed(0)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="peakdays">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Flame className="w-5 h-5 text-orange-500" />تقرير أيام الذروة</CardTitle>
              <CardDescription>{peakDaysReport?.totalPeakDays} أيام ذروة في الشهر | المؤهلون للحافز: {peakDaysReport?.eligibleCount}</CardDescription>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>الموظف</TableHead><TableHead>الحضور</TableHead><TableHead>في الموعد</TableHead>
                    <TableHead>متأخر</TableHead><TableHead>غائب</TableHead><TableHead>مؤهل للحافز</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {peakDaysReport?.byEmployee.map((emp) => (
                    <TableRow key={emp.employee.id}>
                      <TableCell className="font-medium">{emp.employee.name}</TableCell>
                      <TableCell>{emp.attended}/{peakDaysReport.totalPeakDays}</TableCell>
                      <TableCell className="text-green-600">{emp.onTime}</TableCell>
                      <TableCell className="text-yellow-600">{emp.late}</TableCell>
                      <TableCell className="text-red-600">{emp.absent}</TableCell>
                      <TableCell>{emp.eligible ? <Badge className="bg-orange-500"><Flame className="w-3 h-3 ml-1" />{peakDaysReport.bonusAmount} ج.م</Badge> : <Badge variant="secondary">غير مؤهل</Badge>}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
