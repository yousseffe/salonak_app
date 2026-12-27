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
import { deductionApi } from "@/lib/ipc-api";
import { useToast } from "@/hooks/use-toast";
import { useAccounts } from "@/contexts/AccountsContext";

interface WithdrawalDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    employeeId: string;
    onSuccess: () => void;
}

export function WithdrawalDialog({
    open,
    onOpenChange,
    employeeId,
    onSuccess,
}: WithdrawalDialogProps) {
    const { toast } = useToast();
    const { accounts } = useAccounts();
    const activeAccounts = accounts.filter(a => a.isActive);
    const defaultAccountId = activeAccounts.length > 0 ? activeAccounts[0].id : '';

    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        date: toLocalDateString(),
        amount: "",
        reason: "سحب نقدية",
        accountId: defaultAccountId,
    });

    useEffect(() => {
        if (open) {
            setFormData({
                date: toLocalDateString(),
                amount: "",
                reason: "سحب نقدية",
                accountId: defaultAccountId,
            });
        }
    }, [open, defaultAccountId]);

    // Check if the selected account has enough balance
    const selectedAccount = useMemo(
        () => activeAccounts.find(a => a.id === formData.accountId),
        [activeAccounts, formData.accountId]
    );
    const enteredAmount = parseFloat(formData.amount) || 0;
    const hasInsufficientBalance = selectedAccount && enteredAmount > 0 && enteredAmount > (selectedAccount.balance ?? 0);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        if (hasInsufficientBalance) {
            toast({
                title: "رصيد غير كافي",
                description: `رصيد الحساب (${selectedAccount?.balance?.toFixed(2)} ج.م) أقل من المبلغ المطلوب (${enteredAmount.toFixed(2)} ج.م)`,
                variant: "destructive",
            });
            return;
        }

        setLoading(true);

        try {
            await deductionApi.createManual(
                employeeId,
                formData.date,
                parseFloat(formData.amount),
                formData.reason,
                "withdrawal",
                formData.accountId
            );
            toast({ title: "تم", description: "تم تسجيل السحب بنجاح" });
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
            <DialogContent className="sm:max-w-[400px]" dir="rtl">
                <DialogHeader>
                    <DialogTitle>تسجيل سحب نقدية (سلفة)</DialogTitle>
                    <DialogDescription>
                        هذا السحب سيتم خصمه من مستحقات الموظف، وسيتم خصم المبلغ من رصيد الحساب المختار تلقائياً.
                    </DialogDescription>
                </DialogHeader>
                <form onSubmit={handleSubmit} className="space-y-4 py-4">
                    <div className="space-y-2">
                        <Label>التاريخ</Label>
                        <Input
                            type="date"
                            value={formData.date}
                            onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                            required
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
                                min="1"
                                className={`text-lg font-bold flex-1 ${hasInsufficientBalance ? 'border-red-500 focus-visible:ring-red-500' : ''}`}
                            />
                            <span className="text-sm font-bold text-muted-foreground whitespace-nowrap">ج.م</span>
                        </div>
                        {hasInsufficientBalance && (
                            <p className="text-sm text-red-600 font-medium">
                                ⚠️ رصيد الحساب غير كافي! المتاح: {selectedAccount?.balance?.toFixed(2)} ج.م
                            </p>
                        )}
                    </div>
                    <div className="space-y-2">
                        <Label>البيان / ملاحظات</Label>
                        <Input
                            value={formData.reason}
                            onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                            required
                            placeholder="مثال: سلفة نقدية..."
                        />
                    </div>
                    <div className="space-y-2">
                        <Label>طريقة الدفع (الحساب)</Label>
                        <select
                            value={formData.accountId}
                            onChange={(e) => setFormData({ ...formData, accountId: e.target.value })}
                            className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm focus:ring-2 focus:ring-ring focus:border-transparent"
                            required
                        >
                            <option value="" disabled>اختر الحساب...</option>
                            {activeAccounts.map(acc => (
                                <option key={acc.id} value={acc.id}>
                                    {acc.name} — الرصيد: {(acc.balance ?? 0).toFixed(2)} ج.م
                                </option>
                            ))}
                        </select>
                    </div>
                    <DialogFooter className="flex-row-reverse gap-2">
                        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                            إلغاء
                        </Button>
                        <Button type="submit" disabled={loading || !!hasInsufficientBalance}>
                            {loading ? "جاري الحفظ..." : "حفظ السحب"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
