import { useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { attendanceApi } from "@/lib/ipc-api";
import { useToast } from "@/hooks/use-toast";

interface MarkAbsentDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    employeeId: string;
    employeeName: string;
    onSuccess: () => void;
}

export function MarkAbsentDialog({
    open,
    onOpenChange,
    employeeId,
    employeeName,
    onSuccess,
}: MarkAbsentDialogProps) {
    const { toast } = useToast();
    const [loading, setLoading] = useState(false);
    const [reason, setReason] = useState("غياب بدون إذن");
    const [deductionAmount, setDeductionAmount] = useState("");

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);

        try {
            const today = new Date().toLocaleDateString('en-CA');

            const amount = deductionAmount ? parseFloat(deductionAmount) : undefined;

            await attendanceApi.markAbsent(employeeId, today, reason, amount);

            toast({
                title: "تم تسجيل الغياب",
                description: `تم تسجيل غياب ${employeeName} بنجاح` + (amount ? ` بخصم ${amount} ج.م` : "")
            });

            onSuccess();
            onOpenChange(false);
        } catch (error: any) {
            console.error(error);
            toast({
                title: "خطأ",
                description: error.message || "فشل في تسجيل الغياب",
                variant: "destructive",
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-[425px]" dir="rtl">
                <DialogHeader>
                    <DialogTitle>تسجيل غياب {employeeName}</DialogTitle>
                    <DialogDescription>
                        سيتم تسجيل الموظف كغائب لليوم الحالي.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 py-4">

                    <div className="space-y-2">
                        <Label>سبب الغياب</Label>
                        <Textarea
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            placeholder="اكتب سبب الغياب..."
                        />
                    </div>

                    <div className="space-y-2">
                        <Label>قيمة الخصم (اختياري)</Label>
                        <Input
                            type="number"
                            min="0"
                            step="any"
                            value={deductionAmount}
                            onChange={(e) => setDeductionAmount(e.target.value)}
                            placeholder="اتركه فارغاً للحساب التلقائي"
                        />
                        <p className="text-xs text-muted-foreground">
                            للموظفين بالعمولة، يفضل تحديد قيمة الخصم يدوياً. إذا ترك فارغاً سيتم استخدام الحساب التلقائي.
                        </p>
                    </div>

                    <DialogFooter className="mt-6">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            إلغاء
                        </Button>
                        <Button type="submit" variant="destructive" disabled={loading}>
                            {loading ? "جاري التسجيل..." : "تأكيد الغياب والخصم"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
