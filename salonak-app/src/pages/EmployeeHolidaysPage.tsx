import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  ArrowRight,
  CalendarOff,
  Plus,
  Trash2,
  Edit,
  Save,
  X,
  Calendar,
  HelpCircle,
  Check,
  User
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { ar } from 'date-fns/locale';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { 
  Tooltip, 
  TooltipContent, 
  TooltipProvider, 
  TooltipTrigger 
} from '@/components/ui/tooltip';

import { employeeHolidayApi, employeeApi } from '@/lib/ipc-api';
import type { EmployeeData, EmployeeHolidayData } from '@/lib/ipc-api';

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

export default function EmployeeHolidaysPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  
  const [selectedEmployee, setSelectedEmployee] = useState<string | null>(null);
  const [editingDaysOff, setEditingDaysOff] = useState<number[] | null>(null);
  const [addingHoliday, setAddingHoliday] = useState(false);

  // Fetch all employees with their holidays
  const { data: employeesData, isLoading } = useQuery({
    queryKey: ['employeesWithHolidays'],
    queryFn: () => employeeHolidayApi.getAllWithHolidays()
  });

  // Fetch holidays for selected employee
  const { data: employeeHolidays } = useQuery({
    queryKey: ['employeeHolidays', selectedEmployee],
    queryFn: () => employeeHolidayApi.getByEmployee(selectedEmployee!),
    enabled: !!selectedEmployee
  });

  // Set weekly days off mutation
  const setDaysOffMutation = useMutation({
    mutationFn: ({ employeeId, days }: { employeeId: string; days: number[] }) => 
      employeeHolidayApi.setWeeklyDaysOff(employeeId, days),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employeesWithHolidays'] });
      toast.success('تم حفظ أيام الأوف بنجاح');
      setEditingDaysOff(null);
      setSelectedEmployee(null);
    }
  });

  // Add holiday mutation
  const addHolidayMutation = useMutation({
    mutationFn: ({ employeeId, data }: { employeeId: string; data: any }) => 
      employeeHolidayApi.addHoliday(employeeId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employeeHolidays'] });
      toast.success('تم إضافة الإجازة بنجاح');
      setAddingHoliday(false);
    }
  });

  // Delete holiday mutation
  const deleteHolidayMutation = useMutation({
    mutationFn: (holidayId: string) => employeeHolidayApi.deleteHoliday(holidayId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['employeeHolidays'] });
      toast.success('تم حذف الإجازة');
    }
  });

  const toggleDayOff = (day: number) => {
    if (!editingDaysOff) return;
    if (editingDaysOff.includes(day)) {
      setEditingDaysOff(editingDaysOff.filter(d => d !== day));
    } else {
      setEditingDaysOff([...editingDaysOff, day]);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <TooltipProvider>
      <div className="container mx-auto py-6 px-4 space-y-6" dir="rtl">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={() => navigate(-1)} className="rounded-full">
              <ArrowRight className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold flex items-center gap-3">
                <CalendarOff className="w-8 h-8" />
                إدارة إجازات الموظفين
              </h1>
              <p className="text-muted-foreground">
                حدد أيام الأوف الأسبوعية لكل موظف وأضف الإجازات الخاصة
              </p>
            </div>
          </div>
          <Button variant="outline" onClick={() => queryClient.invalidateQueries({ queryKey: ['employeesWithHolidays'] })}>
             تحديث البيانات
          </Button>
        </div>

        {(!employeesData || employeesData.length === 0) ? (
           <Card className="border-orange-200 bg-orange-50">
             <CardContent className="pt-6 text-center">
               <HelpCircle className="w-12 h-12 text-orange-400 mx-auto mb-3" />
               <h3 className="text-lg font-bold text-orange-800">لا توجد بيانات موظفين</h3>
               <p className="text-orange-700 mt-2">
                 لم يتم العثور على موظفين أو حدث خطأ أثناء تحميل البيانات. 
                 <br />
                 حاول إعادة تشغيل التطبيق إذا كنت قد أضفت هذا القسم حديثاً.
               </p>
               <Button 
                 className="mt-4" 
                 variant="outline"
                 onClick={() => queryClient.invalidateQueries({ queryKey: ['employeesWithHolidays'] })}
               >
                 إعادة المحاولة
               </Button>
             </CardContent>
           </Card>
        ) : (
          <>
            {/* Explanation Card */}
            <Card className="bg-blue-50 dark:bg-blue-950/20 border-blue-200">
              <CardContent className="pt-6">
                <div className="flex items-start gap-3">
                  <HelpCircle className="w-5 h-5 text-blue-600 mt-1" />
                  <div className="space-y-2 text-sm text-blue-800 dark:text-blue-200">
                    <p><strong>أيام الأوف الأسبوعية:</strong> الأيام التي لا يُتوقع فيها حضور الموظف (لن يُحسب غياب)</p>
                    <p><strong>الإجازات:</strong> إجازات محددة بتاريخ (سنوية، مرضية، رسمية، بدون مرتب)</p>
                    <p><strong>ملاحظة:</strong> في أيام الإجازة لن يُحسب على الموظف غياب ولن يؤثر على حضوره</p>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Employees Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {employeesData.map(({ employee, weeklyDaysOff }) => (
                <Card key={employee.id} className="hover:shadow-lg transition-shadow">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <User className="w-5 h-5 text-muted-foreground" />
                        {employee.name}
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setSelectedEmployee(employee.id);
                          setEditingDaysOff(weeklyDaysOff.map(d => d.dayOfWeek));
                        }}
                      >
                        <Edit className="w-4 h-4 ml-1" />
                        تعديل
                      </Button>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    {/* Weekly Days Off */}
                    <div className="space-y-2">
                      <p className="text-sm text-muted-foreground">أيام الأوف الأسبوعية:</p>
                      <div className="flex flex-wrap gap-2">
                        {weeklyDaysOff.length > 0 ? (
                          weeklyDaysOff.map(day => (
                            <Badge key={day.dayOfWeek} variant="secondary">
                              {day.dayName}
                            </Badge>
                          ))
                        ) : (
                          <span className="text-xs text-muted-foreground">لا توجد أيام أوف محددة</span>
                        )}
                      </div>
                    </div>

                    {/* Quick Actions */}
                    <div className="mt-4 flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => {
                          setSelectedEmployee(employee.id);
                          setAddingHoliday(true);
                        }}
                      >
                        <Plus className="w-4 h-4 ml-1" />
                        إضافة إجازة
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => navigate(`/attendance/employee/${employee.id}`)}
                      >
                        <Calendar className="w-4 h-4" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </>
        )}


        {/* Edit Days Off Dialog */}
        <Dialog open={selectedEmployee !== null && editingDaysOff !== null} onOpenChange={() => {
          setSelectedEmployee(null);
          setEditingDaysOff(null);
        }}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>تعديل أيام الأوف الأسبوعية</DialogTitle>
              <DialogDescription>
                اختر الأيام التي يكون فيها الموظف في إجازة أسبوعية
              </DialogDescription>
            </DialogHeader>
            <div className="py-4">
              <p className="text-sm text-muted-foreground mb-4">
                حدد أيام الأوف لهذا الموظف (اضغط على اليوم لتحديده أو إلغائه):
              </p>
              <div className="grid grid-cols-7 gap-2">
                {DAYS_OF_WEEK.map(day => {
                  const isSelected = editingDaysOff?.includes(day.value);
                  return (
                    <Button
                      key={day.value}
                      variant={isSelected ? 'default' : 'outline'}
                      className={`flex-col h-16 ${isSelected ? 'bg-purple-600 hover:bg-purple-700' : ''}`}
                      onClick={() => toggleDayOff(day.value)}
                    >
                      <span className="text-xs">{day.short}</span>
                      {isSelected && <Check className="w-3 h-3 mt-1" />}
                    </Button>
                  );
                })}
              </div>
              <p className="text-xs text-muted-foreground mt-4 text-center">
                {editingDaysOff?.length === 0 
                  ? 'لم يتم تحديد أيام أوف (سيعمل كل الأيام)' 
                  : `${editingDaysOff?.length} ${editingDaysOff?.length === 1 ? 'يوم' : 'أيام'} أوف في الأسبوع`
                }
              </p>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => {
                setSelectedEmployee(null);
                setEditingDaysOff(null);
              }}>
                إلغاء
              </Button>
              <Button
                onClick={() => {
                  if (selectedEmployee && editingDaysOff) {
                    setDaysOffMutation.mutate({
                      employeeId: selectedEmployee,
                      days: editingDaysOff
                    });
                  }
                }}
                disabled={setDaysOffMutation.isPending}
              >
                <Save className="w-4 h-4 ml-1" />
                حفظ
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Add Holiday Dialog */}
        <Dialog open={addingHoliday} onOpenChange={setAddingHoliday}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>إضافة إجازة</DialogTitle>
              <DialogDescription>
                أضف إجازة محددة لهذا الموظف
              </DialogDescription>
            </DialogHeader>
            <form onSubmit={(e) => {
              e.preventDefault();
              const formData = new FormData(e.currentTarget);
              if (selectedEmployee) {
                addHolidayMutation.mutate({
                  employeeId: selectedEmployee,
                  data: {
                    type: formData.get('type') as string,
                    startDate: formData.get('startDate') as string,
                    endDate: formData.get('endDate') as string || formData.get('startDate') as string,
                    reason: formData.get('reason') as string,
                  }
                });
              }
            }}>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>نوع الإجازة</Label>
                  <Select name="type" required defaultValue="vacation">
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {HOLIDAY_TYPES.map(type => (
                        <SelectItem key={type.value} value={type.value}>
                          <div className="flex items-center gap-2">
                            <div className={`w-3 h-3 rounded-full ${type.color}`} />
                            {type.label}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>من تاريخ</Label>
                    <Input type="date" name="startDate" required />
                  </div>
                  <div className="space-y-2">
                    <Label>إلى تاريخ</Label>
                    <Input type="date" name="endDate" />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label>السبب (اختياري)</Label>
                  <Textarea name="reason" placeholder="سبب الإجازة..." />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setAddingHoliday(false)}>
                  إلغاء
                </Button>
                <Button type="submit" disabled={addHolidayMutation.isPending}>
                  <Plus className="w-4 h-4 ml-1" />
                  إضافة الإجازة
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>
    </TooltipProvider>
  );
}
