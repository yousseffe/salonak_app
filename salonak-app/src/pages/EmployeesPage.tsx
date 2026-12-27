import React, { useState } from 'react';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useEmployees } from '@/contexts/EmployeeContext';
import { Plus, Search, User, Phone, DollarSign, Calendar, Edit, Trash2, Clock } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useNavigate } from 'react-router-dom';
import { EmployeeData } from '@/lib/ipc-api';
import { cn } from '@/lib/utils';

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import EmployeeHolidaysTab from '@/components/employees/EmployeeHolidaysTab';

// ... (existing imports)

const EmployeesPage = () => {
  // ... (existing hook calls)
  const { employees, isLoading, addEmployee, updateEmployee, deleteEmployee } = useEmployees();
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<EmployeeData | null>(null);
  const navigate = useNavigate();
  const confirm = useConfirm();

  // State for simplified form - always commission based



  const [accountType, setAccountType] = useState<'salary' | 'commission' | 'both'>('commission');

  // Sync account type when editing an employee
  React.useEffect(() => {
    if (editingEmployee && editingEmployee.type) {
      setAccountType(editingEmployee.type);
    } else {
      setAccountType('commission');
    }
  }, [editingEmployee]);

  const filteredEmployees = employees.filter(emp =>
    (emp.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    emp.mobile?.includes(searchTerm)
  );

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    // Get values based on the selected account type
    const type = accountType;
    const fixedSalary = parseFloat(formData.get('fixedSalary') as string) || 0;
    const commissionValue = parseFloat(formData.get('commissionValue') as string) || 0;
    const commissionType = formData.get('commissionType') as 'percentage' | 'fixed' || 'percentage';

    const data: Partial<EmployeeData> = {
      name: formData.get('name') as string,
      mobile: formData.get('mobile') as string,
      type,
      // Only save relevant fields based on type
      fixedSalary: (type === 'salary' || type === 'both') ? fixedSalary : 0,
      commissionType: (type === 'commission' || type === 'both') ? commissionType : 'percentage',
      commissionValue: (type === 'commission' || type === 'both') ? commissionValue : 0,
      shiftStart: formData.get('shiftStart') as string || '11:00',
      shiftEnd: formData.get('shiftEnd') as string || '21:00',
      isActive: true,
    };

    let success;
    if (editingEmployee) {
      success = await updateEmployee(editingEmployee.id, data);
    } else {
      success = await addEmployee(data);
    }

    if (success) {
      setIsAddOpen(false);
      setEditingEmployee(null);
    }
  };

  const openEdit = (emp: EmployeeData) => {
    setEditingEmployee(emp);
    // Type is set by useEffect
    setIsAddOpen(true);
  };

  const openAdd = () => {
    setEditingEmployee(null);
    // Type is set by useEffect
    setIsAddOpen(true);
  }

  return (
    <div className="p-6 space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">إدارة الموظفين</h1>
          <p className="text-muted-foreground mt-2">إدارة بيانات الموظفين، الرواتب، والعمولات</p>
        </div>
        <Button onClick={openAdd} className="gap-2">
          <Plus className="w-4 h-4" />
          إضافة موظف
        </Button>
      </div>

      <div className="flex items-center gap-4 bg-card p-4 rounded-lg border shadow-sm">
        <div className="relative flex-1">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="بحث بالاسم أو رقم الموبايل..."
            className="pr-9"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredEmployees.map((emp) => {
          const empId = emp.id || (emp as any)._id || (emp as any).dataValues?.id;
          const empName = emp.name || (emp as any).dataValues?.name;
          const empIsActive = emp.isActive !== undefined ? emp.isActive : (emp as any).dataValues?.isActive;
          const empMobile = emp.mobile || (emp as any).dataValues?.mobile;
          const empType = emp.type || (emp as any).dataValues?.type;
          const empFixedSalary = emp.fixedSalary !== undefined ? emp.fixedSalary : (emp as any).dataValues?.fixedSalary;
          const empCommissionValue = emp.commissionValue !== undefined ? emp.commissionValue : (emp as any).dataValues?.commissionValue;
          const empCommissionType = emp.commissionType || (emp as any).dataValues?.commissionType;

          return (
            <Card key={empId} className="hover:shadow-lg transition-all duration-300 border-l-4 border-l-primary group">
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="w-full flex justify-between items-center mb-2">
                  <Badge variant={empIsActive ? 'default' : 'secondary'} className="absolute left-4 top-4">
                    {empIsActive ? 'نشط' : 'غير نشط'}
                  </Badge>
                </div>
                <CardTitle className="text-xl font-bold flex flex-col items-center gap-3 w-full pt-4">
                  <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center text-primary shadow-inner">
                    <User className="w-8 h-8" />
                  </div>
                  <span className="text-center">{empName}</span>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3 text-sm">
                  {emp.mobile && (
                    <div className="flex items-center justify-between text-muted-foreground">
                      <span className="flex items-center gap-2"><Phone className="w-4 h-4" /> الموبايل:</span>
                      <span className="font-mono text-foreground">{empMobile}</span>
                    </div>
                  )}

                  <div className="space-y-1 pt-2 border-t">
                    <div className="flex items-center justify-between">
                      <span className="text-muted-foreground">نظام الحساب:</span>
                      <Badge variant="outline">
                        {empType === 'salary' ? 'مرتب ثابت' : empType === 'commission' ? 'عمولة فقط' : 'مرتب + عمولة'}
                      </Badge>
                    </div>

                    {(empType === 'salary' || empType === 'both') && (
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">الراتب الثابت:</span>
                        <span className="font-bold">{empFixedSalary} ج.م</span>
                      </div>
                    )}

                    {(empType === 'commission' || empType === 'both') && (
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">العمولة:</span>
                        <span className="font-bold text-green-600">
                          {empCommissionValue}
                          {empCommissionType === 'percentage' ? '%' : ' ج.م'}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t mt-2">
                      <span className="text-muted-foreground flex items-center gap-1">
                        <Clock className="w-3 h-3" /> الشيفت:
                      </span>
                      <span className="font-mono text-sm bg-muted px-2 py-0.5 rounded">
                        {emp.shiftStart?.slice(0, 5) || '11:00'} - {emp.shiftEnd?.slice(0, 5) || '21:00'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-4 mt-2 border-t">
                    <Button variant="outline" size="sm" className="flex-1 gap-2 border-dashed border-primary/30 hover:bg-primary/5 hover:border-primary"
                      onClick={() => navigate(`/employees/${empId}`)}>
                      <Calendar className="w-4 h-4" /> التفاصيل والأداء
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => openEdit(emp)}>
                      <Edit className="w-4 h-4 text-blue-500" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={async () => {
                      const targetId = empId;
                      const confirmed = await confirm({ message: 'هل أنت متأكد من حذف هذا الموظف؟', title: 'حذف موظف', confirmText: 'حذف', variant: 'danger' });
                      if (confirmed) deleteEmployee(targetId);
                    }}>
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="sm:max-w-[550px]" dir="rtl">
          <DialogHeader>
            <DialogTitle>{editingEmployee ? 'تعديل بيانات الموظف' : 'إضافة موظف جديد'}</DialogTitle>
          </DialogHeader>

          <Tabs defaultValue="details" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="details">البيانات الأساسية</TabsTrigger>
              <TabsTrigger value="holidays" disabled={!editingEmployee}>الإجازات والأوف</TabsTrigger>
            </TabsList>

            <TabsContent value="details" className="pt-4">
              <form onSubmit={handleSave} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2 col-span-1">
                    <Label htmlFor="name">اسم الموظف</Label>
                    <Input id="name" name="name" defaultValue={editingEmployee?.name} required placeholder="مثال: محمد أحمد" />
                  </div>
                  <div className="grid gap-2 col-span-1">
                    <Label htmlFor="mobile">رقم الموبايل (اختياري)</Label>
                    <Input id="mobile" name="mobile" defaultValue={editingEmployee?.mobile} placeholder="01xxxxxxxxx" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="grid gap-2">
                    <Label htmlFor="shiftStart">بداية الشيفت</Label>
                    <Input
                      id="shiftStart"
                      name="shiftStart"
                      type="time"
                      defaultValue={editingEmployee?.shiftStart?.slice(0, 5) || '11:00'}
                    />
                  </div>
                  <div className="grid gap-2">
                    <Label htmlFor="shiftEnd">نهاية الشيفت</Label>
                    <Input
                      id="shiftEnd"
                      name="shiftEnd"
                      type="time"
                      defaultValue={editingEmployee?.shiftEnd?.slice(0, 5) || '21:00'}
                    />
                  </div>
                </div>

                <div className="border-t pt-4 mt-2">
                  <div className="grid gap-2 mb-4">
                    <Label htmlFor="type">نظام الحساب</Label>
                    <Select
                      name="type"
                      value={accountType}
                      onValueChange={(val: any) => setAccountType(val)}
                    >
                      <SelectTrigger id="type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent dir="rtl">
                        <SelectItem value="commission">عمولة فقط</SelectItem>
                        <SelectItem value="salary">مرتب ثابت فقط</SelectItem>
                        <SelectItem value="both">مرتب + عمولة</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {(accountType === 'salary' || accountType === 'both') && (
                    <div className="grid gap-2 mb-4">
                      <Label htmlFor="fixedSalary">الراتب الثابت</Label>
                      <div className="relative">
                        <Input
                          id="fixedSalary"
                          name="fixedSalary"
                          type="number"
                          defaultValue={editingEmployee?.fixedSalary}
                          placeholder="3000"
                          required={accountType === 'salary' || accountType === 'both'}
                          className="pl-12"
                        />
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground font-bold">ج.م</span>
                      </div>
                    </div>
                  )}

                  {(accountType === 'commission' || accountType === 'both') && (
                    <div className="grid grid-cols-2 gap-4">
                      <div className="grid gap-2">
                        <Label htmlFor="commissionType">نوع العمولة</Label>
                        <Select name="commissionType" defaultValue={editingEmployee?.commissionType || 'percentage'}>
                          <SelectTrigger id="commissionType">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent dir="rtl">
                            <SelectItem value="percentage">نسبة مئوية (%)</SelectItem>
                            <SelectItem value="fixed">مبلغ ثابت</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="grid gap-2">
                        <Label htmlFor="commissionValue">قيمة العمولة</Label>
                        <Input
                          id="commissionValue"
                          name="commissionValue"
                          type="number"
                          step="0.1"
                          defaultValue={editingEmployee?.commissionValue}
                          required
                          placeholder="40"
                        />
                      </div>
                    </div>
                  )}
                </div>

                <DialogFooter className="pt-2">
                  <Button type="submit" className="w-full">حفظ البيانات</Button>
                </DialogFooter>
              </form>
            </TabsContent>

            <TabsContent value="holidays" className="pt-2">
              {editingEmployee && (
                <EmployeeHolidaysTab employeeId={editingEmployee.id} />
              )}
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default EmployeesPage;
