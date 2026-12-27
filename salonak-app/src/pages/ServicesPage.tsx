import React, { useState } from 'react';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useServices, ServiceUI } from '@/hooks/useServices';
import { useCategories } from '@/hooks/useCategories';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Scissors,
  Plus,
  Pencil,
  Trash2,
  Loader2,
  Settings2,
  Search,
  Filter
} from 'lucide-react';
import { formatCurrency, ar } from '@/lib/translations';
import { CategoryManager, iconMap } from '@/components/services/CategoryManager';
import { cn } from '@/lib/utils';

const ServicesPage = () => {
  const { services, isLoading, createService, updateService, deleteService } = useServices();
  const { categories, isLoading: isCategoriesLoading } = useCategories();
  const confirm = useConfirm();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isCategoryManagerOpen, setIsCategoryManagerOpen] = useState(false);
  const [editingService, setEditingService] = useState<ServiceUI | null>(null);
  console.log(services);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');

  const [formData, setFormData] = useState({
    name: '',
    nameAr: '',
    price: '',
    categoryId: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Find selected category to get the icon (as fallback/denormalization)
    const selectedCategory = categories.find(c => (c.id || (c as any)._id) === formData.categoryId);

    const serviceData = {
      name: formData.name,
      nameAr: formData.nameAr,
      price: parseFloat(formData.price),
      categoryId: formData.categoryId,
      category: formData.categoryId, // Ensure category is sent to backend to match Model
      icon: selectedCategory?.icon || 'Scissors' // Auto-set icon based on category
    };

    if (editingService) {
      await updateService.mutateAsync({
        id: editingService.id,
        data: serviceData
      });
    } else {
      await createService.mutateAsync(serviceData);
    }

    setIsDialogOpen(false);
    resetForm();
  };

  const resetForm = () => {
    setEditingService(null);
    setFormData({
      name: '',
      nameAr: '',
      price: '',
      categoryId: '',
    });
  };

  const handleEdit = (service: ServiceUI) => {
    setEditingService(service);
    setFormData({
      name: service.name,
      nameAr: service.nameAr,
      price: service.price.toString(),
      categoryId: service.categoryId || '',
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    const confirmed = await confirm({ message: 'هل أنت متأكد من حذف هذه الخدمة؟', title: 'حذف خدمة', confirmText: 'حذف', variant: 'danger' });
    if (confirmed) {
      await deleteService.mutateAsync(id);
    }
  };

  if (isLoading || isCategoriesLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-10 h-10 animate-spin text-accent" />
      </div>
    );
  }

  // Group services by category for display
  const servicesByCategory = categories.map(category => ({
    ...category,
    services: services.filter(s => s.categoryId === category.id || (!s.categoryId && s.icon === category.icon))
  })).filter(cat => cat.services.length > 0);

  // Ungrouped services
  const ungroupedServices = services.filter(s => !s.categoryId && !categories.some(c => c.icon === s.icon));


  const filteredServices = services.filter(service => {
    const matchesSearch =
      service.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      service.nameAr.includes(searchQuery);
    const matchesCategory = selectedCategoryFilter === 'all' || service.categoryId === selectedCategoryFilter;

    return matchesSearch && matchesCategory;
  });

  return (
    <div className="space-y-8 animate-fade-in pb-20">
      {/* Header & Actions */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-black tracking-tight">{ar.services}</h1>
          <p className="text-muted-foreground mt-1">إدارة قائمة الخدمات والأسعار</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => setIsCategoryManagerOpen(true)} className="gap-2 h-11">
            <Settings2 className="w-5 h-5" />
            <span>إدارة التصنيفات</span>
          </Button>
          <Button onClick={() => { resetForm(); setIsDialogOpen(true); }} className="gap-2 bg-primary h-11 shadow-lg hover:shadow-xl hover:bg-primary/90 transition-all">
            <Plus className="w-5 h-5" />
            <span>إضافة خدمة</span>
          </Button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col md:flex-row gap-4 bg-muted/30 p-1 rounded-2xl">
        <div className="relative flex-1">
          <Search className="absolute right-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground" />
          <Input
            placeholder="بحث عن خدمة..."
            className="pr-12 h-12 bg-background border-transparent shadow-sm hover:shadow-md transition-all text-lg"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Category ComboBox */}
        <div className="w-full md:w-[250px]">
          <Select value={selectedCategoryFilter} onValueChange={setSelectedCategoryFilter}>
            <SelectTrigger className="h-12 bg-background border-transparent shadow-sm hover:shadow-md transition-all text-base">
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-muted-foreground" />
                <SelectValue placeholder="تصنيف الخدمات" />
              </div>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">كل الخدمات</SelectItem>
              {categories.map(cat => (
                <SelectItem key={cat.id || (cat as any)._id} value={cat.id || (cat as any)._id}>
                  {cat.nameAr}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Services Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {filteredServices.map((service) => {
          const category = categories.find(c => c.id === service.categoryId);
          const iconName = category?.icon || service.icon || 'Scissors';
          const IconObj = iconMap[iconName] || Scissors;

          return (
            <Card key={service.id} className="group hover:-translate-y-1 hover:shadow-xl transition-all duration-300 border-0 shadow-sm bg-card relative overflow-hidden">
              {/* Background Decoration */}
              <div className="absolute -right-6 -top-6 w-24 h-24 bg-accent/5 rounded-full group-hover:scale-150 transition-transform duration-500 ease-out" />

              <CardContent className="p-6 relative">
                <div className="flex items-start justify-between mb-5">
                  <div className={cn(
                    "w-14 h-14 rounded-2xl flex items-center justify-center text-accent shadow-sm transition-all duration-300 group-hover:scale-110 group-hover:rotate-3",
                    "bg-gradient-to-br from-accent/10 to-transparent border border-accent/10"
                  )}>
                    <IconObj className="w-7 h-7" />
                  </div>

                  {/* Actions (Hidden until hover) */}
                  <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-all duration-200 translate-x-2 group-hover:translate-x-0">
                    <Button variant="ghost" size="icon" onClick={() => handleEdit(service)} className="h-9 w-9 rounded-full hover:bg-accent/10 hover:text-accent">
                      <Pencil className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(service.id)} className="h-9 w-9 rounded-full hover:bg-destructive/10 hover:text-destructive">
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                <div className="space-y-1 mb-4">
                  {category && (
                    <div className="flex items-center gap-1.5 mb-2">
                      <span className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">
                        {category.nameAr}
                      </span>
                    </div>
                  )}
                  <h3 className="font-bold text-xl leading-tight text-foreground group-hover:text-accent transition-colors">
                    {service.nameAr}
                  </h3>
                  <p className="text-sm text-muted-foreground font-medium">{service.name}</p>
                </div>

                <div className="pt-4 border-t border-border/50 flex items-center justify-between">
                  <span className="text-xs text-muted-foreground font-medium">السعر</span>
                  <span className="font-black text-2xl text-foreground tabular-nums tracking-tight">
                    {formatCurrency(service.price)}
                  </span>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {filteredServices.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 text-center opacity-70">
          <div className="bg-muted/50 p-6 rounded-full mb-4">
            <Scissors className="w-10 h-10 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-bold">لا توجد خدمات</h3>
          <p className="text-muted-foreground">جرب تغيير شروط البحث أو الفلتر</p>
        </div>
      )}

      {categories.length === 0 && (
        <div className="text-center py-10 opacity-60">
          <p>لم يتم إضافة أي تصنيفات بعد. ابدأ بإضافة تصنيفات لترتيب خدماتك.</p>
        </div>
      )}

      {/* Service CRUD Dialog */}
      <Dialog open={isDialogOpen} onOpenChange={(open) => {
        setIsDialogOpen(open);
        if (!open) resetForm();
      }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{editingService ? 'تعديل خدمة' : 'إضافة خدمة جديدة'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>الاسم (عربي)</Label>
                <Input
                  required
                  value={formData.nameAr}
                  onChange={e => setFormData({ ...formData, nameAr: e.target.value })}
                  placeholder="مثال: قص شعر"
                />
              </div>
              <div className="space-y-2">
                <Label>الاسم (English)</Label>
                <Input
                  required
                  value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ex: Haircut"
                  dir="ltr"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>السعر</Label>
              <div className="flex items-center gap-2">
                <Input
                  required
                  type="number"
                  min="0"
                  value={formData.price}
                  onChange={e => setFormData({ ...formData, price: e.target.value })}
                  className="flex-1"
                />
                <span className="text-sm font-bold text-muted-foreground whitespace-nowrap">ج.م</span>
              </div>
            </div>

            <div className="space-y-2">
              <Label>التصنيف</Label>
              <div className="grid grid-cols-3 gap-2 max-h-48 overflow-y-auto p-1">
                {categories.map(category => {
                  console.log(category);

                  const Icon = iconMap[category.icon] || Scissors;
                  const catId = category.id || (category as any)._id; // Handle both id formats

                  return (
                    <div
                      key={catId}
                      onClick={() => setFormData({ ...formData, categoryId: catId })}
                      className={cn(
                        "cursor-pointer border rounded-xl p-2 flex flex-col items-center gap-2 transition-all text-center",
                        formData.categoryId === catId
                          ? "bg-accent text-accent-foreground border-accent shadow-md"
                          : "hover:bg-muted bg-card"
                      )}
                    >
                      <Icon className="w-5 h-5" />
                      <span className="text-[10px] font-bold leading-tight">{category.nameAr}</span>
                    </div>
                  );
                })}
              </div>
              {categories.length === 0 && (
                <div className="text-center p-4 border rounded-lg border-dashed text-sm text-muted-foreground">
                  لا توجد تصنيفات. يرجى إضافتها أولاً.
                </div>
              )}
            </div>

            <DialogFooter className="mt-6">
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>إلغاء</Button>
              <Button type="submit" disabled={createService.isPending || updateService.isPending}>
                {createService.isPending || updateService.isPending ? 'جاري الحفظ...' : 'حفظ'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Category Manager UI */}
      <CategoryManager open={isCategoryManagerOpen} onOpenChange={setIsCategoryManagerOpen} />
    </div>
  );
};

export default ServicesPage;
