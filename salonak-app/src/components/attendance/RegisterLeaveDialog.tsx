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
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { employeeHolidayApi, deductionApi, employeeApi } from "@/lib/ipc-api";
import type { EmployeeData } from "@/lib/ipc-api";
import { useToast } from "@/hooks/use-toast";
import { Loader2 } from "lucide-react";

interface RegisterLeaveDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    employeeId: string;
    employeeName: string;
    onSuccess: () => void;
}

export function RegisterLeaveDialog({
    open,
    onOpenChange,
    employeeId,
    employeeName,
    onSuccess,
}: RegisterLeaveDialogProps) {
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);
    const [type, setType] = useState("official");
    const [reason, setReason] = useState("");
    const [amount, setAmount] = useState<string>("");
    const [employee, setEmployee] = useState<EmployeeData | null>(null);

    // Fetch employee data to read the explicit deduction values entered for this employee
    useEffect(() => {
        if (open && employeeId) {
            employeeApi.getById(employeeId).then(setEmployee).catch(console.error);
        }
    }, [open, employeeId]);

    // Update amount from the employee's configured deduction values only
    useEffect(() => {
        if (!employee) return;

        if (type === "full_day_deduction") {
            setAmount(employee.deductionFullDayValue ? employee.deductionFullDayValue.toString() : "");
        } else if (type === "half_day_deduction") {
            setAmount(employee.deductionHalfDayValue ? employee.deductionHalfDayValue.toString() : "");
        } else if (type === "official") {
            setAmount("");
        }
    }, [type, employee]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            const today = new Date().toLocaleDateString('en-CA');
            let holidayType = "official";
            let defaultReason = "";

            // Determine Holiday Type & Default Reason
            switch (type) {
                case "official":
                    holidayType = "official"; // Shows as "إذن رسمي" or similar
                    defaultReason = "إذن بدون خصم";
                    break;
                case "permission_deduction":
                    holidayType = "unpaid"; // Shows as "خصم" or similar
                    defaultReason = "إذن مع خصم";
                    break;
                case "full_day_deduction":
                    holidayType = "unpaid"; // Valid enum value
                    defaultReason = "خصم يوم كامل";
                    break;
                case "half_day_deduction":
                    holidayType = "unpaid"; // Valid enum value
                    defaultReason = "خصم نصف يوم";
                    break;
            }

            const finalReason = reason || defaultReason;
            console.log({ sssS: { finalReason } });

            const payload = {
                type: holidayType,
                startDate: today,
                endDate: today,
                reason: finalReason,
                isApproved: true,
            };
            console.log('Adding holiday with payload:', payload);

            // 1. Register the Holiday/Leave to show in Attendance Page
            await employeeHolidayApi.addHoliday(employeeId, payload);

            // 2. Create Deduction if needed
            if (type !== "official") {
                const deductionAmount = Number(amount);
                if (deductionAmount > 0) {
                    let deductionType = "other";
                    if (type === "full_day_deduction") deductionType = "absent";
                    if (type === "half_day_deduction") deductionType = "half-day";

                    await deductionApi.createManual(
                        employeeId,
                        today,
                        deductionAmount,
                        finalReason,
                        deductionType
                    );
                }
            }

            toast({
                title: "تم التسجيل بنجاح",
                description: `تم تسجيل ${finalReason} للموظف ${employeeName}`,
            });

            onSuccess();
            onOpenChange(false);
            setReason("");
            setType("official");
            setAmount("");
        } catch (error: any) {
            console.error(error);
            toast({
                title: "خطأ",
                description: error.message || "فشل في تسجيل العملية",
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    const isDeduction = type !== "official";

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[425px]" dir="rtl">
                <DialogHeader>
                    <DialogTitle>تسجيل غياب / إذن {employeeName}</DialogTitle>
                    <DialogDescription>
                        اختر نوع الإذن أو الخصم لليوم الحالي.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 py-4">
                    <div className="space-y-2">
                        <Label>النوع</Label>
                        <Select value={type} onValueChange={setType}>
                            <SelectTrigger>
                                <SelectValue placeholder="اختر النوع" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="official">إذن بدون خصم</SelectItem>
                                <SelectItem value="permission_deduction">إذن مع خصم (تحديد المبلغ)</SelectItem>
                                <SelectItem value="full_day_deduction">خصم يوم كامل</SelectItem>
                                <SelectItem value="half_day_deduction">خصم نصف يوم</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    {isDeduction && (
                        <div className="space-y-2">
                            <Label>قيمة الخصم (ج.م)</Label>
                            <Input
                                type="number"
                                value={amount}
                                onChange={(e) => setAmount(e.target.value)}
                                placeholder="0"
                                required={isDeduction}
                            />
                            {type !== "permission_deduction" && amount && (
                                <p className="text-xs text-muted-foreground">
                                    * تم تعبئة القيمة من إعدادات الموظف المسجلة مسبقًا.
                                </p>
                            )}
                            {type !== "permission_deduction" && !amount && (
                                <p className="text-xs text-muted-foreground">
                                    * لا توجد قيمة خصم مسجلة لهذا الموظف، أدخل المبلغ يدويًا.
                                </p>
                            )}
                        </div>
                    )}

                    <div className="space-y-2">
                        <Label>ملاحظات / السبب</Label>
                        <Textarea
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder="اكتب تفاصيل إضافية..."
                        />
                    </div>

                    <DialogFooter className="mt-6">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            إلغاء
                        </Button>
                        <Button type="submit" disabled={loading}>
                            {loading && <Loader2 className="w-4 h-4 ml-2 animate-spin" />}
                            حفظ
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
