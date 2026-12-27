import React, { useState, useEffect } from 'react';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { bonusApi, BonusRuleData } from '@/lib/ipc-api';
import { useEmployees } from '@/contexts/EmployeeContext';
import {
    Table, TableBody, TableCell, TableHead, TableHeader, TableRow
} from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from '@/components/ui/dialog';
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Plus, Trash2, Edit, Gift, Users, User, Info } from 'lucide-react';
import { toast } from 'sonner';

const BonusRulesPage = () => {
    const queryClient = useQueryClient();
    const { employees } = useEmployees();
    const confirm = useConfirm();
    const [isAddOpen, setIsAddOpen] = useState(false);
    const [editingRule, setEditingRule] = useState<BonusRuleData | null>(null);
    const [scope, setScope] = useState<'all' | 'specific'>('all');
    const [isActive, setIsActive] = useState(true);
    const [period, setPeriod] = useState<string>('daily');
    const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>('');

    // إضافة state للحقول النصية والرقمية
    const [name, setName] = useState('');
    const [targetAmount, setTargetAmount] = useState('');
    const [rewardAmount, setRewardAmount] = useState('');

    const { data: rules, isLoading } = useQuery({
        queryKey: ['bonus-rules'],
        queryFn: async () => {
            const data = await bonusApi.getRules();
            // تحويل Sequelize instances إلى plain objects
            if (Array.isArray(data)) {
                return data.map((item: any) => {
                    // إذا كانت البيانات في dataValues (Sequelize format)
                    if (item.dataValues) {
                        return item.dataValues;
                    }
                    // إذا كانت plain object بالفعل
                    return item;
                });
            }
            return data;
        }
    });

    // تحديث الحقول عند فتح نافذة التعديل
    useEffect(() => {
        if (isAddOpen && editingRule) {
            // تحميل بيانات القاعدة المراد تعديلها
            setName(editingRule.name || '');
            setTargetAmount(editingRule.targetAmount?.toString() || '');
            setRewardAmount(editingRule.rewardAmount?.toString() || '');
            setScope(editingRule.scope);
            setIsActive(editingRule.isActive);
            setPeriod(editingRule.period);
            setSelectedEmployeeId(editingRule.employeeIds?.[0]?.toString() || '');
        } else if (isAddOpen && !editingRule) {
            // إعادة تعيين الحقول عند فتح نافذة إضافة جديدة
            setName('');
            setTargetAmount('');
            setRewardAmount('');
            setScope('all');
            setIsActive(true);
            setPeriod('daily');
            setSelectedEmployeeId('');
        }
    }, [isAddOpen, editingRule]);

    const createMutation = useMutation({
        mutationFn: (data: Partial<BonusRuleData>) => bonusApi.createRule(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['bonus-rules'] });
            queryClient.invalidateQueries({ queryKey: ['employee-performance'] });
            setIsAddOpen(false);
            setEditingRule(null);
            toast.success('تم إضافة قاعدة الحافز بنجاح');
        },
        onError: (err) => toast.error('حدث خطأ: ' + err.message)
    });

    const updateMutation = useMutation({
        mutationFn: (vars: { id: number; data: Partial<BonusRuleData> }) => bonusApi.updateRule(vars.id, vars.data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['bonus-rules'] });
            queryClient.invalidateQueries({ queryKey: ['employee-performance'] });
            setIsAddOpen(false);
            setEditingRule(null);
            toast.success('تم تحديث القاعدة بنجاح');
        },
        onError: (err) => toast.error('حدث خطأ: ' + err.message)
    });

    const deleteMutation = useMutation({
        mutationFn: (id: number) => bonusApi.deleteRule(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['bonus-rules'] });
            queryClient.invalidateQueries({ queryKey: ['employee-performance'] });
            toast.success('تم حذف القاعدة');
        },
        onError: (err) => toast.error('حدث خطأ: ' + err.message)
    });

    const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
        e.preventDefault();

        // Manual scope handling from state
        const currentScope = scope as 'all' | 'specific';
        let employeeIds: any[] = [];

        if (currentScope === 'specific') {
            if (selectedEmployeeId && selectedEmployeeId !== 'null') {
                // Employee primary keys are UUIDs. Converting them with
                // parseInt truncated values such as "3b15…" to 3, leaving the
                // rule permanently disconnected from its employee.
                employeeIds = [selectedEmployeeId];
            } else {
                toast.error('يرجى اختيار الموظف');
                return;
            }
        }

        const data: Partial<BonusRuleData> = {
            name: name,
            targetAmount: parseFloat(targetAmount) || 0,
            rewardAmount: parseFloat(rewardAmount) || 0,
            period: period as any,
            scope: currentScope,
            employeeIds,
            isActive: isActive,
            type: 'sales_target'
        };

        if (editingRule) {
            updateMutation.mutate({ id: editingRule.id, data });
        } else {
            createMutation.mutate(data);
        }
    };

    const openAdd = () => {
        setEditingRule(null); // إعادة تعيين القاعدة المحررة
        setIsAddOpen(true);
    };

    const openEdit = (rule: BonusRuleData) => {
        setEditingRule(rule); // تعيين القاعدة المراد تعديلها
        setIsAddOpen(true);
    };

    return (
        <div className="p-6 space-y-6 animate-in fade-in duration-500" dir="rtl">

            <div className="flex justify-between items-center bg-card p-6 rounded-lg border shadow-sm">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight text-primary">إدارة الحوافز التلقائية</h1>
                    <p className="text-muted-foreground mt-2 flex items-center gap-2">
                        <Gift className="w-4 h-4" />
                        نظام منح المكافآت التلقائية للموظفين عند تحقيق أهداف المبيعات المحددة (يومياً، أسبوعياً، أو شهرياً).
                    </p>
                </div>
                <Button onClick={openAdd} className="gap-2 shadow-lg hover:translate-y-[-2px] transition-all">
                    <Plus className="w-4 h-4" /> إضافة قاعدة جديدة
                </Button>
            </div>

            <div className="rounded-lg border bg-card text-card-foreground shadow-sm overflow-hidden">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-muted/50">
                            <TableHead className="text-right font-bold">اسم الحافز</TableHead>
                            <TableHead className="text-right font-bold">الشرط (الهدف)</TableHead>
                            <TableHead className="text-right font-bold">المكافأة</TableHead>
                            <TableHead className="text-right font-bold">الفترة</TableHead>
                            <TableHead className="text-right font-bold">النطاق</TableHead>
                            <TableHead className="text-right font-bold">الحالة</TableHead>
                            <TableHead className="text-right font-bold">إجراءات</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {!isLoading && rules && Array.isArray(rules) && rules.length > 0 ? (
                            rules.map((rule: BonusRuleData) => (
                                <TableRow key={rule.id} className="hover:bg-muted/50 transition-colors">
                                    <TableCell className="font-medium">
                                        <div className="flex items-center gap-2">
                                            <div className="p-2 rounded-full bg-purple-100 dark:bg-purple-900/20 text-purple-600">
                                                <Gift className="w-4 h-4" />
                                            </div>
                                            {rule.name}
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-2">
                                            <span className="text-muted-foreground">مبيعات &ge;</span>
                                            <span className="font-bold">{(rule.targetAmount || 0).toLocaleString()}</span>
                                            <span className="text-xs text-muted-foreground">ج.م</span>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant="outline" className="bg-green-50 dark:bg-green-900/20 text-green-600 hover:bg-green-100 border-green-200">
                                            +{(rule.rewardAmount || 0).toLocaleString()} ج.م
                                        </Badge>
                                    </TableCell>
                                    <TableCell>
                                        <Badge variant="secondary" className="font-normal">
                                            {rule.period === 'daily' ? 'يومي (كل يوم)' : rule.period === 'weekly' ? 'أسبوعي (مجموع)' : 'شهري (مجموع)'}
                                        </Badge>
                                    </TableCell>
                                    <TableCell>
                                        {rule.scope === 'all' ? (
                                            <Badge variant="outline" className="gap-1 bg-blue-50 dark:bg-blue-900/10 text-blue-600 border-blue-200">
                                                <Users className="w-3 h-3" /> الكل
                                            </Badge>
                                        ) : (
                                            <Badge variant="outline" className="gap-1 bg-amber-50 dark:bg-amber-900/10 text-amber-600 border-amber-200">
                                                <User className="w-3 h-3" /> {
                                                    (rule.employeeIds && rule.employeeIds.length > 0)
                                                        ? (employees.find(e => e.id == rule.employeeIds[0] || (e as any)._id == rule.employeeIds[0])?.name || 'موظف محدد')
                                                        : 'محدد'
                                                }</Badge>
                                        )}
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-2">
                                            <div className={`w-2 h-2 rounded-full ${rule.isActive ? 'bg-green-500' : 'bg-red-500'}`} />
                                            <span className="text-sm">{rule.isActive ? 'نشط' : 'متوقف'}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-1">
                                            <Button variant="ghost" size="icon" onClick={() => openEdit(rule)} className="h-8 w-8 text-blue-500 hover:text-blue-700 hover:bg-blue-50">
                                                <Edit className="w-4 h-4" />
                                            </Button>
                                            <Button variant="ghost" size="icon" onClick={async () => {
                                                const confirmed = await confirm({ message: 'حذف هذه القاعدة؟', title: 'حذف قاعدة حافز', confirmText: 'حذف', variant: 'danger' });
                                                if (confirmed) deleteMutation.mutate(rule.id);
                                            }} className="h-8 w-8 text-red-500 hover:text-red-700 hover:bg-red-50">
                                                <Trash2 className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))
                        ) : (
                            <TableRow>
                                <TableCell colSpan={7} className="text-center py-12 text-muted-foreground">
                                    <div className="flex flex-col items-center gap-3">
                                        <div className="p-4 rounded-full bg-muted/50">
                                            <Gift className="w-8 h-8 text-muted-foreground/50" />
                                        </div>
                                        <p>لا توجد قواعد حوافز مضافة حالياً.</p>
                                        <Button variant="link" onClick={openAdd}>إضافة أول حافز</Button>
                                    </div>
                                </TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>

            {/* Add/Edit Dialog */}
            <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
                <DialogContent dir="rtl" className="sm:max-w-[500px]">
                    <DialogHeader>
                        <DialogTitle>{editingRule ? 'تعديل قاعدة الحافز' : 'إضافة حافز جديد'}</DialogTitle>
                    </DialogHeader>

                    <form key={editingRule ? editingRule.id : 'new'} onSubmit={handleSubmit} className="space-y-4 pt-4">
                        <div className="grid gap-2">
                            <Label>اسم الحافز</Label>
                            <Input name="name" required value={name} onChange={(e) => setName(e.target.value)} placeholder="مثال: حافز تحقيق هدف المبيعات اليومي" />
                            <p className="text-[11px] text-muted-foreground flex items-center gap-1">
                                <Info className="w-3 h-3" /> سيظهر هذا الاسم في كشف الراتب وتفاصيل الحوافز للموظف.
                            </p>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="grid gap-2">
                                <Label>المبلغ المستهدف</Label>
                                <div className="flex items-center gap-2">
                                    <Input name="targetAmount" type="number" required value={targetAmount} onChange={(e) => setTargetAmount(e.target.value)} placeholder="0" />
                                    <span className="text-muted-foreground text-xs font-bold whitespace-nowrap">ج.م</span>
                                </div>
                                <p className="text-[11px] text-muted-foreground">إجمالي المبيعات المطلوب تحقيقها للحصول على الحافز</p>
                            </div>
                            <div className="grid gap-2">
                                <Label>قيمة المكافأة</Label>
                                <div className="flex items-center gap-2">
                                    <Input name="rewardAmount" type="number" required value={rewardAmount} onChange={(e) => setRewardAmount(e.target.value)} className="font-bold text-green-600 bg-green-50/50" placeholder="0" />
                                    <span className="text-muted-foreground text-xs font-bold whitespace-nowrap">ج.م</span>
                                </div>
                                <p className="text-[11px] text-muted-foreground">المبلغ الذي سيحصل عليه الموظف عند تحقيق الهدف</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="grid gap-2">
                                <Label>فترة الحساب</Label>
                                <Select
                                    name="period"
                                    defaultValue={editingRule?.period || 'daily'}
                                    value={period}
                                    onValueChange={(val: any) => setPeriod(val)}
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="daily">يومي - يتم الحساب كل يوم</SelectItem>
                                        <SelectItem value="weekly">أسبوعي - يتم الحساب كل أسبوع</SelectItem>
                                        <SelectItem value="monthly">شهري - يتم الحساب كل شهر</SelectItem>
                                    </SelectContent>
                                </Select>
                                <p className="text-[11px] text-muted-foreground">الفترة الزمنية التي يتم فيها حساب إجمالي المبيعات</p>
                            </div>
                            <div className="grid gap-2">
                                <Label>نطاق التطبيق</Label>
                                <Select
                                    value={scope}
                                    onValueChange={(val: 'all' | 'specific') => setScope(val)}
                                >
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">جميع الموظفين</SelectItem>
                                        <SelectItem value="specific">موظف محدد</SelectItem>
                                    </SelectContent>
                                </Select>
                                <p className="text-[11px] text-muted-foreground">حدد من سيستفيد من هذا الحافز</p>
                            </div>
                        </div>

                        {scope === 'specific' && (
                            <div className="grid gap-2 animate-in fade-in slide-in-from-top-2">
                                <Label>اختيار الموظف</Label>
                                <Select
                                    name="employeeId"
                                    defaultValue={editingRule?.employeeIds?.[0]?.toString()}
                                    value={selectedEmployeeId}
                                    onValueChange={setSelectedEmployeeId}
                                >
                                    <SelectTrigger>
                                        <SelectValue placeholder="اختر موظف..." />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {employees.map(emp => (
                                            <SelectItem key={emp.id} value={emp.id.toString()}>
                                                {emp.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        )}

                        <div className="flex items-center gap-2 pt-4 border-t mt-2">
                            <Switch
                                checked={isActive}
                                onCheckedChange={setIsActive}
                                id="isActive"
                            />
                            <Label htmlFor="isActive" className="cursor-pointer flex-1">
                                <span className="font-medium">تفعيل هذا الحافز</span>
                                <p className="text-[11px] text-muted-foreground font-normal mt-0.5">عند التفعيل، سيتم احتساب هذا الحافز تلقائياً عند تحقيق الشروط</p>
                            </Label>
                        </div>

                        <DialogFooter className="gap-2 sm:gap-0">
                            <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>إلغاء</Button>
                            <Button type="submit">{editingRule ? 'حفظ التعديلات' : 'إضافة الحافز'}</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
};

export default BonusRulesPage;
