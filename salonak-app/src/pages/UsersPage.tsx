import React, { useState } from 'react';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useUsers } from '@/hooks/useUsers';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Plus, Search, Trash2, Edit, User as UserIcon, Shield, ShieldAlert, Lock, Mail } from 'lucide-react';
import { format } from 'date-fns';
import { ar } from 'date-fns/locale';
import { toast } from 'sonner';

export default function UsersPage() {
  const { users, isLoading, createUser, updateUser, deleteUser } = useUsers();
  const { user: currentUser } = useAuth();
  const confirm = useConfirm();
  const [searchTerm, setSearchTerm] = useState('');
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<any>(null);

  // Form State
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'staff',
  });

  // Authorization Check
  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <div className="flex flex-col items-center justify-center h-screen gap-4">
        <ShieldAlert className="w-16 h-16 text-destructive" />
        <h1 className="text-2xl font-bold">غير مصرح لك بالدخول</h1>
        <p className="text-muted-foreground">هذه الصفحة متاحة فقط للمسؤولين.</p>
      </div>
    );
  }

  const filteredUsers = users.filter((u) =>
    u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const resetForm = () => {
    setFormData({ name: '', email: '', password: '', role: 'staff' });
    setEditingUser(null);
  };

  const handleOpenAdd = () => {
    resetForm();
    setIsAddOpen(true);
  };

  const handleOpenEdit = (user: any) => {
    setEditingUser(user);
    setFormData({
      name: user.name,
      email: user.email,
      password: '', // Password is blank on edit
      role: user.role,
    });
    setIsAddOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation
    if (!formData.name || !formData.email) {
       toast.error('يرجى ملء جميع الحقول المطلوبة');
       return;
    }
    if (!editingUser && !formData.password) {
        toast.error('كلمة المرور مطلوبة للمستخدم الجديد');
        return;
    }

    try {
      if (editingUser) {
        const updateData: any = {
           name: formData.name,
           email: formData.email,
           role: formData.role
        };
        if (formData.password) updateData.password = formData.password;

        await updateUser.mutateAsync({ id: editingUser.id, data: updateData });
      } else {
        await createUser.mutateAsync(formData);
      }
      setIsAddOpen(false);
      resetForm();
    } catch (error) {
       // Error handled in hook
    }
  };

  const handleDelete = async (id: string) => {
    const confirmed = await confirm({ message: 'هل أنت متأكد من حذف هذا المستخدم؟', title: 'حذف مستخدم', confirmText: 'حذف', variant: 'danger' });
    if (confirmed) {
      await deleteUser.mutateAsync(id);
    }
  };

  return (
    <div className="p-6 space-y-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">إدارة المستخدمين</h1>
          <p className="text-muted-foreground mt-2">إدارة حسابات المستخدمين وصلاحياتهم</p>
        </div>
        <Button onClick={handleOpenAdd} size="lg" className="gap-2 shadow-lg hover:shadow-xl transition-all">
          <Plus className="w-5 h-5" />
          مستخدم جديد
        </Button>
      </div>

      <div className="flex items-center gap-4 bg-card p-4 rounded-xl border shadow-sm">
        <div className="relative flex-1">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            placeholder="بحث بالاسم أو البريد الإلكتروني..."
            className="pr-10 text-lg"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
         {filteredUsers.map((user) => (
            <Card key={user._id || user.id || Math.random()} className="overflow-hidden hover:shadow-md transition-all border-t-4 border-t-transparent hover:border-t-primary group">
              <CardContent className="p-6">
                 <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-4">
                       <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary group-hover:scale-110 transition-transform">
                          {user.role === 'admin' ? <Shield className="w-6 h-6" /> : <UserIcon className="w-6 h-6" />}
                       </div>
                       <div>
                          <h3 className="font-bold text-lg">{user.name}</h3>
                          <p className="text-sm text-muted-foreground flex items-center gap-1">
                             <Mail className="w-3 h-3" /> {user.email}
                          </p>
                       </div>
                    </div>
                    <Badge variant={user.role === 'admin' ? 'default' : 'secondary'} className="px-3 py-1">
                       {user.role === 'admin' ? 'مسؤول' : 'مستخدم'}
                    </Badge>
                 </div>
                 
                 <div className="space-y-3 mt-4 text-sm text-muted-foreground bg-muted/30 p-3 rounded-lg">
                    <div className="flex justify-between">
                       <span>تاريخ الإنشاء:</span>
                       <span className="font-medium text-foreground">
                          {user.createdAt ? format(new Date(user.createdAt), 'dd MMMM yyyy', { locale: ar }) : '-'}
                       </span>
                    </div>
                    <div className="flex justify-between">
                       <span>آخر تسجيل دخول:</span>
                       <span className="font-medium text-foreground">
                          {user.lastLogin ? format(new Date(user.lastLogin), 'dd MMMM yyyy', { locale: ar }) : 'لم يسجل دخول'}
                       </span>
                    </div>
                 </div>

                 <div className="flex gap-2 mt-6">
                    <Button 
                      variant="outline" 
                      className="flex-1 gap-2 hover:bg-primary/5 hover:text-primary hover:border-primary/30"
                      onClick={() => handleOpenEdit(user)}
                    >
                       <Edit className="w-4 h-4" />
                       تعديل
                    </Button>
                    <Button 
                      variant="destructive" 
                      className="flex-1 gap-2 bg-destructive/10 text-destructive hover:bg-destructive hover:text-destructive-foreground border-destructive/20 border"
                      onClick={() => user.id && handleDelete(user.id)}
                      disabled={user.id ===( currentUser as any)?.id || user.id === currentUser?._id} // Prevent self-delete
                    >
                       <Trash2 className="w-4 h-4" />
                       حذف
                    </Button>
                 </div>
              </CardContent>
            </Card>
         ))}
      </div>

      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{editingUser ? 'تعديل المستخدم' : 'إضافة مستخدم جديد'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">الاسم</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="اسم المستخدم"
                required
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="email">البريد الإلكتروني</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="name@example.com"
                required
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">
                 كلمة المرور {editingUser && <span className="text-xs text-muted-foreground font-normal">(اتركها فارغة للإبقاء على الحالية)</span>}
              </Label>
              <div className="relative">
                <Lock className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="password"
                  type="password"
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="pr-10"
                  placeholder={editingUser ? '••••••••' : 'كلمة مرور قوية'}
                  required={!editingUser}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="role">الصلاحية</Label>
              <Select
                value={formData.role}
                onValueChange={(value) => setFormData({ ...formData, role: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="اختر الصلاحية" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="staff">مستخدم (Staff)</SelectItem>
                  <SelectItem value="admin">مسؤول (Admin)</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <DialogFooter className="mt-6">
               <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>إلغاء</Button>
               <Button type="submit">{editingUser ? 'حفظ التغييرات' : 'إنشاء المستخدم'}</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
