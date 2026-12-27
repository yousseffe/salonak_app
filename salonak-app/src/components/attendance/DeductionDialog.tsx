import { toLocalDateString } from '@/lib/localDate';
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { salaryReportApi, deductionApi } from "@/lib/ipc-api"; // Import at top (ensure this exists or add import)
import { EmployeeData } from "@/lib/ipc-api"; // Import types
import { useToast } from "@/hooks/use-toast"; // Add this

interface DeductionDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employeeId: string;
  onSuccess: () => void;
  existingDeduction?: any | null;
  employee?: EmployeeData | null; // Add employee prop
}

export function DeductionDialog({
  open,
  onOpenChange,
  employeeId,
  onSuccess,
  existingDeduction,
  employee
}: DeductionDialogProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [calculating, setCalculating] = useState(false);
  const [dayIncome, setDayIncome] = useState<{ sales: number, commission: number, total: number } | null>(null);

  const [formData, setFormData] = useState({
    date: toLocalDateString(),
    amount: "0",
    reason: "",
    type: "other",
  });

  const configuredFullDayDeduction = employee?.deductionFullDayValue || 0;
  const configuredHalfDayDeduction = employee?.deductionHalfDayValue || 0;

  useEffect(() => {
    if (open) {
      if (existingDeduction) {
        setFormData({
          date: existingDeduction.date,
          amount: existingDeduction.amount.toString(),
          reason: existingDeduction.reason,
          type: existingDeduction.type || "other",
        });
        // Try fetch income for that day too
        calculateDayIncome(existingDeduction.date);
      } else {
        const today = toLocalDateString();
        setFormData({
          date: today,
          amount: "",
          reason: "",
          type: "other",
        });
        calculateDayIncome(today);
      }
    }
  }, [open, existingDeduction]);

  const calculateDayIncome = async (dateStr: string) => {
    setCalculating(true);
    setDayIncome(null);
    try {
      // We use the salary report service to 'simulate' that single day
      // Pass report type 'daily' to force daily calculation logic if implemented
      const summary = await salaryReportApi.getEmployeeSummary(employeeId, 'daily', dateStr, dateStr);

      let sales = 0;
      let commission = 0;
      let total = 0;

      if (summary.summary.dailyBreakdown && summary.summary.dailyBreakdown.length > 0) {
        const dayData = summary.summary.dailyBreakdown[0];
        sales = dayData.totalSales;
        commission = dayData.totalCommission;
        total = commission + (dayData.baseSalary || configuredFullDayDeduction);
      } else {
        sales = summary.summary.totalWork || 0;
        commission = summary.summary.totalCommission || 0;
        total = commission + configuredFullDayDeduction;
      }

      setDayIncome({ sales, commission, total });

    } catch (e) {
      console.error("Failed to calculate day income", e);
    } finally {
      setCalculating(false);
    }
  };

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newDate = e.target.value;
    setFormData({ ...formData, date: newDate });
    calculateDayIncome(newDate);
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (existingDeduction) {
        await deductionApi.update(existingDeduction.id, {
          amount: parseFloat(formData.amount),
          reason: formData.reason,
          type: formData.type as any,
        });
        toast({ title: "تم", description: "تم تعديل الخصم بنجاح" });
      } else {
        await deductionApi.createManual(
          employeeId,
          formData.date,
          parseFloat(formData.amount),
          formData.reason,
          formData.type
        );
        toast({ title: "تم", description: "تم إضافة الخصم بنجاح" });
      }
      onSuccess();
      onOpenChange(false);
    } catch (error: any) {
      toast({
        title: "خطأ",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[500px]" dir="rtl">
        <DialogHeader>
          <DialogTitle>{existingDeduction ? "تعديل خصم" : "إضافة خصم / جزاء"}</DialogTitle>
          <DialogDescription>
            كل قيمة خصم تأتي من إعدادات الموظف أو من إدخال يدوي مباشر، بدون اشتقاق تلقائي من الراتب.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 py-4">
          {!existingDeduction && (
            <div className="space-y-2">
              <Label>التاريخ</Label>
              <div className="flex gap-2">
                <Input
                  type="date"
                  value={formData.date}
                  onChange={handleDateChange}
                  required
                  className="flex-1"
                />
              </div>
              {calculating && <p className="text-xs text-muted-foreground">جاري حساب دخل هذا اليوم...</p>}
              {!calculating && dayIncome && (
                <div className="text-xs bg-muted p-2 rounded flex gap-4 text-muted-foreground">
                  <span>مبيعات اليوم: <b>{dayIncome.sales}</b></span>
                  <span>العمولة: <b>{dayIncome.commission.toFixed(1)}</b></span>
                </div>
              )}
            </div>
          )}

          <div className="space-y-4 border p-3 rounded-lg bg-slate-50/50">
            <div className="space-y-2">
              <Label>قيمة الخصم</Label>
              <div className="flex gap-2 items-center">
                <Input
                  type="number"
                  value={formData.amount}
                  onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                  required
                  min="0"
                  className="text-lg font-bold flex-1"
                />
                <span className="text-sm font-bold text-muted-foreground whitespace-nowrap">ج.م</span>
              </div>
            </div>

            {/* Smart Calculation Buttons */}
            <div className="flex flex-wrap gap-2">
              {configuredFullDayDeduction > 0 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  className="text-xs h-7"
                  onClick={() => {
                    setFormData({ ...formData, amount: configuredFullDayDeduction.toString(), reason: formData.reason || "خصم يوم كامل" });
                  }}
                >
                  قيمة يوم كامل ({configuredFullDayDeduction})
                </Button>
              )}

              {configuredHalfDayDeduction > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="text-xs h-7"
                  onClick={() => {
                    setFormData({ ...formData, amount: configuredHalfDayDeduction.toString(), reason: formData.reason || "خصم نصف يوم" });
                  }}
                >
                  قيمة نصف يوم ({configuredHalfDayDeduction})
                </Button>
              )}

              {dayIncome && dayIncome.total > 0 && (
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="text-xs h-7"
                  onClick={() => {
                    setFormData({ ...formData, amount: dayIncome.total.toFixed(0), reason: formData.reason || "خصم اليوم بالكامل (شامل)" });
                  }}
                >
                  خصم اليوم بالكامل ({dayIncome.total.toFixed(0)})
                </Button>
              )}
            </div>
            {!configuredFullDayDeduction && !configuredHalfDayDeduction && (
              <p className="text-xs text-muted-foreground">
                لا توجد قيم خصم يوم أو نصف يوم مسجلة لهذا الموظف، أدخل المبلغ يدويًا.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <Label>السبب</Label>
            <Input
              value={formData.reason}
              onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
              required
              placeholder="مثال: غياب بدون إذن / تأخير..."
            />
          </div>

          <div className="space-y-2">
            <Label>النوع</Label>
            <Select
              value={formData.type}
              onValueChange={(val) => setFormData({ ...formData, type: val })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="late">تأخير</SelectItem>
                <SelectItem value="absent">غياب</SelectItem>
                <SelectItem value="peak-absent">غياب ذروة</SelectItem>
                <SelectItem value="half-day">نصف يوم</SelectItem>
                <SelectItem value="other">أخرى</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              إلغاء
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? "جاري الحفظ..." : "حفظ"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
