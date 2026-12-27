import React, { useState } from 'react';
import { cn } from '@/lib/utils';
import ServiceGrid from '@/components/invoice/ServiceGrid';
import ProductSelector from '@/components/invoice/ProductSelector';
import NumericKeypad from '@/components/invoice/NumericKeypad';
import ReceiptPreview from '@/components/invoice/ReceiptPreview';
import CustomerSelector from '@/components/invoice/CustomerSelector';
import EmployeeSelectionDialog from '@/components/invoice/EmployeeSelectionDialog';
import { useInvoice } from '@/contexts/InvoiceContext';
import { useEmployees } from '@/contexts/EmployeeContext';
import { ar } from '@/lib/translations';
import { Receipt, ShoppingBag, Calculator, Users, User, Type, XCircle, Search, Check } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

import { useServices } from '@/hooks/useServices';
import { useProducts } from '@/hooks/useProducts';

import { Button } from '@/components/ui/button';
import DraftsModal from '@/components/invoice/DraftsModal';
import NotificationHeader from '@/components/invoice/NotificationHeader';
import EmployeePerformanceDropdown from '@/components/invoice/EmployeePerformanceDropdown';
import BirthdayNotificationHeader from '@/components/invoice/BirthdayNotificationHeader';

const InvoicePage = () => {
  const [customPrice, setCustomPrice] = useState('');
  const [customName, setCustomName] = useState('');
  const [customType, setCustomType] = useState<'service' | 'product'>('service');
  const [isEmployeeDialogOpen, setIsEmployeeDialogOpen] = useState(false);
  const [isDraftsOpen, setIsDraftsOpen] = useState(false);
  const [openCombobox, setOpenCombobox] = useState(false);
  const { currentInvoice, addServiceToInvoice, activeEmployeeId, setActiveEmployeeId, drafts, activeEditInvoiceId, cancelInvoiceEdit } = useInvoice(); 
  const { activeEmployees } = useEmployees();
  
  const { services } = useServices();
  const { data: productsData } = useProducts({ limit: 1000 });
  const products = productsData?.data || [];

  const handleCreateCustomItem = () => {
    const price = parseFloat(customPrice);
    if (price > 0) {
      setIsEmployeeDialogOpen(true);
    }
  };

  const confirmCustomItem = (employeeId?: string) => {
      const price = parseFloat(customPrice);
      if (price > 0) {
        addServiceToInvoice({
          id: `custom-${customType}-${Date.now()}`,
          name: customName || (customType === 'service' ? ar.custom : 'منتج مخصص'),
          nameAr: customName || (customType === 'service' ? ar.custom : 'منتج مخصص'),
          price,
          icon: customType === 'service' ? 'Scissors' : 'Package',
          type: customType,
        } as any, employeeId);
        
        setCustomPrice('');
        setCustomName('');
        setIsEmployeeDialogOpen(false);
      }
  };

  return (
    <div className="h-full flex bg-gradient-to-br from-background to-muted/30">
      {/* Right Panel - Services & Products (RTL: appears on right) */}
      <div className="flex-1 p-6 overflow-y-auto">
        <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-accent to-accent/70 flex items-center justify-center shadow-lg shadow-accent/20">
              <Receipt className="w-6 h-6 text-accent-foreground" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-foreground bg-gradient-to-l from-accent to-foreground bg-clip-text text-transparent">
                {activeEditInvoiceId ? 'تعديل فاتورة قائمة' : ar.newInvoice}
              </h1>
              <p className="text-muted-foreground">{ar.selectServicesProducts}</p>
            </div>
          </div>
          
          <div className="flex min-w-0 flex-wrap items-center gap-3">
            {activeEditInvoiceId && (
              <Button 
                variant="destructive" 
                className="gap-2 h-12 px-6 rounded-2xl transition-all"
                onClick={cancelInvoiceEdit}
              >
                <XCircle className="w-5 h-5" />
                <span className="font-bold">إلغاء التعديل</span>
              </Button>
            )}
            <EmployeePerformanceDropdown />
            <BirthdayNotificationHeader />
            <NotificationHeader />
            <Button 
              variant="outline" 
              className="gap-2 h-12 px-6 rounded-2xl border-dashed border-accent/20 hover:border-accent hover:bg-accent/5 transition-all"
              onClick={() => setIsDraftsOpen(true)}
            >
              <div className="relative">
                 <Receipt className="w-5 h-5 text-accent" />
                 {drafts?.length > 0 && (
                     <span className="absolute -top-1 -right-1 w-2 h-2 bg-red-500 rounded-full animate-pulse" />
                 )}
              </div>
              <span className="font-bold">المسودات</span>
            </Button>
          </div>
        </div>

        {/* Customer Selection (Optional) */}
        <Card className="mb-6 border-0 shadow-lg bg-card/80 backdrop-blur">
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Users className="w-4 h-4 text-accent" />
              {ar.customerOptional}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <CustomerSelector />
          </CardContent>
        </Card>



        {/* Services & Products Tabs */}
        <Tabs defaultValue="services" className="space-y-6">
          <TabsList className="grid grid-cols-3 w-full h-12">
            <TabsTrigger value="services" className="gap-2 h-10">
              <ShoppingBag className="w-4 h-4" />
              {ar.services}
            </TabsTrigger>
            <TabsTrigger value="products" className="gap-2 h-10">
              <ShoppingBag className="w-4 h-4" />
              {ar.addProducts}
            </TabsTrigger>
            <TabsTrigger value="custom" className="gap-2 h-10">
              <Calculator className="w-4 h-4" />
              {ar.customAmount}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="services" className="mt-0">
            <Card className="border-0 shadow-lg bg-card/80 backdrop-blur">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-accent" />
                  {ar.services}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ServiceGrid />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="products" className="mt-0">
            <Card className="border-0 shadow-lg bg-card/80 backdrop-blur">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-accent" />
                  {ar.addProducts}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ProductSelector />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="custom" className="mt-0">
            <Card className="border-0 shadow-lg bg-card/80 backdrop-blur">
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Calculator className="w-5 h-5 text-accent" />
                  {ar.customAmount}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                    <div className="grid gap-2">
                        <Label>نوع الصنف المخصص</Label>
                        <div className="flex gap-4 p-1 bg-muted/50 rounded-lg">
                          <Button 
                            variant={customType === 'service' ? 'default' : 'ghost'} 
                            className="flex-1"
                            onClick={() => setCustomType('service')}
                          >
                            خدمة
                          </Button>
                          <Button 
                            variant={customType === 'product' ? 'default' : 'ghost'} 
                            className="flex-1"
                            onClick={() => setCustomType('product')}
                          >
                            منتج
                          </Button>
                        </div>
                    </div>

                    <div className="grid gap-2">
                        <Label htmlFor="service-name">الاسم (اختياري)</Label>
                        <div className="flex gap-2">
                            <div className="relative flex-1">
                                <Type className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                                <Input 
                                    id="service-name" 
                                    placeholder={customType === 'service' ? "مثال: حلاقة خاصة" : "مثال: كريم مستورد"} 
                                    className="pr-9 h-12 text-lg"
                                    value={customName}
                                    onChange={(e) => setCustomName(e.target.value)}
                                />
                            </div>
                            
                            <Popover open={openCombobox} onOpenChange={setOpenCombobox}>
                                <PopoverTrigger asChild>
                                  <Button variant="outline" className="h-12 border-dashed bg-muted/50 w-28 shrink-0">
                                    <Search className="w-4 h-4 ml-2" />
                                    بحث
                                  </Button>
                                </PopoverTrigger>
                                <PopoverContent className="w-[300px] p-0" align="end">
                                  <Command>
                                    <CommandInput placeholder={`ابحث عن ${customType === 'service' ? 'خدمة' : 'منتج'}...`} />
                                    <CommandList>
                                      <CommandEmpty>لم يتم العثور على نتائج.</CommandEmpty>
                                      <CommandGroup>
                                        {(customType === 'service' ? services : products).map((item: any) => (
                                          <CommandItem
                                            key={item.id || item._id}
                                            value={item.name}
                                            onSelect={() => {
                                              setCustomName(item.name);
                                              setCustomPrice(item.price.toString());
                                              setOpenCombobox(false);
                                            }}
                                          >
                                            <Check className={cn("ml-2 h-4 w-4", customName === item.name ? "opacity-100" : "opacity-0")} />
                                            <div className="flex flex-col">
                                              <span>{item.name}</span>
                                              <span className="text-xs text-muted-foreground">{item.price} ج.م</span>
                                            </div>
                                          </CommandItem>
                                        ))}
                                      </CommandGroup>
                                    </CommandList>
                                  </Command>
                                </PopoverContent>
                            </Popover>
                        </div>
                    </div>
                
                    <div className="grid gap-2">
                         <Label>المبلغ</Label>
                        <NumericKeypad
                          value={customPrice}
                          onChange={setCustomPrice}
                          onConfirm={handleCreateCustomItem}
                        />
                    </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <EmployeeSelectionDialog 
            open={isEmployeeDialogOpen} 
            onOpenChange={setIsEmployeeDialogOpen} 
            onSelect={confirmCustomItem} 
        />
      </div>

      <DraftsModal 
          open={isDraftsOpen} 
          onOpenChange={setIsDraftsOpen} 
      />
      {/* Right Panel - Receipt (RTL: appears on left) */}
      <div className="w-[420px] max-h-screen p-6 bg-gradient-to-b from-muted/50 to-background border-r border-border/50">
        <ReceiptPreview />
      </div>
    </div>
  );
};

export default InvoicePage;
