import React, { useState } from 'react';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useCategories } from '@/hooks/useCategories';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
} from '@/components/ui/dialog';
import { 
  Scissors, 
  UserCheck, 
  Package, 
  Baby, 
  Droplets, 
  Droplet,
  Sparkles,
  Flower2,
  Gem,
  Hand,
  Brush,
  Palette,
  Crown,
  Trash2,
  Pencil,
  Plus,
  Wind,
  Zap,
  Eye,
  Footprints,
  Smile,
  Flame
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Category } from '@/types';
import { ar } from '@/lib/translations';

// Available icons for categories
export const iconMap: Record<string, any> = {
  Scissors,
  UserCheck,
  Package,
  Baby,
  Droplets,
  Droplet,
  Sparkles,
  Flower2,
  Gem,
  Hand,
  Brush,
  Palette,
  Crown,
  Wind,
  Zap,
  Eye,
  Footprints,
  Smile,
  Flame
};

export const CategoryManager = ({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) => {
  const { categories, createCategory, updateCategory, deleteCategory } = useCategories();
  const confirm = useConfirm();
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [showForm, setShowForm] = useState(false); // To toggle between list and form view
  const [formData, setFormData] = useState({
    name: '',
    nameAr: '',
    icon: 'Scissors',
    description: ''
  });

  const resetForm = () => {
    setEditingCategory(null);
    setFormData({
      name: '',
      nameAr: '',
      icon: 'Scissors',
      description: ''
    });
    setShowForm(false);
  };

  const handleEdit = (category: Category) => {
    setEditingCategory(category);
    setFormData({
      name: category.name,
      nameAr: category.nameAr,
      icon: category.icon,
      description: category.description || ''
    });
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    const confirmed = await confirm({ message: 'هل أنت متأكد من حذف هذا التصنيف؟', title: 'حذف تصنيف', confirmText: 'حذف', variant: 'danger' });
    if (confirmed) {
      await deleteCategory.mutateAsync(id);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (editingCategory) {
      await updateCategory.mutateAsync({
        id: editingCategory.id,
        data: formData
      });
    } else {
      await createCategory.mutateAsync(formData);
    }
    
    resetForm();
  };

  return (
    <Dialog open={open} onOpenChange={(val) => {
      onOpenChange(val);
      if (!val) resetForm();
    }}>
      <DialogContent className="max-w-3xl h-[80vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="p-6 pb-2">
          <DialogTitle className="flex justify-between items-center text-2xl font-black">
            <span>إدارة التصنيفات</span>
            {!showForm && (
              <Button onClick={() => setShowForm(true)} size="sm" className="gap-2">
                <Plus className="w-4 h-4" />
                تصنيف جديد
              </Button>
            )}
            {showForm && (
              <Button variant="ghost" onClick={resetForm} size="sm">
                العودة للقائمة
              </Button>
            )}
          </DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto p-6 pt-2">
          {showForm ? (
            <form onSubmit={handleSubmit} className="space-y-6 animate-fade-in">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>الاسم (عربي)</Label>
                  <Input 
                    required
                    value={formData.nameAr}
                    onChange={e => setFormData({...formData, nameAr: e.target.value})}
                    placeholder="مثال: عناية بالبشرة"
                  />
                </div>
                <div className="space-y-2">
                  <Label>الاسم (English)</Label>
                  <Input 
                    required
                    value={formData.name}
                    onChange={e => setFormData({...formData, name: e.target.value})}
                    placeholder="Ex: Skin Care"
                    dir="ltr"
                  />
                </div>
              </div>

              <div className="space-y-2">
                  <Label>الوصف</Label>
                  <Input 
                    value={formData.description}
                    onChange={e => setFormData({...formData, description: e.target.value})}
                    placeholder="وصف مختصر للتصنيف..."
                  />
                </div>

              <div className="space-y-2">
                <Label>الأيقونة</Label>
                <div className="grid grid-cols-6 gap-2">
                  {Object.entries(iconMap).map(([name, Icon]) => (
                    <div 
                      key={name}
                      onClick={() => setFormData({...formData, icon: name})}
                      className={cn(
                        "cursor-pointer border rounded-xl p-3 flex flex-col items-center justify-center gap-2 transition-all aspect-square",
                        formData.icon === name 
                          ? "bg-accent text-accent-foreground shadow-lg shadow-accent/20 scale-105 border-accent" 
                          : "hover:bg-muted bg-card hover:border-accent/50"
                      )}
                    >
                      <Icon className="w-6 h-6" />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4">
                <Button type="button" variant="outline" onClick={resetForm}>إلغاء</Button>
                <Button type="submit">
                  {editingCategory ? 'حفظ التغييرات' : 'إضافة التصنيف'}
                </Button>
              </div>
            </form>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {categories.map((category) => {
                const Icon = iconMap[category.icon] || Scissors;
                return (
                  <div 
                    key={category.id} 
                    className="flex items-center justify-between p-4 rounded-xl border bg-card hover:shadow-md transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-accent/10 flex items-center justify-center text-accent">
                        <Icon className="w-5 h-5" />
                      </div>
                      <div>
                        <p className="font-bold text-sm">{category.nameAr}</p>
                        <p className="text-xs text-muted-foreground">{category.name}</p>
                      </div>
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => handleEdit(category)}>
                        <Pencil className="w-3 h-3" />
                      </Button>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:bg-destructive/10" onClick={() => handleDelete(category.id)}>
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
