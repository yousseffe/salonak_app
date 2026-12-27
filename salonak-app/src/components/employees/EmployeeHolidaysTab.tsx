import React, { useState } from 'react';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { employeeHolidayApi } from '@/lib/ipc-api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';
import { 
  Check, 
  Plus, 
  Trash2, 
  CalendarOff, 
  Calendar,
  Save,
  Loader2
} from 'lucide-react';

const DAYS_OF_WEEK = [
  { value: 0, label: 'الأحد', short: 'أحد' },
  { value: 1, label: 'الاثنين', short: 'اثن' },
  { value: 2, label: 'الثلاثاء', short: 'ثلا' },
  { value: 3, label: 'الأربعاء', short: 'أرب' },
  { value: 4, label: 'الخميس', short: 'خمي' },
  { value: 5, label: 'الجمعة', short: 'جمع' },
  { value: 6, label: 'السبت', short: 'سبت' },
];

const HOLIDAY_TYPES = [
  { value: 'vacation', label: 'إجازة سنوية', color: 'bg-blue-500' },
  { value: 'sick', label: 'إجازة مرضية', color: 'bg-red-500' },
  { value: 'official', label: 'إجازة رسمية', color: 'bg-green-500' },
  { value: 'unpaid', label: 'إجازة بدون مرتب', color: 'bg-gray-500' },
];

interface EmployeeHolidaysTabProps {
  employeeId: string;
}

export default function EmployeeHolidaysTab({ employeeId }: EmployeeHolidaysTabProps) {
  const queryClient = useQueryClient();
  const confirm = useConfirm();
  const [editingDaysOff, setEditingDaysOff] = useState<number[] | null>(null);

  // Fetch holidays
  const { data: holidays, isLoading: isLoadingHolidays } = useQuery({
    queryKey: ['employeeHolidays', employeeId],
    queryFn: () => employeeHolidayApi.getByEmployee(employeeId),
  });

  // Fetch weekly days off
  const { data: weeklyDaysOff, isLoading: isLoadingWeekly } = useQuery({
    queryKey: ['weeklyDaysOff', employeeId],
    queryFn: async () => {
      const data = await employeeHolidayApi.getWeeklyDaysOff(employeeId);
      // Initialize editing state when data loads
      if (editingDaysOff === null && data) {
         setEditingDaysOff(data.map(d => d.dayOfWeek));
      }
      return data;
    },
  });

  // Sync editingDaysOff when weeklyDaysOff loads for the first time
  React.useEffect(() => {
    if (weeklyDaysOff && editingDaysOff === null) {
      setEditingDaysOff(weeklyDaysOff.map(d => d.dayOfWeek));
    }
  }, [weeklyDaysOff]);

  // Mutations
  const setDaysOffMutation = useMutation({
    mutationFn: (days: number[]) => employeeHolidayApi.setWeeklyDaysOff(employeeId, days),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['weeklyDaysOff', employeeId] });
      toast.success('تم حفظ أيام الأوف بنجاح');
    }
  });

  const addHolidayMutation = useMutation({
    mutationFn: (data: any) => employeeHolidayApi.addHoliday(employeeId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employeeHolidays', employeeId] });
      toast.success('تم إضافة الإجازة بنجاح');
      // Reset form if needed, handled by form submit
    }
  });

  const deleteHolidayMutation = useMutation({
    mutationFn: (id: string) => employeeHolidayApi.deleteHoliday(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employeeHolidays', employeeId] });
      toast.success('تم حذف الإجازة');
    }
  });

  const handleToggleDayOff = (day: number) => {
    if (!editingDaysOff) return;
    if (editingDaysOff.includes(day)) {
      setEditingDaysOff(editingDaysOff.filter(d => d !== day));
    } else {
      setEditingDaysOff([...editingDaysOff, day]);
    }
  };

  const handleSaveDaysOff = () => {
    if (editingDaysOff) {
      setDaysOffMutation.mutate(editingDaysOff);
    }
  };

  const activeHolidays = holidays?.filter(h => h.type !== 'weekly') || [];

  if (isLoadingHolidays || isLoadingWeekly) {
    return <div className="p-8 text-center"><Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" /></div>;
  }

  return (
    <div className="space-y-6 py-4 animate-in fade-in" dir="rtl">
      {/* Weekly Days Off Section */}
      <div className="space-y-3 border rounded-lg p-4 bg-muted/20">
        <div className="flex items-center justify-between">
            <h3 className="font-semibold flex items-center gap-2">
                <CalendarOff className="w-5 h-5 text-orange-500" />
                أيام الأوف الأسبوعية
            </h3>
            <Button 
                size="sm" 
                onClick={handleSaveDaysOff} 
                disabled={setDaysOffMutation.isPending}
                className="gap-2"
            >
                {setDaysOffMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                حفظ التغييرات
            </Button>
        </div>
        <div className="grid grid-cols-7 gap-2">
            {DAYS_OF_WEEK.map(day => {
                const isSelected = editingDaysOff?.includes(day.value);
                return (
                <div
                    key={day.value}
                    onClick={() => handleToggleDayOff(day.value)}
                    className={`
                        cursor-pointer rounded-md border-2 p-2 text-center transition-all
                        ${isSelected 
                            ? 'border-primary bg-primary/10 text-primary font-bold' 
                            : 'border-transparent bg-background hover:border-muted-foreground/30 text-muted-foreground'}
                    `}
                >
                    <div className="text-xs">{day.short}</div>
                    {isSelected && <Check className="w-3 h-3 mx-auto mt-1" />}
                </div>
                );
            })}
        </div>
        <p className="text-xs text-muted-foreground">
            الأيام المحددة لن يتم حسابها كغياب في تقارير الحضور
        </p>
      </div>

      {/* Add Holiday Form */}
      <div className="space-y-3 border rounded-lg p-4 bg-muted/20">
        <h3 className="font-semibold flex items-center gap-2">
            <Plus className="w-5 h-5 text-blue-500" />
            إضافة إجازة استثنائية
        </h3>
        <form 
            onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                addHolidayMutation.mutate({
                    type: formData.get('type'),
                    startDate: formData.get('startDate'),
                    endDate: formData.get('endDate') || formData.get('startDate'),
                    reason: formData.get('reason'),
                });
                (e.target as HTMLFormElement).reset();
            }}
            className="space-y-4"
        >
            <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                    <Label>نوع الإجازة</Label>
                    <Select name="type" required defaultValue="vacation">
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                            {HOLIDAY_TYPES.map(t => (
                                <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <div className="space-y-2">
                   <Label>من تاريخ</Label>
                   <Input type="date" name="startDate" required />
                </div>
                <div className="space-y-2">
                   <Label>إلى تاريخ</Label>
                   <Input type="date" name="endDate" placeholder="اختياري (نفس اليوم)" />
                </div>
                <div className="space-y-2">
                    <Label>السبب (اختياري)</Label>
                    <Input name="reason" placeholder="سبب الإجازة" />
                </div>
            </div>
            <Button type="submit" variant="secondary" className="w-full" disabled={addHolidayMutation.isPending}>
                {addHolidayMutation.isPending ? 'جاري الإضافة...' : 'إضافة الإجازة'}
            </Button>
        </form>
      </div>

      {/* Holidays List */}
      <div className="space-y-3">
        <h3 className="font-semibold flex items-center gap-2">
            <Calendar className="w-5 h-5 text-purple-500" />
            سجل الإجازات القادمة والسابقة
        </h3>
        {activeHolidays.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground border rounded-lg border-dashed">
                لا توجد إجازات مسجلة
            </div>
        ) : (
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2">
                {activeHolidays.map((holiday: any) => {
                    const typeInfo = HOLIDAY_TYPES.find(t => t.value === holiday.type);
                    return (
                        <div key={holiday.id} className="flex items-center justify-between p-3 border rounded-lg bg-card hover:bg-accent/5 transition-colors">
                            <div className="flex items-center gap-3">
                                <div className={`w-2 h-10 rounded-full ${typeInfo?.color || 'bg-gray-500'}`} />
                                <div>
                                    <div className="font-medium flex items-center gap-2">
                                        {typeInfo?.label}
                                        {holiday.reason && <span className="text-xs font-normal text-muted-foreground">({holiday.reason})</span>}
                                    </div>
                                    <div className="text-sm text-muted-foreground">
                                        {format(new Date(holiday.startDate), 'dd/MM/yyyy')} 
                                        {holiday.endDate && holiday.endDate !== holiday.startDate && ` - ${format(new Date(holiday.endDate), 'dd/MM/yyyy')}`}
                                    </div>
                                </div>
                            </div>
                            <Button 
                                variant="ghost" 
                                size="icon" 
                                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                onClick={async () => {
                                    const confirmed = await confirm({ message: 'هل أنت متأكد من حذف هذه الإجازة؟', title: 'حذف إجازة', confirmText: 'حذف', variant: 'danger' });
                                    if (confirmed) {
                                        deleteHolidayMutation.mutate(holiday.id);
                                    }
                                }}
                            >
                                <Trash2 className="w-4 h-4" />
                            </Button>
                        </div>
                    );
                })}
            </div>
        )}
      </div>
    </div>
  );
}
