import React, { useState, useMemo } from 'react';
import { useServices } from '@/hooks/useServices';
import { useCategories } from '@/hooks/useCategories';
import { useInvoice } from '@/contexts/InvoiceContext';
import { 
  Scissors, 
  UserCheck, 
  Package, 
  Baby, 
  Droplets, 
  Droplet, 
  Check, 
  Loader2,
  Sparkles,
  Palette,
  Star,
  Wind,
  Gem,
  Smile,
  Hand,
  Footprints,
  Eye,
  Flower2,
  Flame,
  ArrowRight,
  ChevronLeft,
  LayoutGrid
} from 'lucide-react';
import { ar, formatCurrency } from '@/lib/translations';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useEmployees } from '@/contexts/EmployeeContext';
import { Service } from '@/contexts/InvoiceContext';
import EmployeeSelectionDialog from './EmployeeSelectionDialog';
import { Badge } from '@/components/ui/badge';

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  Scissors,
  Brush: UserCheck,
  Package,
  Baby,
  Droplets,
  Droplet,
  Sparkles,
  Palette,
  Star,
  Wind,
  Gem,
  Smile,
  Hand,
  Footprints,
  Eye,
  Flower2,
  Flame,
  LayoutGrid
};

const ServiceGrid = () => {
  const { addServiceToInvoice, currentInvoice } = useInvoice();
  const { activeEmployees } = useEmployees();
  const [queuedService, setQueuedService] = useState<Service | null>(null);
  const [isEmployeeDialogOpen, setIsEmployeeDialogOpen] = useState(false);
  const { services, isLoading: servicesLoading } = useServices();
  const { categories, isLoading: categoriesLoading } = useCategories();
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const isServiceSelected = (serviceId: string) => {
    const service = services.find(s => s.id === serviceId);
    if (!service) return false;
    
    return currentInvoice.items.some(
      item => item.type === 'service' && (
        item.serviceId === serviceId || 
        (!item.serviceId && item.name === service.nameAr)
      )
    );
  };

  const filteredServices = useMemo(() => {
    if (!selectedCategory) return [];
    
    return services.filter(service => {
      const serviceCatId = service.categoryId || (typeof service.category === 'object' ? (service.category as any)?.id || (service.category as any)?._id : service.category);
      return String(serviceCatId) === String(selectedCategory);
    });
  }, [services, selectedCategory]);

  const currentCategoryName = useMemo(() => {
    if (!selectedCategory) return '';
    const cat = categories.find(c => String(c._id || c.id) === String(selectedCategory));
    return cat?.nameAr || cat?.name || '';
  }, [categories, selectedCategory]);

  if (servicesLoading || categoriesLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-10 h-10 animate-spin text-accent" />
      </div>
    );
  }

  const handleServiceClick = (service: any) => {
      if (activeEmployees.length === 0) {
          addServiceToInvoice(service);
          return;
      }
      setQueuedService(service);
      setIsEmployeeDialogOpen(true);
  };

  const confirmEmployee = (employeeId?: string) => {
      if (queuedService) {
          addServiceToInvoice(queuedService, employeeId);
          setQueuedService(null);
          setIsEmployeeDialogOpen(false);
      }
  };

  // If no category selected, show Category Grid
  if (!selectedCategory) {
    return (
      <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
        <div className="flex items-center justify-between mb-2">
           <h3 className="text-lg font-bold text-foreground">اختر القسم</h3>
           <Badge variant="outline" className="text-accent border-accent/20 bg-accent/5">
             {categories.length} {ar.categories || 'أقسام'}
           </Badge>
        </div>
        
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
           {/* All Services Option */}
           <Button
             variant="outline"
             onClick={() => setSelectedCategory('all')}
             className="h-auto min-h-[140px] p-4 flex-col gap-3 transition-all duration-300 relative overflow-hidden group border-muted hover:scale-[1.02] hover:shadow-lg hover:border-accent/50 bg-card"
           >
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-muted transition-all duration-300 group-hover:bg-accent/10">
                <LayoutGrid className="w-6 h-6 text-muted-foreground group-hover:text-accent" />
              </div>
              <span className="font-bold text-sm text-foreground text-center">كل الخدمات</span>
              <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                <ChevronLeft className="w-4 h-4 text-accent" />
              </div>
           </Button>

           {categories.map((category, index) => {
             const IconComponent = iconMap[category.icon] || Scissors;
             const categoryServicesCount = services.filter(s => {
                const serviceCatId = s.categoryId || (typeof s.category === 'object' ? (s.category as any)?.id || (s.category as any)?._id : s.category);
                return String(serviceCatId) === String(category._id || category.id);
             }).length;

             return (
               <Button
                 key={category._id || category.id}
                 variant="outline"
                 onClick={() => setSelectedCategory(category._id || category.id)}
                 className="h-auto min-h-[140px] p-4 flex-col gap-3 transition-all duration-300 relative overflow-hidden group border-muted hover:scale-[1.02] hover:shadow-lg hover:border-accent/50 bg-card"
                 style={{ animationDelay: `${index * 50}ms` }}
               >
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-muted transition-all duration-300 group-hover:bg-accent/10">
                    <IconComponent className="w-6 h-6 text-muted-foreground group-hover:text-accent" />
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <span className="font-bold text-sm text-foreground text-center line-clamp-2">{category.nameAr}</span>
                    <span className="text-[10px] text-muted-foreground">{categoryServicesCount} خدمة</span>
                  </div>
                  <div className="absolute bottom-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
                    <ChevronLeft className="w-4 h-4 text-accent" />
                  </div>
               </Button>
             );
           })}
        </div>
      </div>
    );
  }

  // Show Services Grid for selected category
  const servicesToShow = selectedCategory === 'all' ? services : filteredServices;

  return (
    <div className="space-y-4 animate-in fade-in slide-in-from-left-2 duration-300 h-full flex flex-col">
      <div className="flex items-center gap-3 bg-muted/30 p-2 rounded-2xl border border-border/50">
        <Button 
          variant="ghost" 
          size="icon" 
          onClick={() => setSelectedCategory(null)}
          className="h-10 w-10 rounded-xl hover:bg-background shadow-sm"
        >
          <ArrowRight className="w-5 h-5" />
        </Button>
        <div className="flex-1">
          <h3 className="text-base font-bold text-foreground truncate">
            {selectedCategory === 'all' ? 'كل الخدمات' : currentCategoryName}
          </h3>
          <p className="text-[10px] text-muted-foreground">
            {servicesToShow.length} {ar.services} متاحة
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4 pb-4 overflow-y-auto pr-1">
        {servicesToShow.length === 0 ? (
          <div className="col-span-full py-12 flex flex-col items-center justify-center text-muted-foreground bg-muted/20 rounded-2xl border-2 border-dashed border-muted">
            <Package className="w-12 h-12 mb-4 opacity-20" />
            <p className="text-lg font-medium">لا يوجد خدمات هنا</p>
            <Button 
              variant="link" 
              onClick={() => setSelectedCategory(null)}
              className="mt-2 text-accent"
            >
              العودة للأقسام
            </Button>
          </div>
        ) : (
          servicesToShow.map((service, index) => {
            const IconComponent = iconMap[service.icon] || Scissors;
            const selected = isServiceSelected(service.id);
            
            return (
              <Button
                key={service.id}
                variant="outline"
                onClick={() => handleServiceClick(service)}
                className={cn(
                  "h-auto min-h-[140px] p-4 flex-col gap-3 transition-all duration-300 animate-fade-in relative overflow-hidden group border-muted",
                  "hover:scale-[1.02] hover:shadow-lg hover:border-accent/50",
                  selected 
                    ? "border-2 border-accent bg-gradient-to-br from-accent/10 to-accent/5 shadow-lg shadow-accent/10 ring-1 ring-accent/20" 
                    : "bg-card"
                )}
                style={{ animationDelay: `${index * 50}ms` }}
              >
                {/* Selection indicator */}
                {selected && (
                  <div className="absolute top-3 left-3 w-6 h-6 rounded-full bg-accent flex items-center justify-center animate-scale-in shadow-sm z-10">
                    <Check className="w-3.5 h-3.5 text-accent-foreground stroke-[3]" />
                  </div>
                )}
                
                {/* Icon container */}
                <div className={cn(
                  "w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-300 mb-1",
                  selected 
                    ? "bg-gradient-to-br from-accent to-accent/80 shadow-lg shadow-accent/30" 
                    : "bg-muted group-hover:bg-accent/10"
                )}>
                  <IconComponent className={cn(
                    "w-6 h-6 transition-colors duration-300",
                    selected ? "text-accent-foreground" : "text-muted-foreground group-hover:text-accent"
                  )} />
                </div>
                
                {/* Service name */}
                <span className={cn(
                  "font-bold text-sm transition-colors w-full whitespace-normal break-words text-center leading-relaxed px-1",
                  selected ? "text-accent" : "text-foreground"
                )}>
                  {service.nameAr}
                </span>
                
                {/* Price */}
                <span className={cn(
                  "font-black text-lg transition-all mt-auto",
                  selected 
                    ? "text-accent" 
                    : "text-muted-foreground group-hover:text-accent"
                )}>
                  {formatCurrency(service.price)}
                </span>
                
                <div className={cn(
                  "absolute inset-0 bg-gradient-to-t from-accent/10 via-transparent to-transparent opacity-0 transition-opacity duration-300",
                  selected ? "opacity-100" : "group-hover:opacity-100"
                )} />
              </Button>
            );
          })
        )}
      </div>

      <EmployeeSelectionDialog
          open={isEmployeeDialogOpen}
          onOpenChange={setIsEmployeeDialogOpen}
          onSelect={confirmEmployee}
      />
    </div>
  );
};

export default ServiceGrid;
