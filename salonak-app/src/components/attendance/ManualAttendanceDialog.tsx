import { toLocalDateString } from '@/lib/localDate';
import { useState, useEffect, useMemo } from "react";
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
import { employeeHolidayApi, deductionApi, attendanceApi } from "@/lib/ipc-api";
import { useToast } from "@/hooks/use-toast";
import type { EmployeeData, AttendanceData } from "@/lib/ipc-api";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

interface ManualAttendanceDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  employees: EmployeeData[];
  onSuccess: () => void;
  existingAttendance?: AttendanceData | null;
}

export function ManualAttendanceDialog({
  open,
  onOpenChange,
  employees,
  onSuccess,
  existingAttendance,
}: ManualAttendanceDialogProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    employeeId: "",
    date: toLocalDateString(),
    checkInDateTime: "",
    checkOutDateTime: "",
  });

  const [recordType, setRecordType] = useState<"attendance" | "leave">("attendance");
  const [leaveType, setLeaveType] = useState("official");
  const [reason, setReason] = useState("");
  const [deductionAmount, setDeductionAmount] = useState("");

  const selectedEmployee = useMemo(() => {
    return employees.find((e) => e.id === formData.employeeId);
  }, [formData.employeeId, employees]);

  // Detect midnight-crossing shift (for info badge only)
  const isMidnightShift = useMemo(() => {
    if (!selectedEmployee) return false;
    const shiftStart = selectedEmployee.shiftStart || "";
    const shiftEnd = selectedEmployee.shiftEnd || "";
    if (!shiftStart || !shiftEnd) return false;
    const [startH] = shiftStart.split(":").map(Number);
    const [endH] = shiftEnd.split(":").map(Number);
    return endH < startH;
  }, [selectedEmployee]);

  // Auto-fill default datetime values when employee or date changes
  useEffect(() => {
    if (!selectedEmployee || !formData.date || existingAttendance) return;
    const shiftStart = selectedEmployee.shiftStart || "";
    const shiftEnd = selectedEmployee.shiftEnd || "";
    if (!shiftStart || !shiftEnd) return;

    // CheckIn = selected date + shift start time
    const checkInDefault = `${formData.date}T${shiftStart.substring(0, 5)}`;

    // CheckOut: if midnight shift → next day, otherwise → same day
    let checkOutDate = formData.date;
    const [startH] = shiftStart.split(":").map(Number);
    const [endH] = shiftEnd.split(":").map(Number);
    if (endH < startH) {
      const nextDay = new Date(formData.date + "T00:00:00");
      nextDay.setDate(nextDay.getDate() + 1);
      const pad = (n: number) => String(n).padStart(2, "0");
      checkOutDate = `${nextDay.getFullYear()}-${pad(nextDay.getMonth() + 1)}-${pad(nextDay.getDate())}`;
    }
    const checkOutDefault = `${checkOutDate}T${shiftEnd.substring(0, 5)}`;

    setFormData((prev) => ({
      ...prev,
      checkInDateTime: checkInDefault,
      checkOutDateTime: checkOutDefault,
    }));
  }, [selectedEmployee, formData.date, existingAttendance]);

  // Fill deduction amount from the employee's explicit deduction settings only
  useEffect(() => {
    const employee = employees.find((e) => e.id === formData.employeeId);
    if (!employee) return;

    if (leaveType === "full_day_deduction") {
      setDeductionAmount(employee.deductionFullDayValue ? employee.deductionFullDayValue.toString() : "");
    } else if (leaveType === "half_day_deduction") {
      setDeductionAmount(employee.deductionHalfDayValue ? employee.deductionHalfDayValue.toString() : "");
    } else if (leaveType === "official") {
      setDeductionAmount("");
    }
  }, [leaveType, formData.employeeId, employees]);

  // Reset or Fill form when dialog opens/changes
  useEffect(() => {
    if (open) {
      if (existingAttendance) {
        const toDatetimeLocal = (dt: string | Date | null | undefined) => {
          if (!dt) return "";
          const d = new Date(dt);
          const pad = (n: number) => String(n).padStart(2, "0");
          return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
        };

        setFormData({
          employeeId: existingAttendance.employeeId,
          date: existingAttendance.date,
          checkInDateTime: toDatetimeLocal(existingAttendance.checkInTime),
          checkOutDateTime: toDatetimeLocal(existingAttendance.checkOutTime),
        });
      } else {
        setFormData({
          employeeId: "",
          date: toLocalDateString(),
          checkInDateTime: "",
          checkOutDateTime: "",
        });
        setRecordType("attendance");
        setLeaveType("official");
        setReason("");
        setDeductionAmount("");
      }
    }
  }, [open, existingAttendance]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      // Always use full datetime from datetime-local inputs
      const checkInDate = formData.checkInDateTime ? new Date(formData.checkInDateTime) : null;
      const checkOutDate = formData.checkOutDateTime ? new Date(formData.checkOutDateTime) : null;

      // Validation: checkOut must be after checkIn
      if (checkInDate && checkOutDate && checkOutDate <= checkInDate) {
        throw new Error("وقت الانصراف يجب أن يكون بعد وقت الحضور");
      }

      if (existingAttendance) {
        await attendanceApi.updateAttendance(existingAttendance.id, {
          checkInTime: checkInDate?.toISOString() || null,
          checkOutTime: checkOutDate?.toISOString() || null,
        });
        toast({ title: "تم التحديث", description: "تم تحديث سجل الحضور وإعادة حساب القواعد بنجاح" });
      } else {
        if (!formData.employeeId) {
          throw new Error("يرجى اختيار الموظف");
        }

        if (recordType === "leave") {
          let holidayTypeStr = "official";
          let defaultReason = "";

          switch (leaveType) {
            case "official":
              holidayTypeStr = "official";
              defaultReason = "إذن بدون خصم / إجازة رسمية";
              break;
            case "permission_deduction":
              holidayTypeStr = "unpaid";
              defaultReason = "إذن مع خصم";
              break;
            case "full_day_deduction":
              holidayTypeStr = "unpaid";
              defaultReason = "خصم يوم كامل";
              break;
            case "half_day_deduction":
              holidayTypeStr = "unpaid";
              defaultReason = "خصم نصف يوم";
              break;
          }

          const finalReason = reason || defaultReason;
          await employeeHolidayApi.addHoliday(formData.employeeId, {
            type: holidayTypeStr,
            startDate: formData.date,
            endDate: formData.date,
            reason: finalReason,
            isApproved: true,
          });

          if (leaveType !== "official") {
            const deductionNum = Number(deductionAmount);
            if (deductionNum > 0) {
              let deductionTypeStr = "other";
              if (leaveType === "full_day_deduction") deductionTypeStr = "absent";
              if (leaveType === "half_day_deduction") deductionTypeStr = "half-day";

              await deductionApi.createManual(
                formData.employeeId,
                formData.date,
                deductionNum,
                finalReason,
                deductionTypeStr
              );
            }
          }
          toast({ title: "تم الحفظ", description: "تم تسجيل الإجازة بنجاح" });
        } else {
          await attendanceApi.createManualAttendance({
            employeeId: formData.employeeId,
            date: formData.date,
            checkInTime: checkInDate ? checkInDate.toISOString() : undefined,
            checkOutTime: checkOutDate ? checkOutDate.toISOString() : undefined,
          });
          toast({ title: "تم الحفظ", description: "تم تسجيل الحضور اليدوي بنجاح" });
        }
      }

      onSuccess();
      onOpenChange(false);
    } catch (error: any) {
      console.error(error);
      toast({
        title: "خطأ",
        description: error.message || "فشل في حفظ البيانات",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[480px]" dir="rtl">
        <DialogHeader>
          <DialogTitle>
            {existingAttendance ? "تعديل سجل الحضور" : "تسجيل حضور يدوي"}
          </DialogTitle>
          <DialogDescription>
            {existingAttendance
              ? "تعديل أوقات الحضور والانصراف. سيتم إعادة حساب الخصومات تلقائياً."
              : "ادخل بيانات الحضور والانصراف يدوياً لموظف."}
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4 py-4">

          {/* Employee Select */}
          <div className="space-y-2">
            <Label>الموظف</Label>
            {existingAttendance ? (
              <div className="p-2 border rounded bg-muted text-muted-foreground">
                {employees.find((e) => e.id === formData.employeeId)?.name || "موظف غير معروف"}
              </div>
            ) : (
              <Select
                value={formData.employeeId}
                onValueChange={(val) => setFormData({ ...formData, employeeId: val })}
                required
              >
                <SelectTrigger>
                  <SelectValue placeholder="اختر موظف..." />
                </SelectTrigger>
                <SelectContent>
                  {employees.map((emp) => (
                    <SelectItem key={emp.id} value={emp.id}>
                      {emp.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {/* Work Date */}
          <div className="space-y-2">
            <Label>تاريخ يوم العمل</Label>
            <Input
              type="date"
              value={formData.date}
              onChange={(e) => setFormData({ ...formData, date: e.target.value })}
              required
              disabled={!!existingAttendance}
            />
          </div>

          {/* Midnight shift info badge */}
          {isMidnightShift && (
            <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-3 text-sm text-amber-800 dark:text-amber-200 flex items-center gap-2">
              <span className="text-lg">🌙</span>
              <div>
                <strong>شيفت مسائي يعبر منتصف الليل</strong>
                <p className="text-xs mt-0.5 opacity-80">
                  تم تعبئة الانصراف تلقائياً في اليوم التالي
                </p>
              </div>
            </div>
          )}

          <Tabs value={recordType} onValueChange={(val) => setRecordType(val as "attendance" | "leave")} dir="rtl">
            {!existingAttendance && (
              <TabsList className="grid w-full grid-cols-2 mb-4">
                <TabsTrigger value="attendance">حضور وانصراف</TabsTrigger>
                <TabsTrigger value="leave">إجازة / غياب</TabsTrigger>
              </TabsList>
            )}

            <TabsContent value="attendance">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>وقت الحضور</Label>
                  <Input
                    type="datetime-local"
                    value={formData.checkInDateTime}
                    onChange={(e) => setFormData({ ...formData, checkInDateTime: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>وقت الانصراف</Label>
                  <Input
                    type="datetime-local"
                    value={formData.checkOutDateTime}
                    onChange={(e) => setFormData({ ...formData, checkOutDateTime: e.target.value })}
                  />
                </div>
              </div>
            </TabsContent>

            <TabsContent value="leave">
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>نوع الإجازة / الغياب</Label>
                  <Select value={leaveType} onValueChange={setLeaveType}>
                    <SelectTrigger>
                      <SelectValue placeholder="اختر النوع" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="official">إذن بدون خصم / عطلة رسمية</SelectItem>
                      <SelectItem value="permission_deduction">إذن مع خصم (تحديد المبلغ)</SelectItem>
                      <SelectItem value="full_day_deduction">غياب / خصم يوم كامل</SelectItem>
                      <SelectItem value="half_day_deduction">خصم نصف يوم</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {leaveType !== "official" && (
                  <div className="space-y-2">
                    <Label>قيمة الخصم (ج.م)</Label>
                    <Input
                      type="number"
                      value={deductionAmount}
                      onChange={(e) => setDeductionAmount(e.target.value)}
                      placeholder="0"
                      required={recordType === "leave" && leaveType !== "official"}
                    />
                    {leaveType !== "permission_deduction" && deductionAmount && (
                      <p className="text-xs text-muted-foreground">
                        * تم تعبئة القيمة من إعدادات الموظف المسجلة مسبقًا.
                      </p>
                    )}
                    {leaveType !== "permission_deduction" && !deductionAmount && (
                      <p className="text-xs text-muted-foreground">
                        * لا توجد قيمة خصم مسجلة لهذا الموظف، أدخل المبلغ يدويًا.
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-2">
                  <Label>ملاحظات / السبب (اختياري)</Label>
                  <Textarea
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="اكتب تفاصيل إضافية..."
                  />
                </div>
              </div>
            </TabsContent>
          </Tabs>

          <DialogFooter className="mt-6">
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
