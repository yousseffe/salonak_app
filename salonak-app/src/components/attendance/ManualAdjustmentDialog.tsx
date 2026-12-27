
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
import { salaryAdjustmentApi, EmployeeData } from "@/lib/ipc-api";
import { useToast } from "@/hooks/use-toast";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

interface ManualAdjustmentDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    employeeId: string;
    onSuccess: () => void;
    existingAdjustment?: any | null;
    employee?: EmployeeData | null;
    initialDate?: string; // To lock date if needed
}

export function ManualAdjustmentDialog({
    open,
    onOpenChange,
    employeeId,
    onSuccess,
    existingAdjustment,
    employee,
    initialDate
}: ManualAdjustmentDialogProps) {
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);
    const [operationType, setOperationType] = useState<'add' | 'deduct'>('add');

    const [formData, setFormData] = useState({
        date: initialDate || toLocalDateString(),
        amount: "",
        reason: "",
        notes: "",
    });

    useEffect(() => {
        if (open) {
            if (existingAdjustment) {
                setOperationType(existingAdjustment.amount >= 0 ? 'add' : 'deduct');
                setFormData({
                    date: existingAdjustment.date,
                    amount: Math.abs(existingAdjustment.amount).toString(),
                    reason: existingAdjustment.reason,
                    notes: existingAdjustment.notes || "",
                });
            } else {
                setFormData({
                    date: initialDate || toLocalDateString(),
                    amount: "",
                    reason: "",
                    notes: "",
                });
                setOperationType('add');
            }
        }
    }, [open, existingAdjustment, initialDate]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            const amountValue = parseFloat(formData.amount);
            if (isNaN(amountValue) || amountValue <= 0) {
                throw new Error("المبلغ يجب أن يكون أكبر من صفر");
            }

            const finalAmount = operationType === 'add' ? amountValue : -amountValue;

            if (existingAdjustment) {
                await salaryAdjustmentApi.update(existingAdjustment.id, {
                    amount: finalAmount,
                    reason: formData.reason,
                    notes: formData.notes,
                    date: formData.date
                });
                toast({ title: "تم", description: "تم تعديل التسوية بنجاح" });
            } else {
                await salaryAdjustmentApi.create({
                    employeeId,
                    date: formData.date,
                    amount: finalAmount,
                    reason: formData.reason,
                    notes: formData.notes,
                    type: 'manual'
                });
                toast({ title: "تم", description: "تم إضافة التسوية بنجاح" });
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
            <DialogContent className="sm:max-w-[450px]" dir="rtl">
                <DialogHeader>
                    <DialogTitle>{existingAdjustment ? "تعديل تسوية يدوية" : "تسوية / تعديل رصيد"}</DialogTitle>
                    <DialogDescription>
                        إضافة مبلغ أو خصم مبلغ من حساب الموظف لهذا اليوم بشكل مباشر.
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="space-y-4 py-4">

                    {/* Operation Type Toggle */}
                    <div className="flex justify-center mb-4">
                        <ToggleGroup type="single" value={operationType} onValueChange={(v) => v && setOperationType(v as 'add' | 'deduct')}>
                            <ToggleGroupItem value="add" className="px-6 py-2 data-[state=on]:bg-green-100 data-[state=on]:text-green-800 border-green-200">
                                <span className="font-bold flex items-center gap-2">+ إضافة رصيد</span>
                            </ToggleGroupItem>
                            <ToggleGroupItem value="deduct" className="px-6 py-2 data-[state=on]:bg-red-100 data-[state=on]:text-red-800 border-red-200">
                                <span className="font-bold flex items-center gap-2">- خصم رصيد</span>
                            </ToggleGroupItem>
                        </ToggleGroup>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>التاريخ</Label>
                            <Input
                                type="date"
                                value={formData.date}
                                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                                required
                                disabled={!!initialDate} // Lock date if passed specifically
                            />
                        </div>

                        <div className="space-y-2">
                            <Label>المبلغ</Label>
                            <div className="flex gap-2 items-center">
                                <Input
                                    type="number"
                                    value={formData.amount}
                                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                                    required
                                    min="0"
                                    step="0.5"
                                    placeholder="0.00"
                                    className={`text-lg font-bold flex-1 ${operationType === 'deduct' ? 'text-red-600' : 'text-green-600'}`}
                                />
                                <span className="text-sm font-bold text-muted-foreground whitespace-nowrap">ج.م</span>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label>السبب (يظهر في التقرير)</Label>
                        <Input
                            value={formData.reason}
                            onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                            required
                            placeholder={operationType === 'add' ? "مثال: مكافأة استثنائية / بدل انتقال" : "مثال: سلفة مستردة / غرامة"}
                        />
                    </div>

                    <div className="space-y-2">
                        <Label>ملاحظات إضافية (اختياري)</Label>
                        <Input
                            value={formData.notes}
                            onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                            placeholder="تفاصيل إضافية للإدارة..."
                        />
                    </div>

                    <DialogFooter>
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            إلغاء
                        </Button>
                        <Button
                            type="submit"
                            disabled={loading}
                            className={operationType === 'add' ? "bg-green-600 hover:bg-green-700" : "bg-red-600 hover:bg-red-700"}
                        >
                            {loading ? "جاري الحفظ..." : (existingAdjustment ? "تعديل التسوية" : (operationType === 'add' ? "إضافة للرصيد" : "خصم من الرصيد"))}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
